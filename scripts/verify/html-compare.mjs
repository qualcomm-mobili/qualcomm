// Compara dos capturas de scripts/verify/html-snapshot.mjs por CONTENIDO, no byte a byte.
// Entre dos builds cambia la serialización aunque la página sea la misma (orden en que React sube <meta>
// al <head>, cuántos <script> usa el streaming RSC, separadores <!-- -->, ids de filas RSC), así que se compara:
//   · estado HTTP (y Location);
//   · <head>: multiconjunto de etiquetas (title/meta/link) con sus atributos;
//   · <body>: DOM sin <script> ni comentarios;
//   · JSON-LD parseado;
//   · payload RSC: multiconjunto de filas, sin ids, hashes de /_next/static ni pistas "h" del router;
//   · textos que no son HTML (sitemap.xml, robots.txt): tal cual.
//   node scripts/verify/html-compare.mjs <antes> <después> [--seo]
// Las imágenes movidas (src/content/media-redirects.json) cuentan como iguales: se traducen en la captura de antes.
// Con --seo (cambios de diseño) solo compara estado, title, metas, canonical y JSON-LD; ignora cuerpo, RSC, estilos,
// precargas e íconos.
import { readFile, readdir } from "node:fs/promises";
import * as cheerio from "cheerio";

const SEO = process.argv.includes("--seo");
const [a, b] = process.argv.slice(2).filter((x) => x !== "--seo");
const moved = Object.entries(JSON.parse(await readFile("src/content/media-redirects.json", "utf8")));
const translate = (s) => moved.reduce((t, [from, to]) => t.replaceAll(from, to).replaceAll(encodeURIComponent(from), encodeURIComponent(to)), s);
const stat = (s) => s.replace(/\/_next\/static\/[^"'\\\s)]+/g, "/_next/static/…");

function parts(raw) {
  const [, status, ...rest] = raw.split("\n");
  const body = rest.join("\n");
  if (!/^\s*<!DOCTYPE html/i.test(body)) return { status, text: body };
  const $ = cheerio.load(stat(body));
  const tag = (el) => `<${el.tagName} ${Object.entries(el.attribs).sort().map(([k, v]) => `${k}="${v}"`).join(" ")}>${el.tagName === "title" ? $(el).text() : ""}`;
  const head = $("head").children("title, meta, link").toArray().map(tag).sort();
  const seo = head.filter((t) => !/^<link .*rel="(preload|stylesheet|icon|apple-touch-icon)"/.test(t));
  const ld = $('script[type="application/ld+json"]').toArray().map((s) => JSON.stringify(JSON.parse($(s).html())));
  if (SEO) return { status, head: seo, ld };
  const rsc = $("script").toArray().map((s) => $(s).html()).flatMap((js) => [...js.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)].map((m) => JSON.parse(`"${m[1]}"`))).join("");
  const rows = rsc.split(/\n(?=[0-9a-f]*:)/).map((r) => r.replace(/^[0-9a-f]*:/, "").replace(/"\$[A-Za-z@]*[0-9a-f]+"/g, '"$ref"').replace(/"h":\d+/g, '"h":N').replace(/"b":"[^"]+"/g, '"b":"…"').trim()).filter(Boolean).sort();
  $("script").remove();
  $("*").contents().filter((_, n) => n.type === "comment").remove();
  return { status, head, ld, rows, body: $("body").html().replace(/\s+/g, " ") };
}

const res = { iguales: 0, distintas: [] };
for (const n of (await readdir(a)).sort()) {
  const [x, y] = [parts(translate(await readFile(`${a}/${n}`, "utf8"))), parts(await readFile(`${b}/${n}`, "utf8"))];
  const diffs = Object.keys({ ...x, ...y }).filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k]));
  if (!diffs.length) res.iguales++;
  else res.distintas.push({ n, diffs, x, y });
}
console.log(`Iguales en contenido: ${res.iguales} · Distintas: ${res.distintas.length}`);
for (const { n, diffs, x, y } of res.distintas) {
  console.log(`\n## ${n}: ${diffs.join(", ")}`);
  for (const k of diffs) {
    if (Array.isArray(x[k])) {
      const sy = new Set(y[k] ?? []), sx = new Set(x[k] ?? []);
      console.log(`- ${k} solo antes:   ${JSON.stringify((x[k] ?? []).filter((r) => !sy.has(r)).map((r) => r.slice(0, 400)))}`);
      console.log(`- ${k} solo después: ${JSON.stringify((y[k] ?? []).filter((r) => !sx.has(r)).map((r) => r.slice(0, 400)))}`);
    } else {
      const [p, q] = [String(x[k]), String(y[k])];
      let i = 0;
      while (p[i] === q[i]) i++;
      console.log(`- ${k} antes:   ${JSON.stringify(p.slice(Math.max(0, i - 120), i + 200))}\n- ${k} después: ${JSON.stringify(q.slice(Math.max(0, i - 120), i + 200))}`);
    }
  }
}
process.exitCode = res.distintas.length ? 1 : 0;
