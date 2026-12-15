// Teclado y formularios del sitio público: mega menú, menú móvil, visor de fotos, filtros y LeadForm.
// Uso: LOCAL_ORIGIN=http://localhost:3000 node scripts/verify/interaccion.mjs
// LEADS=ok si el servidor tiene configurado (o simulado) el envío; por defecto espera el aviso de contacto directo.
// No usar LEADS=ok contra un servidor con Resend real: enviaría los correos de prueba.
import { chromium } from "playwright";

const LOCAL = process.env.LOCAL_ORIGIN || "http://localhost:3000";
const SENDS = process.env.LEADS === "ok";
let failures = 0;
const check = (ok, msg) => { if (!ok) failures++; console.log(ok ? "· OK" : "✗ FALLA", msg); };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => check(false, `error en ${page.url()}: ${e.message}`));
const go = async (p) => { await page.goto(LOCAL + p); await page.waitForLoadState("networkidle"); };
const focused = () => page.evaluate(() => document.activeElement.getAttribute("aria-label") ?? document.activeElement.textContent.trim());

// Mega menú
await go("/");
const mega = page.locator("header nav button");
check((await page.evaluate(() => getComputedStyle(document.querySelector("header")).backgroundColor)) === "rgba(0, 0, 0, 0)", "Home: header transparente arriba");
await page.keyboard.press("Tab");
check((await focused()) === "Saltar al contenido", "primer Tab: saltar al contenido");
await mega.focus();
await page.keyboard.press("Enter");
check((await mega.getAttribute("aria-expanded")) === "true", "mega menú: Enter abre");
const seen = new Set();
for (let i = 0; i < 11; i++) { await page.keyboard.press("Tab"); seen.add(await focused()); }
check(seen.size === 11 && (await focused()) === "Catálogo", `mega menú: Tab da la vuelta dentro (${seen.size} elementos)`);
await page.keyboard.press("Shift+Tab");
check((await focused()).startsWith("Muestrario"), "mega menú: Mayús+Tab va al último");
await page.keyboard.press("Escape");
check((await mega.getAttribute("aria-expanded")) === "false" && (await focused()) === "Catálogo", "mega menú: Esc cierra y devuelve el foco");
await page.keyboard.press("Space");
await page.mouse.click(700, 800);
check((await mega.getAttribute("aria-expanded")) === "false", "mega menú: clic fuera cierra");
await mega.click();
await page.click('#menu-catalogo a[href="/silleria/"]');
await page.waitForURL("**/silleria/");
check((await mega.getAttribute("aria-expanded")) === "false", "mega menú: cierra al navegar");
check((await mega.getAttribute("aria-current")) === "true", "Catálogo marcado como activo en /silleria/");
await go("/empresas/");
check((await page.locator('nav[aria-label="Principal"] a[aria-current="page"]').innerText()) === "Empresas", "enlace activo en desktop");
await go("/");
await page.mouse.wheel(0, 600);
await page.waitForTimeout(500);
check((await page.evaluate(() => getComputedStyle(document.querySelector("header")).backgroundColor)) !== "rgba(0, 0, 0, 0)", "Home: header sólido al hacer scroll");

// Menú móvil
await page.setViewportSize({ width: 390, height: 844 });
await go("/empresas/");
await page.locator('button[aria-label="Abrir menú"]').focus();
await page.keyboard.press("Enter");
check(await page.locator('dialog[aria-label="Menú"]').isVisible(), "menú móvil: Enter abre");
check((await page.evaluate(() => document.documentElement.style.overflow)) === "hidden", "menú móvil: bloquea el scroll");
check((await page.locator('dialog a[aria-current="page"]').innerText()) === "Empresas", "menú móvil: enlace activo");
let inside = true;
for (let i = 0; i < 12; i++) { await page.keyboard.press("Tab"); inside &&= await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest("dialog")); }
check(inside, "menú móvil: el foco no sale al fondo");
await page.keyboard.press("Escape");
await page.waitForTimeout(200);
check((await focused()) === "Abrir menú" && (await page.evaluate(() => document.documentElement.style.overflow)) === "", "menú móvil: Esc cierra, devuelve foco y scroll");
await page.click('button[aria-label="Abrir menú"]');
await page.click("dialog summary");
await page.click('dialog a[href="/sofas/"]');
await page.waitForURL("**/sofas/");
check(!(await page.locator('dialog[aria-label="Menú"]').isVisible()), "menú móvil: cierra al navegar");
await page.setViewportSize({ width: 1440, height: 900 });

