// Guarda (o compara) el HTML de todas las URLs del sitio local, para confirmar que un cambio interno
// (p. ej. leer el catálogo de Supabase en vez de los JSON) no altera lo publicado.
//
//   LOCAL_ORIGIN=http://localhost:3000 node scripts/verify/html-snapshot.mjs save <carpeta>
//   node scripts/verify/html-snapshot.mjs diff <carpeta-antes> <carpeta-después>
//
// URLs: las de data/inventory.json (páginas + descubiertas) más sitemap.xml, robots.txt, /tokens/ y dos rutas
// inexistentes (para el 404). Se guarda el estado HTTP y el cuerpo. Al comparar se ignora lo que cambia en
// cada build aunque el contenido sea el mismo: nombres con hash de /_next/static/ y el buildId.
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const [mode, a, b] = process.argv.slice(2);
const file = (dir, p) => path.join(dir, (p.replace(/^\/|\/$/g, "").replace(/[/?=&]/g, "__") || "_home") + ".txt");

if (mode === "save" && a) {
  const LOCAL = process.env.LOCAL_ORIGIN || "http://localhost:3000";
  const inv = JSON.parse(await readFile("data/inventory.json", "utf8"));
  const paths = [
    ...new Set([
      ...inv.pages.map((p) => p.path),
      ...inv.discoveredUrls.map((d) => d.path),
      "/sitemap.xml",
      "/robots.txt",
      "/tokens/",
      "/producto/no-existe-xyz/",
      "/categoria-producto/silleria/no-existe-xyz/",
    ]),
  ];
  await mkdir(a, { recursive: true });
  let i = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (i < paths.length) {
        const p = paths[i++];
        const res = await fetch(LOCAL + p, { redirect: "manual" });
        const loc = res.headers.get("location");
        await writeFile(file(a, p), `${p}\n${res.status}${loc ? " " + loc : ""}\n${await res.text()}`);
      }
    }),
  );
  console.log(`${paths.length} URLs guardadas en ${a}`);
} else if (mode === "diff" && a && b) {
  const norm = (s) =>
    s
      .replace(/\/_next\/static\/[^"'\\\s)]+/g, "/_next/static/…")
      .replace(/"buildId":"[^"]+"/g, '"buildId":"…"')
      .replace(/\\"b\\":\\"[^"\\]+\\"/g, '\\"b\\":\\"…\\"');
  const names = (await readdir(a)).sort();
  const other = new Set(await readdir(b));
  let same = 0;
  const diffs = [];
  for (const n of names) {
    if (!other.has(n)) {
      diffs.push({ n, why: "falta en después" });
      continue;
    }
    other.delete(n);
    const [x, y] = [norm(await readFile(path.join(a, n), "utf8")), norm(await readFile(path.join(b, n), "utf8"))];
    if (x === y) {
      same++;
      continue;
    }
    let k = 0;
    while (x[k] === y[k]) k++;
    diffs.push({ n, why: `difiere en el carácter ${k}`, antes: x.slice(Math.max(0, k - 80), k + 160), despues: y.slice(Math.max(0, k - 80), k + 160) });
  }
  for (const n of other) diffs.push({ n, why: "solo en después" });
  console.log(`Iguales: ${same} · Diferentes: ${diffs.length}`);
  for (const d of diffs) console.log(`\n## ${d.n}: ${d.why}${d.antes ? `\n- antes:   ${JSON.stringify(d.antes)}\n- después: ${JSON.stringify(d.despues)}` : ""}`);
  process.exitCode = diffs.length ? 1 : 0;
} else {
  console.error("Uso: html-snapshot.mjs save <carpeta> | diff <antes> <después>");
  process.exitCode = 2;
}
