// Pasa las fotos del catálogo de public/wp-content/ a Supabase Storage (tarea única, diciembre de 2026).
//
//   node --env-file=.env.local scripts/db/migrate-photos.mjs          → SIMULACIÓN: dice qué subiría
//   node --env-file=.env.local scripts/db/migrate-photos.mjs --yes    → sube los archivos y escribe el mapa y el SQL
//   … --source backups/wp-content-2026-12-15                          → otra carpeta con uploads/ adentro
//
// Cada fila que usa una foto recibe su propia copia, con la ruta que usa el panel ({id}/{uuid}.jpg|webp), porque el panel
// borra el archivo al quitar la foto. El uuid sale de la fila: repetirlo no duplica nada. No escribe en las tablas: eso lo
// hace supabase/migrations/0008_fotos_a_storage.sql (se genera aquí, junto con supabase/rollback/0008_*.sql para revertir).
// Escribe src/content/catalog-photos.json: ruta en Storage → ruta vieja y medidas (redirecciones, JSON-LD y pruebas).
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { MAX_BYTES, publicPhotoUrl, STORAGE_PATH } from "../../src/lib/admin/photo-rules.ts";

const OLD = "/wp-content/";
const apply = process.argv.includes("--yes");
const source = process.argv.includes("--source") ? process.argv[process.argv.indexOf("--source") + 1] : "public/wp-content";
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY en .env.local.");
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};
const rows = async (table, columns) => {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const page = must(await db.from(table).select(columns).order("id").range(from, from + 999), table);
    out.push(...page);
    if (page.length < 1000) return out;
  }
};

// ---------- Qué columnas apuntan a /wp-content/ ----------
const jobs = [];
const add = (table, row, column, bucket, owner) => row[column]?.startsWith(OLD) && jobs.push({ table, id: row.id, column, bucket, owner, from: row[column] });
for (const r of await rows("product_images", "id, product_id, src")) add("product_images", r, "src", "productos", r.product_id);
for (const r of await rows("products", "id, og_image")) add("products", r, "og_image", "productos", r.id);
for (const r of await rows("categories", "id, image, tile_image, seo_og_image")) for (const c of ["tile_image", "image", "seo_og_image"]) add("categories", r, c, "categorias", r.id);