// Visor
await go("/proyectos/");
const card = page.locator("article button").first();
await card.focus();
await page.keyboard.press("Enter");
const viewer = page.locator("dialog[open]");
check(await viewer.isVisible(), "visor: Enter abre");
await page.keyboard.press("ArrowLeft");
check(/11 \/ 11/.test(await viewer.innerText()), "visor: ← da la vuelta a la última");
await page.keyboard.press("ArrowRight");
check(/1 \/ 11/.test(await viewer.innerText()), "visor: →");
await page.keyboard.press("Escape");
await page.waitForTimeout(200);
check((await page.locator("dialog[open]").count()) === 0 && (await card.evaluate((e) => e === document.activeElement)), "visor: Esc cierra y devuelve el foco");

// Filtros
await go("/tienda/");
const total = await page.locator("main ul > li > a").count();
await page.click('main button:text-is("Recepciones")');
const some = await page.locator('main a[href^="/producto/"]').count();
check(page.url().endsWith("?categoria=recepciones") && some > 0 && some < total, `tienda: filtra (${some} de ${total}) y lo guarda en la URL`);
await page.goBack();
check((await page.locator('main a[href^="/producto/"]').count()) === total, "tienda: atrás quita el filtro");
await go("/tienda/?categoria=sillas-visita");
check((await page.locator('main button[aria-pressed="true"]').allInnerTexts()).join() === "Sillería,Sillas visita", "tienda: enlace directo a una subcategoría");

// 404
const notFound = await page.goto(LOCAL + "/no-existe/");
check(notFound.status() === 404 && (await page.locator("h1").innerText()).toLowerCase() === "página no encontrada", "404 propio");
await page.locator("#buscar-categoria").pressSequentially("ejecut", { delay: 60 });
await page.locator('main a:text-is("Sillas ejecutivas")').waitFor({ timeout: 5000 });
check(true, "404: el buscador encuentra subcategorías sin acentos ni mayúsculas");
await go("/producto/no-existe-xyz/");
check((await page.locator("h1").innerText()).toLowerCase() === "página no encontrada", "ficha inexistente: 404 propio");

// Formularios
await go("/producto/uno/");
await page.click('main a:has-text("¡Me interesa!")');
await page.waitForURL("**/contacto/?producto=uno");
await page.getByText("Producto de interés").waitFor();
check((await page.inputValue("#contacto-mensaje")) === "Me interesa el producto Uno.", "¡Me interesa! llega al formulario prellenado");
await page.click('form button[type="submit"]');
check((await page.locator("form [role=alert]").count()) === 2 && (await page.evaluate(() => document.activeElement.id)) === "contacto-nombre", "errores accesibles y foco en el primero");
await page.fill("#contacto-nombre", "Prueba Local");
await page.fill("#contacto-correo", "mal");
await page.click('form button[type="submit"]');
check((await page.locator("#contacto-correo-error").innerText()).includes("Revisa el correo"), "correo inválido");
await page.fill("#contacto-correo", "prueba@example.com");
const outcome = async (label) => {
  await page.click('form button[type="submit"]');
  if (SENDS) {
    await page.waitForURL("**/gracias-por-contactarnos/");
    check(true, `${label}: enviado → /gracias-por-contactarnos/`);
  } else {
    await page.locator("form [role=alert]").filter({ hasText: "No pudimos enviar" }).waitFor();
    check((await page.locator('form a[href^="tel:"]').count()) === 1, `${label}: sin configuración no finge éxito y da contacto directo`);
  }
};
await outcome("contacto");
await go("/empresas/");
for (const [k, v] of Object.entries({ nombre: "Prueba Local", empresa: "Empresa de Prueba", correo: "prueba@example.com", telefono: "81 0000 0000", ciudad: "Monterrey" })) await page.fill(`#empresarial-${k}`, v);
await page.selectOption("#empresarial-tipo", "Comedor");
await page.selectOption("#empresarial-puestos", "26 a 50");
await page.click('form button[type="submit"]');
check((await page.locator("#empresarial-aviso-error").count()) === 1, "empresarial: exige aceptar el aviso");
await page.check("#empresarial-aviso");
await outcome("empresarial");
if (!SENDS) check((await page.inputValue("#empresarial-empresa")) === "Empresa de Prueba" && (await page.inputValue("#empresarial-tipo")) === "Comedor", "tras fallar, conserva lo escrito");
await go("/descargar-catalogo/");
await page.fill("#catalogo-nombre", "Prueba Local");
await page.fill("#catalogo-correo", "prueba@example.com");
await outcome("catálogo");

await browser.close();
console.log(failures ? `\n${failures} fallas` : "\nTodo OK");
process.exitCode = failures ? 1 : 0;
