// Capturas del sitio público en 390 / 768 / 1440 (docs/capturas/rediseno/, fuera de git) y revisión de scroll horizontal a 375 px.
// Uso: LOCAL_ORIGIN=http://localhost:3000 node scripts/verify/capturas.mjs
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const LOCAL = process.env.LOCAL_ORIGIN || "http://localhost:3000";
const OUT = "docs/capturas/rediseno";
const PAGES = {
  home: "/", empresas: "/empresas/", catalogo: "/catalogo/", silleria: "/silleria/", "mobiliario-italiano": "/mobiliario-italiano/",
  subcategoria: "/categoria-producto/silleria/bancas/", tienda: "/tienda/", ficha: "/producto/uno/", proyectos: "/proyectos/", contacto: "/contacto/?producto=uno",
  nosotros: "/qualcomm/", showroom: "/showroom/", "descargar-catalogo": "/descargar-catalogo/", aviso: "/aviso-de-privacidad/", gracias: "/gracias-por-contactarnos/", "404": "/no-existe/",
};
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const problems = [];
for (const width of [390, 768, 1440]) {
  const ctx = await browser.newContext({ viewport: { width, height: width === 1440 ? 900 : width === 768 ? 1024 : 844 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`${width} ${page.url()}: ${e.message}`));
  page.on("response", (r) => r.status() >= 400 && !r.url().includes("no-existe") && problems.push(`${width} ${r.status()} ${r.url()}`));
  page.on("console", (m) => m.type() === "error" && !page.url().includes("no-existe") && !m.text().includes("Failed to load resource") && problems.push(`${width} ${page.url()}: ${m.text()}`));
  for (const [name, path] of Object.entries(PAGES)) {
    await page.goto(LOCAL + path, { waitUntil: "load" });
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${OUT}/${name}-${width}.png`, fullPage: true });
  }
  await page.goto(LOCAL + "/");
  if (width === 1440) {
    await page.click("header nav button");
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/mega-menu-${width}.png` });
  } else {
    await page.click('button[aria-label="Abrir menú"]');
    await page.click("dialog summary");
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/menu-movil-${width}.png` });
  }
  await ctx.close();
}
const small = await (await browser.newContext({ viewport: { width: 375, height: 700 } })).newPage();
for (const path of Object.values(PAGES)) {
  await small.goto(LOCAL + path);
  const w = await small.evaluate(() => document.documentElement.scrollWidth);
  if (w > 375) problems.push(`375 px ${path}: ancho ${w}`);
}
await browser.close();
console.log(problems.length ? problems.join("\n") : "Sin errores de consola ni scroll horizontal a 375 px");
process.exitCode = problems.length ? 1 : 0;
