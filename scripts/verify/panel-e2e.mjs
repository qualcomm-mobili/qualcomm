// Recorrido completo del panel con Playwright contra un build local (pnpm build && pnpm start).
//
//   LOCAL_ORIGIN=http://localhost:3000 pnpm verify:panel
//
// Crea dos usuarios temporales con la API de Auth (uno admin y uno sin permiso), un producto de prueba y fotos
// generadas con sharp; al final borra TODO (producto, archivos del bucket y usuarios), también si algo falla.
// Usa SUPABASE_SERVICE_ROLE_KEY solo aquí y en el seed (scripts de Node, nunca en el bundle) para crear/borrar
// los usuarios de prueba y para comprobar la base y el bucket desde fuera del panel.
// Capturas en docs/panel/.
import { randomBytes } from "node:crypto";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";

const ORIGIN = process.env.LOCAL_ORIGIN || "http://localhost:3000";
const PANEL = "/estudio-qc-7k4m";
const { NEXT_PUBLIC_SUPABASE_URL: SB_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON, SUPABASE_SERVICE_ROLE_KEY: SERVICE } = process.env;
if (!SB_URL || !ANON || !SERVICE) throw new Error("Faltan variables de Supabase (usa --env-file=.env.local).");
const svc = createClient(SB_URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
const SHOTS = "docs/panel";
const NAME = "Producto de prueba panel";
const SLUG = "producto-de-prueba-panel";
const ARCHIVE = "/categoria-producto/silleria/sillas-ejecutivas/";
const BUCKET = `${SB_URL}/storage/v1/object/public/productos/`;
const SUB = "Subcategoría de prueba";
const SUB_SLUG = "subcategoria-de-prueba";
const SUB_URL = `/categoria-producto/silleria/${SUB_SLUG}/`;

let failures = 0;
const log = (...a) => console.log("·", ...a);
function check(cond, msg) {
  if (!cond) {
    failures++;
    throw new Error("FALLA: " + msg);
  }
  log("OK", msg);
}
const get = async (p) => {
  const res = await fetch(ORIGIN + p, { redirect: "manual" });
  return { status: res.status, body: await res.text() };
};
const enc = (src) => encodeURIComponent(src);

// ---------- Preparación ----------
const users = {
  admin: { email: `panel-prueba-admin-${Date.now()}@example.com`, password: randomBytes(18).toString("base64url") },
  noadmin: { email: `panel-prueba-sinpermiso-${Date.now()}@example.com`, password: randomBytes(18).toString("base64url") },
};
const created = [];
let productId = null;
const tmp = await mkdtemp(path.join(tmpdir(), "qc-fotos-"));

async function makePhoto(name, color, width, height, format = "jpeg") {
  const file = path.join(tmp, name);
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="${color}"/><text x="50%" y="50%" font-size="${Math.round(height / 6)}" text-anchor="middle" fill="white" font-family="Arial">${name}</text></svg>`;
  await sharp(Buffer.from(svg)).toFormat(format).toFile(file);
  return file;
}

async function cleanup() {
  const { data: prods } = await svc.from("products").select("id").like("slug", `${SLUG}%`);
  for (const p of prods ?? []) {
    const { data: files } = await svc.storage.from("productos").list(String(p.id), { limit: 1000 });
    if (files?.length) await svc.storage.from("productos").remove(files.map((f) => `${p.id}/${f.name}`));
    await svc.from("products").delete().eq("id", p.id);
  }
  const { data: cats } = await svc.from("categories").select("id").like("slug", `${SUB_SLUG}%`);
  for (const c of cats ?? []) {
    await svc.from("product_categories").delete().eq("category_id", c.id);
    const { data: files } = await svc.storage.from("categorias").list(String(c.id), { limit: 1000 });
    if (files?.length) await svc.storage.from("categorias").remove(files.map((f) => `${c.id}/${f.name}`));
    await svc.from("categories").delete().eq("id", c.id);
  }
  for (const id of created) await svc.auth.admin.deleteUser(id);
  await rm(tmp, { recursive: true, force: true });
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [key, u] of Object.entries(users)) {
    const { data, error } = await svc.auth.admin.createUser({ email: u.email, password: u.password, email_confirm: true });
    if (error) throw error;
    created.push(data.user.id);
    if (key === "admin") {
      const { error: e } = await svc.from("admins").insert({ user_id: data.user.id });
      if (e) throw e;
    }
  }
  await mkdir(SHOTS, { recursive: true });
  const files = {
    catalogo: await makePhoto("catalogo.png", "#cccccc", 1200, 1200, "png"),
    ambiente: await makePhoto("ambiente.jpg", "#4a5a4a", 2400, 1600),
    g1: await makePhoto("g1.jpg", "#8a3b3b", 3000, 2000),
    g2: await makePhoto("g2.jpg", "#3b5b8a", 1600, 1600),
    g3: await makePhoto("g3.jpg", "#7a6a2a", 1600, 1200),
    extra: await makePhoto("extra.jpg", "#222222", 800, 800),
    mosaico: await makePhoto("mosaico.jpg", "#5a4a7a", 1400, 1000),
  };

  const desktop = await browser.newContext({ viewport: { width: 1360, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await desktop.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  const m = await mobile.newPage();
  /** En capturas de página completa, recorre la página antes para que carguen las fotos diferidas (lazy). */
  const shot = async (pg, name, full = false) => {
    if (full) {
      await pg.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 60));
        }
        window.scrollTo(0, 0);
      });
      await pg.waitForLoadState("networkidle");
    }
    await pg.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full });
  };
  const toast = async (pg, text) => pg.locator('[role="status"] > div, [role="alert"] > div').filter({ hasText: text }).last().waitFor({ timeout: 25000 });
  const closeToasts = async (pg) => {
    for (const b of await pg.locator('button[aria-label="Cerrar aviso"]').all()) await b.click().catch(() => {});
  };
  async function login(pg, u, ok = true) {
    await pg.goto(ORIGIN + PANEL + "/login/");
    await pg.fill("#email", u.email);
    await pg.fill("#password", u.password);
    await pg.click('button[type="submit"]');
    if (ok) await pg.waitForURL(/\/productos\/$/, { timeout: 30000 });
  }
  const save = async () => {
    await closeToasts(page);
    await page.click('button:has-text("Guardar cambios")');
    await toast(page, "Cambios guardados");
    await page.getByText("Todo guardado").waitFor();
  };
  const dbImages = async () =>
    (await svc.from("product_images").select("id, src, kind, sort_order, alt, width, height, storage_path").eq("product_id", productId).order("kind").order("sort_order")).data;
  const bucketFiles = async () => ((await svc.storage.from("productos").list(String(productId))).data ?? []).map((f) => `${productId}/${f.name}`);
  const waitUploads = () => page.waitForFunction(() => !document.querySelector("progress"), null, { timeout: 60000 });
  const gallery = page.locator('section[aria-labelledby="photo-galeria"] [data-photo-key]');
  const slotInput = (kind) => page.locator(`section[aria-labelledby="photo-${kind}"] input[type="file"]`);
  const row = (pg) => pg.locator("ol > li").filter({ has: pg.locator(`a:text-is("${NAME}")`) });
  async function setRowStatus(label) {
    await row(page).locator('button[aria-haspopup="listbox"]').click();
    await row(page).locator('[role="option"] button', { hasText: label }).first().click();
    await toast(page, `ahora está en «${label}»`);
  }

  // ---------- 1. Acceso ----------
  for (const old of ["/admin/", "/admin/login/"]) check((await get(old)).status === 404, `${old} → 404`);
  await page.goto(ORIGIN + PANEL + "/productos/");
  check(page.url().includes("/login/"), "sin sesión, el panel manda al login");
  check((await page.title()) === "Iniciar sesión", "título «Iniciar sesión»");
  await shot(page, "login-desktop");
  await m.goto(ORIGIN + PANEL + "/login/");
  await shot(m, "login-movil");
  await page.fill("#email", users.admin.email);
  await page.fill("#password", "contraseña-incorrecta");
  await page.click('button[type="submit"]');
  await page.getByText("Correo o contraseña incorrectos.").waitFor();
  check(true, "contraseña incorrecta: mensaje claro");
  const p2 = await (await browser.newContext()).newPage();
  await login(p2, users.noadmin, false);
  await p2.getByText("Esta cuenta no tiene acceso al panel.").waitFor();
  check(true, "usuario sin permiso: rechazado");
  await login(page, users.admin);
  await login(m, users.admin);

  // ---------- 2. Lista ----------
  const { count: total } = await svc.from("products").select("id", { count: "exact", head: true });
  const listed = await page.locator("ol > li").count();
  check(total > 0 && listed === total, `lista: todos los productos de la base (${listed} de ${total})`);
  await shot(page, "lista-desktop");
  await shot(m, "lista-movil");
  await m.click('button[aria-label="Abrir menú"]');
  await m.locator("aside[data-open]").waitFor();
  await m.waitForTimeout(400);
  await shot(m, "menu-movil");
  await m.click('button[aria-label="Cerrar menú"]');
  const first = page.locator("ol > li").first();
  await first.locator('button[aria-haspopup="listbox"]').click();
  await first.locator('[role="option"]', { hasText: "Descontinuado" }).hover();
  await first.locator('[role="tooltip"]:visible').waitFor();
  await shot(page, "estado-tooltip-desktop");
  await page.keyboard.press("Escape");
  check(true, "tooltip de estado al pasar el mouse");

  // ---------- 2b. Keepalive (Vercel Cron), Actualizar sitio y Ayuda ----------
  const CRON = process.env.CRON_SECRET;
  check(!!CRON, "CRON_SECRET definido (en .env.local o en el entorno del servidor y de la prueba)");
  const ka = async (auth) => fetch(ORIGIN + "/api/keepalive/", { headers: auth ? { Authorization: auth } : {} });
  check((await ka()).status === 401, "keepalive sin secreto → 401");
  check((await ka("Bearer otro-secreto")).status === 401, "keepalive con secreto equivocado → 401");
  const kaOk = await ka(`Bearer ${CRON}`);
  const kaBody = await kaOk.text();
  check(kaOk.status === 200 && kaBody === '{"ok":true}', `keepalive con secreto → 200 ${kaBody}`);
  check(!kaBody.includes("estudio") && !(await (await ka()).text()).includes("estudio"), "keepalive no revela nada del panel");
  check(
    (await page.locator("aside nav a").allInnerTexts()).join("|") === "Productos|Categorías|Ayuda|Mi cuenta",
    "menú lateral: Productos, Categorías, Ayuda y Mi cuenta",
  );
  await page.click('aside button:has-text("Actualizar sitio")');
  await page.getByText("¿Actualizar el sitio?").waitFor();
  await shot(page, "actualizar-sitio-desktop");
  await page.click('dialog[open] button:has-text("Actualizar")');
  await toast(page, "Sitio actualizado");
  check(true, "«Actualizar sitio»: confirmación y aviso de éxito");
  await page.goto(ORIGIN + PANEL + "/ayuda/");
  check((await page.locator("main section h2").count()) === 9, "Ayuda: 9 temas");
  await shot(page, "ayuda-desktop");
  await m.goto(ORIGIN + PANEL + "/ayuda/");
  await shot(m, "ayuda-movil");

  // ---------- 3. Alta ----------
  await page.goto(ORIGIN + PANEL + "/productos/nuevo/");
  await page.getByText("Guarda el producto para poder agregar fotos.").first().waitFor();
  check(true, "producto nuevo: las fotos se agregan después de crearlo");
  await page.fill("#name", NAME);
  await page.selectOption("#main_category", { label: "Sillería" });
  await page.selectOption("#sub_category", { label: "Sillas ejecutivas" });
  await page.fill("#short_description", "Silla de **prueba** para el panel.\n- Respaldo de malla\n- Base de aluminio");
  await page.fill("#price", "12500");
  await page.click('button:has-text("Crear producto")');
  await page.waitForURL(/productos\/\d+\/\?aviso=creado/, { timeout: 30000 });
  productId = Number(page.url().match(/productos\/(\d+)/)[1]);
  check(true, `producto creado (id ${productId}) en Borrador`);
  await closeToasts(page);

  // ---------- 4. Subir fotos (catálogo, ambiente y 3 de galería a la vez) ----------
  await slotInput("catalogo").setInputFiles(files.catalogo);
  await slotInput("ambiente").setInputFiles(files.ambiente);
  await page.locator('section[aria-labelledby="photo-galeria"] input[type="file"]').setInputFiles([files.g1, files.g2, files.g3]);
  await waitUploads();
  check((await gallery.count()) === 3, "galería: 3 fotos subidas a la vez");
  check((await page.locator(".newTag, [class*=newTag]").count()) === 5, "5 fotos nuevas (sin guardar)");
  await shot(page, "producto-fotos-sin-guardar-desktop");
  await save();
  let imgs = await dbImages();
  check(imgs.length === 5 && imgs.every((i) => /\.(webp|jpg)$/.test(i.storage_path)), `guardadas 5 fotos en el bucket (${imgs.map((i) => i.storage_path.split(".").pop()).join(",")})`);
  check(imgs.filter((i) => i.kind === "catalogo").length === 1 && imgs.filter((i) => i.kind === "ambiente").length === 1, "1 de catálogo y 1 en ambiente");
  const dims = imgs.filter((i) => i.kind === "galeria").sort((a, b) => a.sort_order - b.sort_order).map((i) => `${i.width}×${i.height}`);
  check(dims.join(" ") === "2000×1333 1600×1600 1600×1200", `galería en el orden elegido y redimensionada a máx. 2000 px (${dims.join(", ")})`);
  check((await bucketFiles()).length === 5, "5 archivos en productos/{id}/");

  // ---------- 5. Mover entre tipos, reordenar, alt ----------
  const keys = async () => gallery.evaluateAll((els) => els.map((e) => e.getAttribute("data-photo-key")));
  const before = await keys();
  await gallery.nth(1).locator('select[aria-label="Tipo de foto"]').selectOption("catalogo");
  let after = await keys();
  check(after.length === 3 && after[2] !== before[1] && !after.includes(before[1]), "galería → catálogo: la de catálogo anterior pasa al final de la galería");
  await page.locator('section[aria-labelledby="photo-ambiente"] select[aria-label="Tipo de foto"]').selectOption("galeria");
  check((await gallery.count()) === 4, "ambiente → galería");
  await gallery.last().locator('select[aria-label="Tipo de foto"]').selectOption("ambiente");
  check((await gallery.count()) === 3, "galería → ambiente");
  const k1 = await keys();
  await gallery.first().locator('button[aria-label="Mover después"]').click();
  check((await keys())[1] === k1[0], "reordenar con botón «Mover después»");
  const k2 = await keys();
  await gallery.nth(2).dragTo(gallery.nth(0));
  check((await keys())[0] === k2[2], "reordenar arrastrando");
  await gallery.first().locator("input").fill("Vista frontal de la silla");
  const order = await keys();
  await save();
  imgs = await dbImages();
  const galleryDb = imgs.filter((i) => i.kind === "galeria").sort((a, b) => a.sort_order - b.sort_order);
  check(galleryDb[0].alt === "Vista frontal de la silla", "texto alternativo guardado");
  check(
    JSON.stringify((await keys()).length) === JSON.stringify(order.length) && galleryDb.length === 3,
    "orden de galería guardado (3 fotos)",
  );
  await page.reload();
  await page.locator('section[aria-labelledby="photo-galeria"] [data-photo-key] button[aria-label^="Ampliar"]').first().click();
  await page.locator("dialog[open] img").waitFor();
  await shot(page, "foto-ampliada-desktop");
  await page.keyboard.press("Escape");
  check(true, "vista ampliada al hacer clic");
  await page.evaluate(() => window.scrollTo(0, 0));
  await closeToasts(page);
  await shot(page, "producto-editar-desktop");
  await page.locator('section[aria-labelledby="photo-galeria"]').scrollIntoViewIfNeeded();
  await shot(page, "producto-galeria-desktop");
  await m.goto(ORIGIN + PANEL + `/productos/${productId}/`);
  await shot(m, "producto-editar-movil", true);

  // ---------- 6. Publicar y ver en el sitio ----------
  await page.click('[aria-label^="Estado del producto"]');
  await page.locator('[role="option"] button', { hasText: "Publicado" }).first().click();
  await save();
  imgs = await dbImages();
  const cat = imgs.find((i) => i.kind === "catalogo");
  const amb = imgs.find((i) => i.kind === "ambiente");
  const gal = imgs.filter((i) => i.kind === "galeria").sort((a, b) => a.sort_order - b.sort_order);
  check([cat, amb, ...gal].every((i) => i.src.startsWith(BUCKET)), "fotos servidas desde el bucket");
  const ficha = await get(`/producto/${SLUG}/`);
  check(ficha.status === 200, "ficha publicada: 200");
  const pos = gal.map((g) => ficha.body.indexOf(enc(g.src)));
  check(pos.every((p) => p > 0) && pos[0] < pos[1] && pos[1] < pos[2], "ficha: galería en su orden");
  check(ficha.body.includes(`<meta property="og:image" content="${amb.src}"/>`), "og:image = foto en ambiente");
  const ld = ficha.body.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? "";
  check([cat, amb, ...gal].every((i) => ld.includes(i.src)), "JSON-LD incluye las fotos del bucket");
  const tienda = await get("/tienda/");
  check(tienda.body.includes(enc(cat.src)) && !tienda.body.includes(enc(gal[0].src)), "tarjeta en /tienda/ usa la foto de catálogo");
  check((await get(ARCHIVE)).body.includes(enc(cat.src)), "tarjeta en su categoría usa la foto de catálogo");
  check((await get("/sitemap.xml")).body.includes(cat.src), "sitemap incluye las fotos del bucket");
  const pub = await desktop.newPage();
  await pub.goto(ORIGIN + `/producto/${SLUG}/`);
  await pub.waitForLoadState("networkidle");
  await shot(pub, "sitio-ficha-fotos-bucket");
  check(await pub.locator(`img[src*="${enc(gal[0].src).slice(0, 40)}"]`).first().isVisible(), "la foto del bucket se ve en la ficha (next/image)");

  // ---------- 7. Políticas del bucket con la llave pública ----------
  const anonUp = await fetch(`${SB_URL}/storage/v1/object/productos/${productId}/anon-prueba.webp`, {
    method: "POST",
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, "Content-Type": "image/webp" },
    body: new Uint8Array([1, 2, 3]),
  });
  check(anonUp.status >= 400, `anon no puede subir (${anonUp.status})`);
  const victim = gal[0].storage_path;
  await fetch(`${SB_URL}/storage/v1/object/productos/${victim}`, { method: "DELETE", headers: { apikey: ANON, Authorization: `Bearer ${ANON}` } });
  // (Se mira el bucket, no la URL pública: el CDN de Supabase la sigue sirviendo desde caché un tiempo.)
  check((await bucketFiles()).includes(victim), "anon no puede borrar (el archivo sigue en el bucket)");
  const anonList = await fetch(`${SB_URL}/storage/v1/object/list/productos`, {
    method: "POST",
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, "Content-Type": "application/json" },
    body: JSON.stringify({ prefix: `${productId}/` }),
  });
  check(((await anonList.json()) ?? []).length === 0, "anon no puede listar el bucket");

  // ---------- 8. Borrar fotos; no se puede quitar la última de un producto visible ----------
  const removePhoto = async (tile) => {
    await tile.locator('button[aria-label="Quitar foto"]').click();
    await page.click('dialog[open] button:has-text("Quitar")');
  };
  await removePhoto(gallery.first());
  await save();
  check(!(await bucketFiles()).includes(gal[0].storage_path), "foto del bucket quitada: su archivo se borró del bucket");
  await removePhoto(page.locator('section[aria-labelledby="photo-catalogo"] [data-photo-key]'));
  await removePhoto(page.locator('section[aria-labelledby="photo-ambiente"] [data-photo-key]'));
  await removePhoto(gallery.first());
  check((await gallery.count()) === 1, "queda una sola foto");
  await gallery.first().locator('button[aria-label="Quitar foto"]').click();
  await page.getByText("No se puede quitar esta foto").waitFor();
  check((await page.locator("dialog[open]").innerText()).includes("única foto"), "no deja quitar la última foto de un producto publicado (con el motivo)");
  await shot(page, "foto-ultima-bloqueada-desktop");
  await page.click('dialog[open] button:has-text("Entendido")');
  await save();
  check((await dbImages()).length === 1 && (await bucketFiles()).length === 1, "guardado: 1 foto en la base y 1 archivo en el bucket");

  // ---------- 9. Subida sin guardar + salir sin guardar → el archivo se borra ----------
  await page.locator('section[aria-labelledby="photo-galeria"] input[type="file"]').setInputFiles(files.extra);
  await waitUploads();
  check((await bucketFiles()).length === 2, "subida sin guardar: archivo en el bucket");
  await page.click('aside a:has-text("Categorías")');
  await page.getByText("¿Salir sin guardar?").waitFor();
  await page.click('dialog[open] button:has-text("Salir sin guardar")');
  await page.waitForURL(/categorias/);
  await page.waitForTimeout(1500);
  check((await bucketFiles()).length === 1, "al salir sin guardar, la subida huérfana se borró del bucket");

  // ---------- 10. Estados en el sitio (con foto de galería como respaldo de tarjeta) ----------
  await page.goto(ORIGIN + PANEL + "/productos/?q=prueba");
  await setRowStatus("Próximamente");
  let r = await get(`/producto/${SLUG}/`);
  check(r.status === 200 && r.body.includes(">Próximamente<") && !r.body.includes("¡Me interesa!"), "próximamente: etiqueta y sin «¡Me interesa!»");
  const onlyImg = (await dbImages())[0];
  check((await get("/tienda/")).body.includes(enc(onlyImg.src)), "sin foto de catálogo, la tarjeta usa la de galería");
  await setRowStatus("Descontinuado");
  check(!(await get("/tienda/")).body.includes(`/producto/${SLUG}/`), "descontinuado: fuera de /tienda/");
  await setRowStatus("Oculto");
  check((await get(`/producto/${SLUG}/`)).status === 404, "oculto: 404");

  // ---------- 10b. Subcategorías: crear con imagen, mosaico, sitemap, asignar producto, borrado bloqueado y borrar ----------
  await page.goto(ORIGIN + PANEL + "/categorias/");
  await shot(page, "categorias-desktop");
  await m.goto(ORIGIN + PANEL + "/categorias/");
  await shot(m, "categorias-movil");
  await page.click('a:has-text("Nueva subcategoría")');
  await page.fill("#name", SUB);
  check((await page.inputValue("#slug")) === SUB_SLUG, "subcategoría: slug generado del nombre");
  check((await page.locator("#parent option").allInnerTexts()).join("|") === "Elige una…|Sillería|Mobiliario Nacional", "solo se puede crear bajo Sillería o Mobiliario Nacional");
  await page.selectOption("#parent", { label: "Sillería" });
  await page.fill("#description", "Subcategoría creada por la prueba del panel.");
  await shot(page, "categoria-nueva-desktop");
  await page.click('button:has-text("Crear subcategoría")');
  await page.waitForURL(/categorias\/\d+\/\?aviso=creada/, { timeout: 30000 });
  const categoryId = Number(page.url().match(/categorias\/(\d+)/)[1]);
  check((await page.locator("#slug").getAttribute("readonly")) !== null, `subcategoría creada (id ${categoryId}); su slug queda bloqueado`);
  await closeToasts(page);
  await page.locator('section[aria-labelledby="sec-mosaico"] input[type="file"]').setInputFiles(files.mosaico);
  await waitUploads();
  await save();
  const { data: catRow } = await svc.from("categories").select("tile_image, tile_order, href, sort_order").eq("id", categoryId).single();
  check(catRow.tile_image?.startsWith(`${SB_URL}/storage/v1/object/public/categorias/${categoryId}/`) && catRow.tile_order === 9, `imagen del mosaico en el bucket categorias/${categoryId}/ y al final del mosaico (orden ${catRow.tile_order})`);
  check(catRow.href === SUB_URL, "su página: /categoria-producto/silleria/{slug}/");
  await shot(page, "categoria-editar-desktop");
  await m.goto(ORIGIN + PANEL + `/categorias/${categoryId}/`);
  await shot(m, "categoria-editar-movil", true);
  const silleria = (await get("/silleria/")).body;
  check(silleria.includes(`href="${SUB_URL}"`) && silleria.indexOf(`href="${SUB_URL}"`) > silleria.indexOf('href="/categoria-producto/silleria/bancas/"'), "aparece en el mosaico de Sillería, al final");
  check(silleria.includes(enc(catRow.tile_image)), "el mosaico usa su imagen");
  const subPage = await get(SUB_URL);
  check(subPage.status === 200 && subPage.body.includes(`<title>${SUB} – Qualcomm Mobili Italiani</title>`), "su página existe (200) con título SEO calculado");
  check((await get("/sitemap.xml")).body.includes(SUB_URL), "entra al sitemap");
  check(!(await get("/")).body.includes(SUB_URL), "el menú no cambia (sin subcategorías)");
  const anonCat = await fetch(`${SB_URL}/storage/v1/object/categorias/${categoryId}/anon.webp`, {
    method: "POST",
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, "Content-Type": "image/webp" },
    body: new Uint8Array([1, 2, 3]),
  });
  check(anonCat.status >= 400, `anon no puede subir al bucket categorias (${anonCat.status})`);

  // Asignarle el producto de prueba → no se puede borrar
  await page.goto(ORIGIN + PANEL + `/productos/${productId}/`);
  await page.selectOption("#sub_category", { label: SUB });
  await save();
  check((await get(SUB_URL)).status === 200, "producto asignado a la subcategoría");
  await page.goto(ORIGIN + PANEL + "/categorias/");
  const catRow2 = page.locator("ol > li").filter({ has: page.locator(`a:text-is("${SUB}")`) });
  await catRow2.locator('button[aria-label^="Borrar"]').click();
  await page.getByText("Todavía tiene productos").waitFor();
  check((await page.locator("dialog[open]").innerText()).includes("1 producto"), "con productos no se puede borrar (explica cuántos)");
  await shot(page, "categoria-borrar-bloqueado-desktop");
  await page.click('dialog[open] button:has-text("Entendido")');
  check((await svc.from("categories").select("id").eq("id", categoryId)).data.length === 1, "la subcategoría sigue");

  // Quitarle el producto y borrarla
  await page.goto(ORIGIN + PANEL + `/productos/${productId}/`);
  await page.selectOption("#sub_category", { label: "Sillas ejecutivas" });
  await save();
  await page.goto(ORIGIN + PANEL + "/categorias/");
  await catRow2.locator('button[aria-label^="Borrar"]').click();
  await page.getByText(`¿Seguro que quieres borrar «${SUB}»?`).waitFor();
  await page.click('dialog[open] button:has-text("Sí, continuar")');
  await page.fill("dialog[open] input", "Borrar");
  await page.click('dialog[open] button:has-text("Borrar definitivamente")');
  await toast(page, "se borró");
  check((await get(SUB_URL)).status === 404, "subcategoría borrada: su página da 404");
  check(!(await get("/sitemap.xml")).body.includes(SUB_URL), "sale del sitemap");
  check(!(await get("/silleria/")).body.includes(SUB_URL), "sale del mosaico");
  check(((await svc.storage.from("categorias").list(String(categoryId))).data ?? []).length === 0, "su imagen se borró del bucket");

  // ---------- 11. Borrar el producto (doble confirmación) ----------
  await page.goto(ORIGIN + PANEL + "/productos/?q=prueba");
  await row(page).locator('button[data-tip="Borrar"]').click();
  await page.click('dialog[open] button:has-text("Sí, continuar")');
  await page.fill("dialog[open] input", "Borrar");
  await shot(page, "borrar-paso2-desktop");
  await page.click('dialog[open] button:has-text("Borrar definitivamente")');
  await toast(page, "se borró");
  check((await bucketFiles()).length === 0, "producto borrado: su carpeta del bucket quedó vacía");
  check((await svc.from("products").select("id").eq("id", productId)).data.length === 0, "producto borrado de la base");

  // ---------- 12. Mi cuenta: cambiar contraseña (usuario temporal) ----------
  await page.goto(ORIGIN + PANEL + "/cuenta/");
  const newPassword = randomBytes(12).toString("base64url");
  const submitPassword = async (current, next, repeat) => {
    await page.fill("#current", current);
    await page.fill("#new", next);
    await page.fill("#repeat", repeat);
    await page.click('button:has-text("Cambiar contraseña")');
  };
  await submitPassword("incorrecta-123", newPassword, newPassword);
  await page.getByText("La contraseña actual no es correcta.").waitFor();
  check(true, "contraseña actual incorrecta: rechazada");
  await submitPassword(users.admin.password, "corta", "corta");
  await page.getByText("al menos 10 caracteres").first().waitFor();
  check(true, "contraseña nueva corta (<10): rechazada");
  await submitPassword(users.admin.password, newPassword, newPassword + "x");
  await page.getByText("No coincide con la nueva contraseña.").waitFor();
  check(true, "la repetición no coincide: rechazada");
  await submitPassword(users.admin.password, newPassword, newPassword);
  await toast(page, "Contraseña actualizada");
  await shot(page, "cuenta-desktop");
  await page.click('aside button:has-text("Cerrar sesión")');
  await page.waitForURL(/aviso=salida/);
  check(true, "cerrar sesión");
  await page.fill("#email", users.admin.email);
  await page.fill("#password", users.admin.password);
  await page.click('button[type="submit"]');
  await page.getByText("Correo o contraseña incorrectos.").waitFor();
  check(true, "la contraseña anterior ya no sirve");
  await login(page, { email: users.admin.email, password: newPassword });
  check(true, "entra con la contraseña nueva");
} catch (e) {
  failures++;
  console.error(e);
} finally {
  await browser.close();
  await cleanup();
  console.log(failures ? `\n${failures} fallas` : "\nTodo OK");
  process.exitCode = failures ? 1 : 0;
}
