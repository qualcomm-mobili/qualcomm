// Capturas del sitio público en 390 / 768 / 1440 (docs/capturas/rediseno/, fuera de git) y revisión de scroll horizontal a 375 px.
// Uso: LOCAL_ORIGIN=http://localhost:3000 node scripts/verify/capturas.mjs
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright";

const LOCAL = process.env.LOCAL_ORIGIN || "http://localhost:3000";
const OUT = "docs/capturas/rediseno";
const PAGES = {
  home: "/", empresas: "/empresas/", catalogo: "/catalogo/", silleria: "/silleria/", "mobiliario-italiano": "/mobiliario-italiano/",
  subcategoria: "/categoria-producto/silleria/bancas/", tienda: "/tienda/", ficha: "/producto/uno/", proyectos: "/proyectos/", contacto: "/?contacto&producto=uno",
  nosotros: "/qualcomm/", showroom: "/showroom/", "descargar-catalogo": "/descargar-catalogo/", aviso: "/aviso-de-privacidad/", "404": "/no-existe/",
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

// Contacto y WhatsApp, 3 estados cada uno (formulario, confirmación, éxito). El éxito del contacto necesita un servidor que
// envíe (o lo simule); WhatsApp, un número en site.json. wa.me no se abre.
const { whatsapp } = JSON.parse(await readFile("src/content/site.json", "utf8"));
for (const width of [375, 1440]) {
  const page = await (await browser.newContext({ viewport: { width, height: width === 375 ? 812 : 900 }, deviceScaleFactor: 2, reducedMotion: "reduce" })).newPage();
  await page.route("https://wa.me/**", (r) => r.abort());
  const modal = page.locator('dialog[aria-modal="true"][open]');
  const shot = async (name) => { await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/${name}-${width}.png` }); };
  const flow = async (name, values) => {
    await modal.getByText("Producto de interés").waitFor();
    for (const [k, v] of Object.entries(values)) await page.fill(`#${name}-${k}`, v);
    if (name === "whatsapp") await page.check("#whatsapp-aviso");
    await shot(`${name}-1-formulario`);
    await modal.locator('button[type="submit"]').click();
    await shot(`${name}-2-confirmacion`);
    await modal.locator('button:text-is("Confirmar y enviar")').click();
    if (await modal.locator("svg circle").waitFor({ timeout: 6000 }).then(() => true, () => false)) await shot(`${name}-3-exito`);
    else problems.push(`${width}: ${name} sin captura de éxito (el servidor no envía)`);
  };
  await page.goto(LOCAL + "/producto/uno/", { waitUntil: "networkidle" });
  if (whatsapp.number) await shot("whatsapp-0-boton");
  await page.click('main a:has-text("¡Me interesa!")');
  await flow("contacto", { nombre: "Nombre de Prueba", correo: "prueba@example.com", telefono: "81 0000 0000" });
  await modal.locator('button[aria-label="Cerrar"]').click();
  if (whatsapp.number) {
    await page.click('a[aria-label="Escríbenos por WhatsApp"]');
    await flow("whatsapp", { nombre: "Nombre de Prueba", telefono: "81 0000 0000" });
  }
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
