// Compara el catálogo de Supabase con categories.json / products.json —con la llave anon (lo mismo que ve el sitio)
// y la misma traducción que usa la app (src/lib/catalog-data.ts)—.
//
//   pnpm db:check            → informe (sale con código 0 aunque haya diferencias)
//   pnpm db:check --strict   → sale con código 1 si hay diferencias (para verificar una migración o un seed)
//
// IMPORTANTE: los JSON son la FOTO DEL CATÁLOGO AL MIGRARLO de WordPress (y la fuente del seed), no el estado
// actual. En cuanto el cliente edita en el panel, aparecen diferencias y es lo normal. No borrar los JSON.
// Para respaldar el estado actual: pnpm db:backup.
//
// Se compara todo, en el mismo orden, salvo una cosa: el orden de `categories` dentro de cada producto
// (en el JSON variaba sin significado: "silleria, bancas" o "bancas, silleria"), que se compara como conjunto.
import { readFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { CATEGORY_COLUMNS, PRODUCT_COLUMNS, toCategories, toProducts } from "../../src/lib/catalog-data.ts";
import { VISIBLE_STATUSES } from "../../src/lib/product-status.ts";

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: key } = process.env;
if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY (usa --env-file=.env.local).");
const db = createClient(url, key, { auth: { persistSession: false } });
const json = async (p) => JSON.parse(await readFile(p, "utf8"));

const cats = await db.from("categories").select(CATEGORY_COLUMNS).order("sort_order");
const prods = await db.from("products").select(PRODUCT_COLUMNS).in("status", VISIBLE_STATUSES).order("sort_order").order("sort_order", { referencedTable: "product_images" });
if (cats.error || prods.error) throw new Error((cats.error ?? prods.error).message);

const sortCats = (p) => ({ ...p, categories: [...p.categories].sort() });
const pairs = [
  ["categories.json", await json("src/content/categories.json"), toCategories(cats.data), (x) => x],
  ["products.json", await json("src/content/products.json"), toProducts(prods.data, cats.data), sortCats],
];

let total = 0;
for (const [name, original, rebuilt, normalize] of pairs) {
  const diffs = [];
  if (original.length !== rebuilt.length) diffs.push(`cantidad: ${original.length} en el JSON, ${rebuilt.length} en la BD`);
  original.forEach((o, i) => {
    const r = rebuilt[i];
    if (!r || o.slug !== r.slug) return diffs.push(`posición ${i}: «${o.slug}» en el JSON, «${r?.slug}» en la BD`);
    const [a, b] = [normalize(o), normalize(r)];
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!isDeepStrictEqual(a[k], b[k])) diffs.push(`${o.slug}.${k}: ${JSON.stringify(a[k])} ≠ ${JSON.stringify(b[k])}`);
    }
  });
  total += diffs.length;
  console.log(`${name}: ${original.length} registros, ${diffs.length} diferencias`);
  for (const d of diffs.slice(0, 30)) console.log(`  - ${d}`);
}
if (total) {
  console.log(
    `\n${total} diferencias con los JSON de la migración. Es normal si el catálogo ya se editó en el panel: los JSON son la foto` +
      " del catálogo al migrarlo de WordPress, no el estado actual (no es un error). Para respaldar lo actual: pnpm db:backup.",
  );
} else {
  console.log("\nSin diferencias: la base coincide con los JSON de la migración.");
}
process.exitCode = total && process.argv.includes("--strict") ? 1 : 0;
