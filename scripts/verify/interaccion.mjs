// Teclado y formularios del sitio público: mega menú, menú móvil, visor de fotos, filtros y LeadForm.
// Uso: LOCAL_ORIGIN=http://localhost:3000 node scripts/verify/interaccion.mjs
// LEADS=ok si el servidor tiene configurado (o simulado) el envío; por defecto espera el aviso de contacto directo.
// No usar LEADS=ok contra un servidor con Resend real: enviaría los correos de prueba.
import { readFile } from "node:fs/promises";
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
check((await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)) === "hidden", "menú móvil: bloquea el scroll");
check((await page.locator('dialog a[aria-current="page"]').innerText()) === "Empresas", "menú móvil: enlace activo");
let inside = true;
for (let i = 0; i < 12; i++) { await page.keyboard.press("Tab"); inside &&= await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest("dialog")); }
check(inside, "menú móvil: el foco no sale al fondo");
await page.keyboard.press("Escape");
await page.waitForTimeout(200);
check((await focused()) === "Abrir menú" && (await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)) === "visible", "menú móvil: Esc cierra, devuelve foco y scroll");
await page.click('button[aria-label="Abrir menú"]');
await page.click("dialog summary");
await page.click('dialog a[href="/sofas/"]');
await page.waitForURL("**/sofas/");
check(!(await page.locator('dialog[aria-label="Menú"]').isVisible()), "menú móvil: cierra al navegar");
await page.setViewportSize({ width: 1440, height: 900 });

// Desplazamiento al navegar: siempre arriba; las anclas bajan a su sección y Atrás regresa a donde estabas
const scrollTop = () => page.evaluate(() => Math.round(window.scrollY));
/** Espera a que el scroll se quede quieto (una animación en curso daría un valor falso). */
const settled = async () => {
  for (let last = -1, same = 0; same < 4; ) {
    await page.waitForTimeout(100);
    const now = await scrollTop();
    same = now === last ? same + 1 : 0;
    last = now;
  }
  return scrollTop();
};
const toBottom = async () => { await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" })); await settled(); };
const { navigation } = JSON.parse(await readFile("src/content/site.json", "utf8"));
const inMega = [...navigation.catalog.categories, ...navigation.catalog.links].filter((l) => !l.external).map((l) => l.href);
const destinations = [...inMega, ...navigation.links.map((l) => l.href)];
/** Usa el menú de cada tamaño de pantalla. */
const navigate = async (href, width) => {
  if (width < 1025) {
    await page.click('button[aria-label="Abrir menú"]');
    const details = page.locator('dialog[aria-label="Menú"] details');
    if (inMega.includes(href) && !(await details.evaluate((d) => d.open))) await details.locator("summary").click();
    await page.click(`dialog[aria-label="Menú"] a[href="${href}"]`);
  } else if (inMega.includes(href)) {
    await mega.click();
    await page.click(`#menu-catalogo a[href="${href}"]`);
  } else await page.click(`nav[aria-label="Principal"] a[href="${href}"]`);
  await page.waitForURL(`**${href}`);
};
for (const [width, height] of [[1440, 900], [375, 700]]) {
  await page.setViewportSize({ width, height });
  for (const [label, prepare] of [
    ["desde arriba", async () => {}],
    ["desde abajo", toBottom],
    ["tras abrir y cerrar el contacto", async () => {
      await toBottom();
      await page.locator('header a:text-is("Cotizar"):visible').click();
      await page.locator('dialog[aria-modal="true"][open]').waitFor();
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);
    }],
    ["tras llegar con ?contacto", async () => {
      await go("/?contacto");
      await page.locator('dialog[aria-modal="true"][open]').waitFor();
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);
    }],
  ]) {
    const wrong = [];
    for (const href of destinations) {
      await go("/");
      await prepare();
      await navigate(href, width);
      const y = await settled();
      if (y !== 0) wrong.push(`${href} abre en ${y}`);
    }
    check(!wrong.length, `navegar ${label} (${width} px): las ${destinations.length} páginas del menú abren arriba${wrong.length ? `: ${wrong.join(", ")}` : ""}`);
  }
  await go("/empresas/");
  await page.evaluate(() => window.scrollTo({ top: 900, behavior: "instant" }));
  const left = await settled();
  await navigate("/proyectos/", width);
  check((await settled()) === 0, `(${width} px) de una página interna a otra: abre arriba`);
  await page.goBack();
  await page.waitForURL("**/empresas/");
  const back = await settled();
  check(Math.abs(back - left) <= 2, `(${width} px) Atrás regresa a donde estabas (${left} → ${back})`);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.click('main a[href="#cotizar"]');
  await settled();
  const target = await page.locator("#cotizar").evaluate((e) => Math.round(e.getBoundingClientRect().top));
  check(target >= 72 && target <= 110, `(${width} px) #cotizar baja a su sección, debajo del header (${target} px)`);
  await page.goto(`${LOCAL}/`);
  await go("/empresas/#cotizar");
  await settled();
  const direct = await page.locator("#cotizar").evaluate((e) => Math.round(e.getBoundingClientRect().top));
  check(direct >= 72 && direct <= 110, `(${width} px) llegar con /empresas/#cotizar abre en la sección (${direct} px)`);
}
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

