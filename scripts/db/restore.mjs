// Vuelve a cargar un respaldo de pnpm db:backup en la base.
//
//   pnpm db:restore backups/2026-12-01            → SIMULACIÓN (no escribe nada): revisa el respaldo y dice qué haría
//   pnpm db:restore backups/2026-12-01 --yes      → lo aplica
//
// Qué hace (con la service role, sin RLS, como el seed):
//   1. Categorías: upsert por slug con todos sus datos (nombre, descripción, SEO, mosaico, orden) y luego su principal.
//   2. Productos: upsert por slug con todos sus datos (estado, precio, fechas, orden, SEO…). Las fechas originales se
//      conservan (published_at / updated_at).
//   3. Para cada producto del respaldo: reemplaza sus categorías y sus fotos (registros) por las del respaldo.
// Qué NO hace:
//   · No borra productos ni categorías que existan en la base y no estén en el respaldo (los lista para revisarlos).
//   · No copia archivos: el respaldo solo tiene la lista. Si falta alguno en el bucket, lo avisa.
//   · No toca usuarios ni admins (se administran con pnpm db:add-admin / db:remove-admin).
// Después de aplicarlo, usa "Actualizar sitio" en el panel para que el sitio muestre lo restaurado.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const [dirArg, ...flags] = process.argv.slice(2);
const apply = flags.includes("--yes");
if (!dirArg) {
  console.error("Uso: pnpm db:restore backups/AAAA-MM-DD [--yes]   (sin --yes solo simula)");
  process.exit(1);
}
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY en .env.local.");
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const load = async (name) => JSON.parse(await readFile(path.join(dirArg, `${name}.json`), "utf8"));
const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};

const manifest = await load("manifest");
const categories = await load("categories");
const products = await load("products");
const productCategories = await load("product_categories");
const images = await load("product_images");
const storage = await load("storage");
if (manifest.project !== new URL(url).host) {
  console.warn(`Ojo: el respaldo es del proyecto ${manifest.project} y .env.local apunta a ${new URL(url).host}.`);
}

// ---------- Revisión (siempre) ----------
const catSlug = new Map(categories.map((c) => [c.id, c.slug]));
const prodSlug = new Map(products.map((p) => [p.id, p.slug]));
const { data: currentProducts } = await db.from("products").select("slug");
const { data: currentCats } = await db.from("categories").select("slug");
const extraProducts = currentProducts.map((p) => p.slug).filter((s) => !products.some((p) => p.slug === s));
const extraCats = currentCats.map((c) => c.slug).filter((s) => !categories.some((c) => c.slug === s));
const missingFiles = [];
for (const [bucket, list] of Object.entries(storage)) {
  const folders = [...new Set(list.map((f) => f.path.split("/")[0]))];
  for (const folder of folders) {
    const { data } = await db.storage.from(bucket).list(folder, { limit: 1000 });
    const now = new Set((data ?? []).map((f) => `${folder}/${f.name}`));
    missingFiles.push(...list.filter((f) => f.path.startsWith(`${folder}/`) && !now.has(f.path)).map((f) => `${bucket}/${f.path}`));
  }
}
console.log(`Respaldo del ${manifest.created_at} (${manifest.project})`);
console.log(`  ${categories.length} categorías · ${products.length} productos · ${productCategories.length} relaciones · ${images.length} fotos`);
if (extraProducts.length) console.log(`  En la base pero no en el respaldo (NO se borran): productos ${extraProducts.join(", ")}`);
if (extraCats.length) console.log(`  En la base pero no en el respaldo (NO se borran): categorías ${extraCats.join(", ")}`);
if (missingFiles.length) console.log(`  Archivos del respaldo que ya no están en el bucket (esas fotos se verían rotas): ${missingFiles.join(", ")}`);

if (!apply) {
  console.log("\nSimulación: no se escribió nada. Para aplicarlo, repite el comando con --yes.");
  process.exit(0);
}

// ---------- 1. Categorías ----------
const strip = (row, ...cols) => Object.fromEntries(Object.entries(row).filter(([k]) => !["id", ...cols].includes(k)));
const catRows = must(
  await db.from("categories").upsert(categories.map((c) => strip(c, "parent_id")), { onConflict: "slug" }).select("id, slug"),
  "categorías",
);
const catId = new Map(catRows.map((r) => [r.slug, r.id]));
for (const c of categories) {
  must(await db.from("categories").update({ parent_id: c.parent_id ? catId.get(catSlug.get(c.parent_id)) : null }).eq("slug", c.slug), `principal de ${c.slug}`);
}

// ---------- 2. Productos ----------
const prodRows = must(
  await db
    .from("products")
    .upsert(products.map((p) => ({ ...strip(p, "primary_category_id"), primary_category_id: p.primary_category_id ? catId.get(catSlug.get(p.primary_category_id)) : null })), {
      onConflict: "slug",
    })
    .select("id, slug"),
  "productos",
);
const prodId = new Map(prodRows.map((r) => [r.slug, r.id]));
const ids = [...prodId.values()];

// ---------- 3. Relaciones y fotos de esos productos ----------
must(await db.from("product_categories").delete().in("product_id", ids), "borrar relaciones");
must(
  await db.from("product_categories").insert(productCategories.map((r) => ({ product_id: prodId.get(prodSlug.get(r.product_id)), category_id: catId.get(catSlug.get(r.category_id)) }))),
  "relaciones",
);
must(await db.from("product_images").delete().in("product_id", ids), "borrar fotos");
must(await db.from("product_images").insert(images.map((i) => ({ ...strip(i, "product_id"), product_id: prodId.get(prodSlug.get(i.product_id)) }))), "fotos");

console.log("\nRestaurado. Usa «Actualizar sitio» en el panel para que el sitio lo muestre.");
