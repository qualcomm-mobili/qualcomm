// Carga inicial del catálogo en Supabase desde src/content/categories.json y products.json
// (los JSON se quedan como respaldo). Usa la service role (sin RLS); nunca se importa desde la app.
//
//   node --env-file=.env.local scripts/db/seed.mjs          (BD vacía)
//   node --env-file=.env.local scripts/db/seed.mjs --yes    (BD con datos: SOBRESCRIBE lo editado en el panel)
//
// Repetible: categorías y productos se hacen upsert por slug; las relaciones e imágenes de esos productos se
// reemplazan. No borra productos o categorías que no estén en los JSON. Las fechas originales (seo.published /
// seo.modified) se guardan tal cual en published_at / updated_at.
// Al final agrega a public.admins el usuario de ADMIN_EMAIL.
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { defaultProductTitle, plainText } from "../../src/lib/catalog-data.ts";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, ADMIN_EMAIL: adminEmail } = process.env;
if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (usa --env-file=.env.local).");
if (!adminEmail) throw new Error("Falta ADMIN_EMAIL en .env.local.");

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const json = async (p) => JSON.parse(await readFile(p, "utf8"));
const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};

const categories = await json("src/content/categories.json");
const products = await json("src/content/products.json");
/** Ancho y alto de cada medio de /public (generado con `pnpm media:manifest`). */
const media = await json("src/content/media.json");

// ---------- Protección: no pisar el trabajo del panel por accidente ----------
const { count } = await db.from("products").select("id", { count: "exact", head: true });
if (count && !process.argv.includes("--yes")) {
  console.error(`La BD ya tiene ${count} productos. Re-ejecutar el seed sobrescribe lo editado en el panel; usa --yes si es lo que quieres.`);
  process.exit(1);
}

// ---------- Categorías (dos pasadas: primero filas, luego parent_id) ----------
const catRows = must(
  await db
    .from("categories")
    .upsert(
      categories.map((c, i) => ({
        slug: c.slug,
        name: c.name,
        href: c.href,
        description: c.description,
        image: c.image ?? null,
        layout: c.layout ?? null,
        has_archive: !!c.seo,
        seo_title: c.seo?.title ?? null,
        seo_description: c.seo?.description ?? null,
        seo_og_description: c.seo?.ogDescription ?? null,
        seo_og_image: c.seo?.ogImage ?? null,
        sort_order: i,
        tile_image: c.tile?.image ?? null,
        tile_order: c.tile?.order ?? 0,
      })),
      { onConflict: "slug" },
    )
    .select("id, slug"),
  "categories",
);
const catId = new Map(catRows.map((r) => [r.slug, r.id]));
for (const c of categories) {
  must(await db.from("categories").update({ parent_id: c.parent ? catId.get(c.parent) : null }).eq("slug", c.slug), `parent de ${c.slug}`);
}

// ---------- Productos ----------
// Los campos SEO solo se guardan cuando el original no coincide con el valor calculado (null = calcular).
const prodRows = must(
  await db
    .from("products")
    .upsert(
      products.map((p, i) => ({
        slug: p.slug,
        name: p.name,
        short_description: p.shortDescription,
        description: p.description ?? "",
        primary_category_id: p.primaryCategory ? catId.get(p.primaryCategory) : null,
        seo_title: p.seo.title === defaultProductTitle(p.name) ? null : p.seo.title,
        seo_description: p.seo.description === plainText(p.shortDescription) ? null : p.seo.description,
        og_image: p.seo.ogImage === p.images[0]?.src ? null : (p.seo.ogImage ?? null),
        status: "publicado",
        sort_order: i,
        published_at: p.seo.published,
        updated_at: p.seo.modified,
      })),
      { onConflict: "slug" },
    )
    .select("id, slug"),
  "products",
);
const prodId = new Map(prodRows.map((r) => [r.slug, r.id]));
const ids = [...prodId.values()];

// ---------- Relaciones e imágenes (se reemplazan) ----------
must(await db.from("product_categories").delete().in("product_id", ids), "borrar product_categories");
must(
  await db.from("product_categories").insert(products.flatMap((p) => p.categories.map((slug) => ({ product_id: prodId.get(p.slug), category_id: catId.get(slug) })))),
  "product_categories",
);

must(await db.from("product_images").delete().in("product_id", ids), "borrar product_images");
const images = products.flatMap((p) =>
  p.images.map((im, i) => {
    const dims = media[im.src];
    if (!dims) throw new Error(`Sin dimensiones en media.json: ${im.src}`);
    return { product_id: prodId.get(p.slug), src: im.src, storage_path: null, alt: im.alt, width: dims[0], height: dims[1], sort_order: i };
  }),
);
must(await db.from("product_images").insert(images), "product_images");

// ---------- Admin ----------
let admin;
for (let page = 1; !admin; page++) {
  const { users } = must(await db.auth.admin.listUsers({ page, perPage: 200 }), "listUsers");
  admin = users.find((u) => u.email?.toLowerCase() === adminEmail.toLowerCase());
  if (users.length < 200) break;
}
if (!admin) throw new Error("No existe en Auth un usuario con ADMIN_EMAIL.");
must(await db.from("admins").upsert({ user_id: admin.id }, { onConflict: "user_id" }), "admins");

console.log({
  categorias: catRows.length,
  productos: prodRows.length,
  relaciones: products.reduce((n, p) => n + p.categories.length, 0),
  imagenes: images.length,
  seoPropio: {
    titulo: products.filter((p) => p.seo.title !== defaultProductTitle(p.name)).map((p) => p.slug),
    descripcion: products.filter((p) => p.seo.description !== plainText(p.shortDescription)).map((p) => p.slug),
    ogImage: products.filter((p) => p.seo.ogImage !== p.images[0]?.src).map((p) => p.slug),
  },
  admin: "ok",
});