// Contacto (ContactModal) y formularios
const modal = page.locator('dialog[aria-modal="true"][open]');
const overflow = () => page.evaluate(() => getComputedStyle(document.documentElement).overflowY);
/** Paso de confirmación y envío: éxito con palomita, o aviso de contacto directo si el servidor no envía. */
const confirmStep = async (label, scope) => {
  await scope.getByText("Confirma tus datos").waitFor();
  check((await focused()) === "Confirma tus datos", `${label}: el foco pasa a la confirmación`);
  await scope.locator('button:text-is("Confirmar y enviar")').click();
  if (SENDS) {
    await scope.getByText("¡Gracias!").waitFor();
    check((await focused()).startsWith("¡Gracias!") && (await scope.locator("svg circle").count()) === 1, `${label}: éxito con palomita, sin salir de la página`);
  } else {
    await scope.locator("[role=alert]").filter({ hasText: "No pudimos enviar" }).waitFor();
    check((await scope.locator('[role=alert] a[href^="tel:"]').count()) === 1, `${label}: sin configuración no finge éxito y da contacto directo`);
  }
};

await go("/producto/uno/");
await page.mouse.wheel(0, 300);
await page.waitForTimeout(400);
const before = await page.evaluate(() => window.scrollY);
const interested = page.locator('main a:has-text("¡Me interesa!")');
check((await interested.getAttribute("href")) === "/?contacto&producto=uno", "sin JavaScript, ¡Me interesa! lleva a /?contacto&producto=uno");
await interested.click();
await modal.getByText("Producto de interés").waitFor();
check(page.url().endsWith("/producto/uno/"), "¡Me interesa! abre el contacto sin navegar");
check((await page.inputValue("#contacto-mensaje")) === "Me interesa el producto Uno.", "contacto: mensaje prellenado con el producto");
check((await overflow()) === "hidden" && (await page.evaluate(() => window.scrollY)) === before, "contacto: el fondo no se mueve");
for (const text of ["+52 81 8140 1400", "info@qualcomm.com.mx", "Prolongación Ruiz Cortines 2941"]) check((await modal.innerText()).includes(text), `contacto: muestra ${text}`);
inside = true;
for (let i = 0; i < 16; i++) { await page.keyboard.press("Tab"); inside &&= await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest("dialog")); }
check(inside, "contacto: el foco no sale al fondo");
await modal.locator('button[type="submit"]').click();
check((await modal.locator("[role=alert]").count()) === 3 && (await page.evaluate(() => document.activeElement.id)) === "contacto-nombre", "contacto: errores accesibles (nombre, correo y teléfono) y foco en el primero");
await page.fill("#contacto-nombre", "Prueba Local");
await page.fill("#contacto-correo", "mal");
await page.fill("#contacto-telefono", "81 0000 0000");
await modal.locator('button[type="submit"]').click();
check((await page.locator("#contacto-correo-error").innerText()).includes("Revisa el correo"), "contacto: correo inválido");
await page.fill("#contacto-correo", "prueba@example.com");
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
check((await modal.count()) === 0 && (await focused()) === "¡Me interesa!" && (await overflow()) === "visible", "contacto: Esc cierra y devuelve foco y scroll");
await page.locator('header a:text-is("Cotizar"):visible').click();
await modal.waitFor();
check((await page.inputValue("#contacto-nombre")) === "Prueba Local" && (await modal.getByText("Producto de interés").count()) === 1, "contacto: Cotizar del menú en una ficha conserva lo escrito y el producto");
await modal.locator('button[type="submit"]').click();
await modal.locator('button:text-is("Editar")').click();
await page.waitForTimeout(100);
check((await page.evaluate(() => document.activeElement.id)) === "contacto-nombre" && (await page.inputValue("#contacto-correo")) === "prueba@example.com", "contacto: Editar regresa con los datos");
await modal.locator('button[type="submit"]').click();
await confirmStep("contacto", modal);

