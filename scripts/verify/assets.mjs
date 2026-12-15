// Revisa que public/ y las referencias coincidan. Falla si hay:
//   · archivos en public/ que nadie usa;
//   · referencias (src/, next.config.ts) a archivos que no existen;
//   · redirecciones de media-redirects.json con destino inexistente o con el archivo viejo todavía en su lugar.
// public/wp-content/ se acepta aparte: son las fotos del catálogo y la base de datos apunta ahí. Se listan los archivos que no
// salen en los JSON de la migración, sin fallar. Cuando las fotos pasen a Supabase Storage, quitar CATALOG.
// Uso: node scripts/verify/assets.mjs
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";

const CATALOG = "/wp-content/";
async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const f = path.posix.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(f)));
    else out.push(f);
  }
  return out;
}

const files = new Map();
for (const f of await walk("public")) files.set(f.slice("public".length).normalize("NFC"), (await stat(f)).size);

// Rutas con extensión bajo las carpetas de public/ o en su raíz, en código, estilos y datos. Sin el inventario de medidas
// (media.json) ni el mapeo (media-redirects.json).
const roots = [...new Set([...files.keys()].filter((f) => f.split("/").length > 2).map((f) => f.split("/")[1]).concat("img", "wp-content", "descargas"))];
const inFolder = new RegExp(`["'\`(](/(?:${roots.join("|")})/[^"'\`)\\\\]+\\.[a-z0-9]{2,5})`, "gi");
const atRoot = /["'`(](\/[\w.-]+\.(?:ico|svg|png|jpe?g|webp|avif|gif|pdf))["'`)]/gi;
const used = new Map();
for (const f of [...(await walk("src")), "next.config.ts"]) {
  if (!/\.(tsx?|css|json|mjs)$/.test(f) || /content\/media(-redirects)?\.json$/.test(f)) continue;
  const text = await readFile(f, "utf8");
  for (const re of [inFolder, atRoot]) for (const m of text.matchAll(re)) {
    const ref = decodeURI(m[1]).normalize("NFC");
    if (!used.has(ref)) used.set(ref, f);
  }
}

const problems = [];
const unusedCatalog = [];
for (const f of files.keys()) {
  if (used.has(f)) continue;
  if (f.startsWith(CATALOG) && !path.basename(f).startsWith(".")) unusedCatalog.push(f);
  else problems.push(`sin uso: ${f}`);
}
for (const [ref, from] of used) if (!files.has(ref)) problems.push(`no existe: ${ref} (en ${from})`);
const redirects = Object.entries(JSON.parse(await readFile("src/content/media-redirects.json", "utf8")));
for (const [from, to] of redirects) {
  if (!files.has(to)) problems.push(`redirección a un archivo que no existe: ${from} → ${to}`);
  if (files.has(from)) problems.push(`redirección que tapa un archivo: ${from}`);
}

const mb = (list) => `${(list.reduce((n, [, size]) => n + size, 0) / 1e6).toFixed(1)} MB`;
const all = [...files];
const catalog = all.filter(([f]) => f.startsWith(CATALOG));
console.log(`public/: ${all.length} archivos, ${mb(all)} · catálogo en ${CATALOG}: ${catalog.length}, ${mb(catalog)} · redirecciones: ${redirects.length}`);
if (unusedCatalog.length) console.log(`Aviso: ${unusedCatalog.length} archivos de ${CATALOG} no salen en los JSON (puede usarlos la base):\n  ${unusedCatalog.join("\n  ")}`);
console.log(problems.length ? `\n${problems.join("\n")}\n\n${problems.length} problemas` : "Todo OK");
process.exitCode = problems.length ? 1 : 0;