// ---------- Archivos: tal cual si son JPEG; lo demás (un PNG) a WebP, que es lo que acepta el bucket ----------
let converted = 0;
let bytes = 0;
for (const j of jobs) {
  let data = await readFile(path.join(source, j.from.slice(OLD.length)));
  let meta = await sharp(data).metadata();
  if (meta.format !== "jpeg") {
    data = await sharp(data).webp({ quality: 90 }).toBuffer();
    meta = await sharp(data).metadata();
    converted++;
  }
  if (data.length > MAX_BYTES) throw new Error(`${j.from} pesa más de 5 MB.`);
  const h = createHash("sha1").update(`${j.table}:${j.id}:${j.column}:${j.from}`).digest("hex");
  const uuid = `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
  j.path = `${j.owner}/${uuid}.${meta.format === "jpeg" ? "jpg" : "webp"}`;
  if (!STORAGE_PATH(j.owner).test(j.path)) throw new Error(`Ruta no válida para el panel: ${j.path}`);
  Object.assign(j, { data, type: `image/${meta.format}`, width: meta.width, height: meta.height, to: publicPhotoUrl(url, j.path, j.bucket) });
  bytes += data.length;
}
console.log(`${jobs.length} fotos por subir (${(bytes / 1e6).toFixed(1)} MB), de ${new Set(jobs.map((j) => j.from)).size} archivos; ${converted} convertida(s) a WebP.`);
if (!jobs.length) process.exit(0);
if (!apply) {
  console.log("Simulación: no se subió ni se escribió nada. Para hacerlo, repite con --yes.");
  process.exit(0);
}

// ---------- Subida (sin pisar: si ya está con el mismo peso, se salta) ----------
const present = new Map();
for (const [bucket, owner] of new Map(jobs.map((j) => [`${j.bucket}/${j.owner}`, [j.bucket, j.owner]])).values()) {
  for (const f of must(await db.storage.from(bucket).list(String(owner), { limit: 1000 }), "listar")) present.set(`${bucket}/${owner}/${f.name}`, f.metadata?.size);
}
const queue = [...jobs];
let uploaded = 0;
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let j; (j = queue.shift()); ) {
      const size = present.get(`${j.bucket}/${j.path}`);
      if (size === j.data.length) continue;
      if (size !== undefined) throw new Error(`${j.bucket}/${j.path} ya existe con otro peso.`);
      for (let attempt = 1; ; attempt++) {
        const { error } = await db.storage.from(j.bucket).upload(j.path, j.data, { contentType: j.type, cacheControl: "31536000" });
        if (!error) break;
        if (attempt === 3) throw new Error(`${j.bucket}/${j.path}: ${error.message}`);
      }
      uploaded++;
    }
  }),
);
// Lo publicado debe ser idéntico, byte por byte.
const check = [...jobs];
await Promise.all(
  Array.from({ length: 8 }, async () => {
    for (let j; (j = check.shift()); ) {
      const res = await fetch(j.to);
      if (!res.ok || !Buffer.from(await res.arrayBuffer()).equals(j.data)) throw new Error(`La copia publicada no coincide: ${j.to}`);
    }
  }),
);

// ---------- Mapa y SQL ----------
await writeFile("src/content/catalog-photos.json", JSON.stringify(Object.fromEntries(jobs.map((j) => [`${j.bucket}/${j.path}`, { from: j.from, width: j.width, height: j.height }])), null, 0).replace(/\},/g, "},\n") + "\n");
const q = (s) => `'${s.replaceAll("'", "''")}'`;
const base = publicPhotoUrl(url, "", "productos").replace(/productos\/$/, "");
const sql = (revert) => {
  const values = (table, column) => jobs.filter((j) => j.table === table && j.column === column).map((j) => `    (${j.id}, ${q(j.from)}, ${q(j.path)})`).join(",\n");
  const update = (table, column, bucket) => {
    const full = `${q(`${base}${bucket}/`)} || m.path`;
    const photos = table === "product_images";
    return revert
      ? `update public.${table} t set ${column} = m.old_src${photos ? ", storage_path = null" : ""}\nfrom (values\n${values(table, column)}\n  ) as m(id, old_src, path)\nwhere t.id = m.id and t.${column} = ${full};\n`
      : `update public.${table} t set ${column} = ${full}${photos ? ", storage_path = m.path" : ""}\nfrom (values\n${values(table, column)}\n  ) as m(id, old_src, path)\nwhere t.id = m.id and t.${column} = m.old_src;\n`;
  };
  const parts = [["product_images", "src", "productos"], ["products", "og_image", "productos"], ["categories", "tile_image", "categorias"], ["categories", "image", "categorias"], ["categories", "seo_og_image", "categorias"]].filter(([t, c]) => jobs.some((j) => j.table === t && j.column === c));
  return [
    revert
      ? "-- Revierte 0008_fotos_a_storage.sql: las filas vuelven a /wp-content/. Solo sirve mientras el sitio publicado conserve\n-- public/wp-content/. No borra archivos de Storage ni toca fotos cambiadas después en el panel.\n"
      : "-- Las fotos del catálogo pasan de /wp-content/ (archivos del repo) a Supabase Storage.\n-- Generado por scripts/db/migrate-photos.mjs, que ya subió los archivos. Aplicar ANTES de publicar el código sin\n-- public/wp-content/. Solo cambia filas que sigan con la ruta vieja: respeta lo editado en el panel mientras tanto.\n-- Todo o nada: si falta un archivo o queda una ruta vieja, se cancela completo.\n",
    "begin;\n",
    "-- Conserva updated_at (fecha de modificación que publica el sitio).\nalter table public.products disable trigger products_touch;\n",
    ...parts.map(([t, c, b]) => update(t, c, b)),
    "alter table public.products enable trigger products_touch;\n",
    revert
      ? ""
      : `do $$
declare n int;
begin
  select (select count(*) from public.product_images where src like '/wp-content/%')
       + (select count(*) from public.products where og_image like '/wp-content/%')
       + (select count(*) from public.categories where image like '/wp-content/%' or tile_image like '/wp-content/%' or seo_og_image like '/wp-content/%')
    into n;
  if n > 0 then raise exception 'Quedan % referencias a /wp-content/', n; end if;
  select count(*) into n from public.product_images i
   where i.storage_path is not null
     and not exists (select 1 from storage.objects o where o.bucket_id = 'productos' and o.name = i.storage_path);
  if n > 0 then raise exception 'Faltan % archivos en el bucket productos', n; end if;
end $$;
`,
    "commit;\n",
  ].filter(Boolean).join("\n");
};
await mkdir("supabase/rollback", { recursive: true });
await writeFile("supabase/migrations/0008_fotos_a_storage.sql", sql(false));
await writeFile("supabase/rollback/0008_fotos_a_storage.sql", sql(true));
console.log(`${uploaded} subidas, ${jobs.length - uploaded} ya estaban; las ${jobs.length} verificadas. Falta aplicar supabase/migrations/0008_fotos_a_storage.sql.`);