await go("/contacto/?producto=uno");
await modal.getByText("Producto de interés").waitFor();
check(new URL(page.url()).pathname === "/", "/contacto/?producto=uno redirige y abre la ventana con el producto");
const entries = await page.evaluate(() => history.length);
await modal.locator('button[aria-label="Cerrar"]').click();
await page.waitForTimeout(200);
check(page.url() === `${LOCAL}/` && (await page.evaluate(() => history.length)) === entries && (await modal.count()) === 0, "contacto: al cerrar limpia la URL sin recargar ni sumar historial");
await go("/empresas/?contacto");
check((await modal.count()) === 1, "?contacto abre la ventana en cualquier página");
await page.goto(LOCAL + "/no-existe/?contacto");
await modal.waitFor();
check(true, "?contacto también en el 404");
await page.setViewportSize({ width: 375, height: 700 });
await go("/sofas/");
await page.click('button[aria-label="Abrir menú"]');
await page.click('dialog[aria-label="Menú"] a:text-is("Cotizar")');
await modal.waitFor();
await page.waitForTimeout(400);
const box = await modal.boundingBox();
check(box.width === 375 && box.height === 700 && !(await page.locator('dialog[aria-label="Menú"]').isVisible()), `móvil: contacto a pantalla completa (${box.width}×${box.height}) y el menú se cierra`);
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
check((await focused()) === "Abrir menú" && (await overflow()) === "visible", "móvil: al cerrar, el foco vuelve al botón del menú");
await page.setViewportSize({ width: 1440, height: 900 });

await go("/empresas/");
const main = page.locator("main section").filter({ has: page.locator("form") });
for (const [k, v] of Object.entries({ nombre: "Prueba Local", empresa: "Empresa de Prueba", correo: "prueba@example.com", telefono: "81 0000 0000", ciudad: "Monterrey" })) await page.fill(`#empresarial-${k}`, v);
await page.selectOption("#empresarial-tipo", "Comedor");
await page.selectOption("#empresarial-puestos", "26 a 50");
await main.locator('button[type="submit"]').click();
check((await page.locator("#empresarial-aviso-error").count()) === 1, "empresarial: exige aceptar el aviso");
await page.check("#empresarial-aviso");
await main.locator('button[type="submit"]').click();
await confirmStep("empresarial", page.locator("#cotizar"));
if (!SENDS) {
  await main.locator('button:text-is("Editar")').click();
  check((await page.inputValue("#empresarial-empresa")) === "Empresa de Prueba" && (await page.inputValue("#empresarial-tipo")) === "Comedor", "tras fallar, conserva lo escrito");
}
await go("/descargar-catalogo/");
await page.fill("#catalogo-nombre", "Prueba Local");
await page.fill("#catalogo-correo", "prueba@example.com");
await main.locator('button[type="submit"]').click();
await confirmStep("catálogo", page.locator("main"));

// WhatsApp (solo si site.json tiene número). wa.me se intercepta: nunca sale de la prueba.
const { whatsapp } = JSON.parse(await readFile("src/content/site.json", "utf8"));
const float = page.locator('a[aria-label="Escríbenos por WhatsApp"]');
if (!whatsapp.number) {
  await go("/");
  check((await page.locator('a[href*="wa.me"]').count()) === 0, "WhatsApp: sin número en site.json no aparece ningún botón");
} else {
  let opened = null;
  await page.route("https://wa.me/**", (r) => { opened = r.request().url(); return r.fulfill({ contentType: "text/html", body: "WhatsApp simulado" }); });
  await go("/producto/uno/");
  await float.click();
  await modal.waitFor();
  check(opened === null, "WhatsApp: el botón abre el mini formulario, no wa.me");
  await modal.getByText("Producto de interés").waitFor();
  await modal.locator('button[type="submit"]').click();
  check((await modal.locator("[role=alert]").count()) === 3, "WhatsApp: pide nombre, teléfono y aviso");
  await page.fill("#whatsapp-nombre", "Prueba Local");
  await page.fill("#whatsapp-telefono", "81 0000 000");
  await page.check("#whatsapp-aviso");
  await modal.locator('button[type="submit"]').click();
  check((await page.locator("#whatsapp-telefono-error").innerText()).includes("10 dígitos"), "WhatsApp: rechaza 9 dígitos");
  await page.fill("#whatsapp-telefono", "81-0000 0000");
  await modal.locator('button[type="submit"]').click();
  await modal.locator('button:text-is("Confirmar y enviar")').click();
  await modal.getByText("Se abrirá WhatsApp").waitFor();
  check((await modal.locator("a:text-is('haz clic aquí')").getAttribute("href")).startsWith(`https://wa.me/${whatsapp.number}?text=`), "WhatsApp: éxito con enlace directo");
  await page.waitForURL("https://wa.me/**", { timeout: 4000 });
  check(new URL(opened).searchParams.get("text") === "Hola, soy Prueba Local. Me interesa cotizar el producto Uno.", "WhatsApp: se abre solo, con nombre y producto en el mensaje");
  await go("/");
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  const [b, f] = [await float.boundingBox(), await page.locator("footer").boundingBox()];
  check(b.y + b.height <= f.y, "WhatsApp: el botón se detiene encima del footer");
}

await browser.close();
console.log(failures ? `\n${failures} fallas` : "\nTodo OK");
process.exitCode = failures ? 1 : 0;
