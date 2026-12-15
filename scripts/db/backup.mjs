// Respaldo del catálogo (el plan Free de Supabase no tiene respaldos automáticos).
//
//   pnpm db:backup
//
// Escribe backups/AAAA-MM-DD/ (fuera del repo, en .gitignore) con un JSON por tabla —categorías, productos
// (incluido el precio), relaciones producto↔categoría, fotos y admins—, la lista de archivos de los buckets
// "productos" y "categorias" (storage.json) y los archivos mismos en archivos/{bucket}/{id}/. Si ya hay un respaldo del
// día, el nuevo va en AAAA-MM-DD-2, -3… (nunca se pisa uno anterior). Los archivos que ya estén en otro respaldo con el
// mismo nombre y tamaño se copian de ahí en vez de descargarse (cada foto tiene un nombre único que no se reutiliza). Usa la service role (solo scripts de Node). Para volver a cargarlo: pnpm db:restore (ver ese script).
import { access, copyFile, mkdir, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY en .env.local.");
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const TABLES = {
  categories: "id",
  products: "id",
  product_categories: "product_id,category_id",
  product_images: "id",
  admins: "user_id",
};
const BUCKETS = ["productos", "categorias"];

/** Todas las filas, de 1000 en 1000. */
async function all(table, order) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    let q = db.from(table).select("*").range(from, from + 999);
    for (const col of order.split(",")) q = q.order(col);
    const { data, error } = await q;
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

/** Archivos del bucket (dos niveles: {id}/{archivo}). */
async function files(bucket) {
  const out = [];
  const list = async (prefix) => {
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await db.storage.from(bucket).list(prefix, { limit: 1000, offset });
      if (error) throw new Error(`${bucket}/${prefix}: ${error.message}`);
      for (const f of data) {
        const name = prefix ? `${prefix}/${f.name}` : f.name;
        if (f.id === null) await list(name); // carpeta
        else out.push({ path: name, size: f.metadata?.size ?? null, type: f.metadata?.mimetype ?? null, updated_at: f.updated_at, url: `${url}/storage/v1/object/public/${bucket}/${name}` });
      }
      if (data.length < 1000) return;
    }
  };
  await list("");
  return out;
}

const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());
const exists = (p) => access(p).then(() => true, () => false);
let dir = path.join("backups", day);
for (let n = 2; await exists(dir); n++) dir = path.join("backups", `${day}-${n}`);
const earlier = (await readdir("backups").catch(() => [])).map((d) => path.join("backups", d));
await mkdir(dir, { recursive: true });

const counts = {};
for (const [table, order] of Object.entries(TABLES)) {
  const rows = await all(table, order);
  counts[table] = rows.length;
  await writeFile(path.join(dir, `${table}.json`), JSON.stringify(rows, null, 2));
}
const storage = {};
for (const b of BUCKETS) storage[b] = await files(b);
await writeFile(path.join(dir, "storage.json"), JSON.stringify(storage, null, 2));

/** Copia de otro respaldo o descarga; comprueba el tamaño y reintenta. */
async function saveFile(bucket, f) {
  const rel = path.join("archivos", bucket, f.path);
  const dest = path.join(dir, rel);
  await mkdir(path.dirname(dest), { recursive: true });
  for (const d of earlier) {
    const s = await stat(path.join(d, rel)).catch(() => null);
    if (s?.size === f.size) return copyFile(path.join(d, rel), dest);
  }
  for (let attempt = 1; ; attempt++) {
    const { data, error } = await db.storage.from(bucket).download(f.path);
    if (!error && (f.size === null || data.size === f.size)) return writeFile(dest, Buffer.from(await data.arrayBuffer()));
    if (attempt === 3) throw new Error(`${bucket}/${f.path}: ${error?.message ?? "tamaño distinto al esperado"}`);
  }
}
const queue = BUCKETS.flatMap((b) => storage[b].map((f) => [b, f]));
const bytes = queue.reduce((n, [, f]) => n + (f.size ?? 0), 0);
await Promise.all(Array.from({ length: 8 }, async () => { for (let job; (job = queue.shift()); ) await saveFile(...job); }));

const manifest = {
  created_at: new Date().toISOString(),
  project: new URL(url).host,
  counts,
  files: Object.fromEntries(BUCKETS.map((b) => [b, storage[b].length])),
  files_mb: Number((bytes / 1e6).toFixed(1)),
};
await writeFile(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`Respaldo en ${dir}/`);
console.log(manifest);
