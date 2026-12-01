// Reconstruye categories.json y products.json desde Supabase —con la llave anon (lo mismo que ve el sitio)
// y la misma traducción que usa la app (src/lib/catalog-data.ts)— y los compara con los JSON del repo.
//
//   node --env-file=.env.local scripts/db/check-seed.mjs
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
process.exitCode = total ? 1 : 0;
