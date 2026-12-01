# Fase 1 — Notas, hallazgos y dudas

Detalle completo: [urls.md](urls.md), [medios.md](medios.md), datos crudos en `data/inventory.json`.
Fuente descargada (re-generable, ignorada por git): `.cache/source/` (sitemaps, APIs, 232 HTML).

## Cifras

| Qué | Esperado | Real |
|---|---|---|
| Páginas en sitemap | ~17 | 25 (17 dentro de alcance + 8 fuera) |
| Productos | ~180 | **207** (API) / 208 entradas en sitemap (la 208 es `/tienda/`) |
| Categorías WooCommerce | — | 24 (8 padre, 16 hijas) |
| Medios originales en alcance | — | 1,081 archivos, **53 MB** (descargados a `public/wp-content/...`) |
| Variantes WP redimensionadas | — | 4,824, 90 MB (NO descargadas: next/image genera tamaños) |
| PDFs | 1-2 | **1**: `/descargas/Muestrario-de-telas-2026.pdf` (1.1 MB). No existe un "catálogo" PDF aparte. |

## Hallazgos que cambian el alcance

1. **15 archivos de subcategoría reales que no estaban en la lista** (HTTP 200, plantilla WooCommerce, enlazados desde `/silleria/`, `/mobiliario-nacional/` y desde cada ficha):
   `/categoria-producto/silleria/{sillas-directivas, sillas-ejecutivas, sillas-operativas, sillas-secretariales, sillas-industriales, sillas-visita, sillas-escolar, taburetes, bancas}/`
   y `/categoria-producto/mobiliario-nacional/{linea-temx, linea-air-duo, linea-basic, linea-quadri, linea-versatil, linea-dinamo}/` (9 de sillería + 6 de nacional).
   Además `/categoria-producto/sin-categorizar/` (1 producto: `margot-negro`, sin categoría asignada).
2. **Redirecciones existentes** que conviene replicar en `next.config.ts`:
   `/categoria-producto/{silleria, sofas, soft-seating, recepciones, mobiliario-nacional, mobiliario-italiano}/` → `/{slug}/`,
   `/categoria-producto/mobiliario-italiano/{larus, lithos}/` → `/mobiliario-italiano/`, y `/home/` → `/` (el logo enlaza a `/home/` en las 232 páginas).
3. `/tienda/` muestra los 207 productos en una sola página (no hay `/tienda/page/N/`). Tiene `<select>` de ordenamiento.
4. `/catalogo/` es una página Elementor (no PDF) con el mismo description SEO que la Home.

## Diseño / fuentes

- **Tipografía de titulares: `acumin-pro` vía Adobe Fonts (Typekit, kit `xyu6pxi`)** — no es Google Fonts y su licencia no permite copiar los archivos al repo. Cuerpo: Open Sans (Google Fonts, se puede auto-hospedar con `next/font`).
- Breakpoints Elementor: los por defecto (móvil ≤767, tablet ≤1024). No hay breakpoints personalizados.
- Colores globales Elementor (kit `post-6.css`): `#444245`, `#504C51`, `#F7F7F7`, `#EA8835` (naranja), `#F7A662`, `#F8F3E9`, `#FEFCFA`, `#E8DDD1`, `#969696`, `#FF5252`, `#E0E0E0` (+ los 4 por defecto de Elementor sin uso aparente: `#6EC1E4`, `#54595F`, `#7A7A7A`, `#61CE70`).
- Menú móvil = popup Elementor #210 (overlay deslizando desde la derecha). Hay un segundo popup #1911 "Showroom" con formulario, sin disparadores configurados (triggers vacíos): **no queda claro qué lo abre**.

## Cosas que se ven rotas o raras en el original (no se inventan, se replican tal cual salvo indicación)

- Formulario CTA global ("Forma de contacto CTA", aparece en todas las páginas): el select "¿Cómo podemos ayudarte?" tiene opciones **"Opción 1 / Opción 2 / Opción 3"** (placeholder).
- Además del form Elementor hay un form de **HubSpot** (portal 20567623) embebido 2 veces por página.
- 225 `<image:loc>` de los sitemaps apuntan a `/nuevo/wp-content/...` → 404 (la imagen real existe sin `/nuevo/`). Solo afecta al sitemap.
- `/finalizar-compra/` tiene title "Carrito" (fuera de alcance).
- 33 productos sin descripción corta; solo 1 (`banca-airport`) tiene descripción larga. Varios productos sin meta description propia.
- `/design-system/` está publicada e indexable con Lorem ipsum (fuera de alcance).

## Terceros (solo visual por ahora)

- Analítica: GA4 `G-Z067LREBHM`, GTM `GTM-TDQT7FN4`, HubSpot tracking `20567623`, WooCommerce sourcebuster.
- **Widget flotante de WhatsApp de tochat.be** (visible en todas las páginas) → habría que replicarlo como botón estático.
- Mapa de Google embebido en `/showroom/` (iframe `maps.google.com?q=Mobiset`).
- Redes: Facebook, Instagram, Twitter (X).

## Fuera de alcance (solo listadas)

`/nueva/`, `/nueva/home/`, `/nueva/detalle-categoria/`, `/nueva/detalle-producto/`, `/__portada/`, `/design-system/`, `/carrito/`, `/finalizar-compra/`, `/mi-cuenta/` (+ `/mi-cuenta/lost-password/`).

## Panel de productos (Supabase) — pendientes y diferencias conocidas

- **404 de fichas/archivos inexistentes (desde Fase B):** con `dynamicParams = true` + `notFound()`, Next 16.4 responde
  404 real (con `noindex`) pero el HTML del servidor es un shell vacío (`<html id="__next_error__">`) y la página 404 la
  pinta el navegador; además ahora sale dentro del header/footer del sitio. Antes se servía el `/_not-found` estático
  (sin header). Las rutas que no existen en absoluto (p. ej. `/carrito/`) siguen igual que antes.
- **Pausa del plan Free de Supabase (hecho en Fase E):** Vercel Cron diario (`vercel.json`, 12:00 UTC) →
  `/api/keepalive/`, que cuenta categorías con la llave pública. Exige `Authorization: Bearer $CRON_SECRET` (Vercel lo
  manda solo si la variable `CRON_SECRET` existe en el proyecto); sin ella responde 401.
- **Revalidación (hecha en Fase C):** cada guardado del panel llama `revalidatePath("/", "layout")`. Ojo: un cambio
  hecho directo en la base (SQL, dashboard o `db:seed`) NO revalida; el sitio sigue mostrando lo anterior hasta el
  siguiente guardado en el panel o un redeploy.
- **Supabase Auth:** "Leaked password protection". Al cierre de la Fase C (2026-11-30) el advisor de seguridad todavía
  lo marca como desactivado aunque se activó en el dashboard; revisar (en algunos planes es función de pago).
- **Ruta del panel:** `/estudio-qc-7k4m/` (login en `/estudio-qc-7k4m/login/`); se define en `src/lib/admin/paths.ts`, en la
  carpeta `src/app/(admin)/estudio-qc-7k4m/` y en el matcher literal de `src/proxy.ts`. `/admin/` da 404 normal. No está
  en robots.txt ni en el sitemap (robots.txt es público y la anunciaría); fuera de Google con `noindex` y `X-Robots-Tag`.
  Las 6 categorías principales pasaron de `[category]` a carpetas estáticas (`/silleria/`, `/sofas/`…) porque con un
  segmento dinámico en la raíz Next mete en el HTML la lista de carpetas hermanas, panel incluido. **Fuga conocida:**
  Next (Turbopack) publica `/_next/static/<build>/_clientMiddlewareManifest.js` con el matcher del proxy, que contiene la
  ruta; no hay opción para quitarlo. **Decisión (2026-11-30): se acepta.** No cambiar el matcher a uno genérico: haría
  pasar cada visita pública por el proxy (función en Vercel antes de la caché).
- **404 de rutas que no existen (desde Fase C):** al mover `globals.css` y el widget de WhatsApp a los layouts de
  `(site)` y `(canvas)`, el 404 genérico de Next (p. ej. `/carrito/`, `/mi-cuenta/`, `/nueva/…`: rutas fuera de alcance)
  ya no carga `globals.css` ni muestra el widget. El estado sigue siendo 404. Se resuelve con la página 404 propia del
  rediseño.
- **Páginas canvas (`/gracias-por-contactarnos/`, `/tokens/`):** desde Fase C cargan además ~40 reglas CSS de
  Header/Footer/MobileMenu que no usan (Turbopack agrupa ese CSS con `globals.css`). Clases con hash propio: sin efecto
  visual; ~3 KB.
- **Estados de producto (migración 0005):** `status` = borrador | publicado | oculto | proximamente | descontinuado
  (reemplaza el booleano `published`). Regla en la base: borrador ⇔ `published_at` null; `published_at` se fija la
  primera vez que pasa a un estado visible y desde ahí no vuelve a borrador y el slug queda bloqueado. Visibles para
  anon (RLS): publicado, proximamente, descontinuado. Descontinuado: ficha visible y en el sitemap, pero fuera de
  /tienda/, categorías y relacionados. Las etiquetas públicas ("Próximamente", "Descontinuado") son provisionales,
  con los estilos viejos; el diseño final va en el rediseño.
- **Columna `products.published`:** quitada en la migración 0006 (Fase D), cuando producción ya usaba `status`.
- **Precio (`products.price`, MXN):** solo panel. anon tiene SELECT por columna, sin `price` (probado: `select=price`,
  `select=*` y filtrar por precio dan "permission denied"). Ojo: **cualquier columna nueva de `products` que necesite
  el sitio hay que darle SELECT a anon explícitamente**. `authenticated` sí lo lee (solo existen cuentas de admin).
- **Migración 0005 y fechas:** al aplicarla, el relleno de `status` movió `updated_at` de los 207 productos (trigger).
  Se restauraron desde `products.json` y el archivo de la migración ya desactiva el trigger durante el relleno.
- **Orden:** sin flechas en el panel; se conserva el orden actual y un producto nuevo entra al inicio
  (`sort_order` = mínimo − 1).
- **Panel — estados visibles exigen al menos una foto** (de cualquier tipo): sin fotos la ficha fallaría. Lo valida el
  panel, la server action y la función `save_product` en la base; no se puede quitar la última foto de un producto visible.
- **Fotos (Fase D, migración 0006):** `product_images.kind` = catalogo (máx. 1) | ambiente (máx. 1) | galeria. Uso:
  tarjetas = catálogo → 1.ª de galería → ambiente; miniatura del panel y og:image por defecto = ambiente → catálogo →
  1.ª de galería; ficha = galería (si está vacía, catálogo y ambiente). Los datos para el hover de tarjetas
  (catálogo → ambiente) ya están (`catalogImage`/`ambientImage`); el efecto va en el rediseño.
- **Guardado atómico:** `public.save_product(payload)` (security invoker, RLS aplica) guarda datos + categorías + fotos
  en una transacción. Los archivos del bucket de fotos quitadas se borran DESPUÉS de confirmar; si ese borrado falla
  queda un archivo huérfano inofensivo.
- **Fotos nuevas solo en productos ya creados:** se suben a `productos/{product_id}/{uuid}.webp` y la ruta necesita el id,
  así que en "Nuevo producto" primero se guarda (nace en Borrador) y luego se agregan fotos.
- **Subidas huérfanas:** se borran al quitar/reemplazar una foto sin guardar, al confirmar "Salir sin guardar" y al
  cerrar la pestaña (`pagehide` + sendBeacon a `/estudio-qc-7k4m/fotos/descartar/`, que nunca borra fotos guardadas).
  Si el navegador se cierra de golpe puede quedar alguna; no afecta al sitio.
- **CDN de Storage:** las fotos se suben con `Cache-Control: max-age=31536000` (rutas únicas por uuid). Una foto
  borrada puede seguir respondiendo un tiempo en su URL pública desde la caché del CDN, aunque ya no esté en el bucket.
- **Pruebas del panel:** `pnpm verify:panel` (contra `pnpm build && pnpm start`; `LOCAL_ORIGIN` para el puerto). Crea y
  borra usuarios temporales con la API de Auth (service role, solo en scripts de Node), un producto de prueba y sus
  archivos; limpia todo aunque falle.
- **Panel — guardados en varios pasos:** guardar un producto con cambio de categorías hace varias escrituras (producto,
  borrar e insertar relaciones). Si una falla a la mitad se muestra el error y el resto queda como estaba antes de ese
  paso; no es una transacción. Para v1 es aceptable; si molesta, pasarlo a una función SQL.
- **Categorías (#48, migración 0007):** subcategorías nuevas solo bajo Sillería y Mobiliario Nacional (las principales
  con mosaico); las principales no se crean ni se borran. Slug fijo tras crearla. Su página
  `/categoria-producto/{principal}/{slug}/` sale de la plantilla de archivo y entra al sitemap. Borrar solo sin productos
  (`sin-categorizar` nunca). Imagen del mosaico en el bucket `categorias` ({id}/{uuid}), solo admins.
- **Mosaicos desde la base:** `categories.tile_image` / `tile_order` (antes a mano en `pages/silleria.json` y
  `pages/mobiliario-nacional.json`; respaldo en `categories.json` → `tile`). Sin imagen, una subcategoría no sale en el
  mosaico. **El menú no tiene subcategorías** (header, menú móvil y footer solo listan las 6 principales desde
  `site.json`): se dejó igual por decisión.
- **Diferencia invisible en el mosaico de Mobiliario Nacional:** "Línea Quadri" ahora usa el nombre de la categoría,
  con la "í" precompuesta (NFC); el JSON del mosaico la tenía como "i" + acento combinado (NFD). Se ve idéntico; solo
  cambian los bytes del HTML.
- **Panel en oscuro:** todo el panel usa `.qc-inverse`, con tokens semánticos nuevos en `tokens.css` (`--color-field`,
  `--color-hover`, `--color-selected`, `--color-focus`, `--color-selection`, `--color-tooltip-*`, `--color-backdrop`,
  `--color-photo-bg`) y remapeos de `--color-bg`, `--color-surface`, acento y estados en `.qc-inverse` (los que `/tokens/`
  no usa dentro de su muestra oscura, para no cambiarla). Fotos sobre fondo claro.
- **Favicon del panel:** `src/assets/brand/qualcomm-favicon.png` NO es un logo (es la foto de una silla). El panel usa
  ahora `favicon-panel-oscuro.svg/.png`, generado del monograma de `logo-qualcomm.svg` en Pampas sobre Neon Black.
  Reemplazar si el diseño entrega un favicon oficial.
- **db:check tras la entrega:** compara la base con los JSON de la migración. En cuanto el cliente edite, mostrará
  diferencias y es lo esperado (los JSON son la foto del catálogo al migrar de WordPress, no el estado actual). Sale con
  código 0; `--strict` lo vuelve un error (solo útil para verificar un seed o una migración). No borrar los JSON.
- **Respaldos:** el plan Free no tiene respaldos automáticos. `pnpm db:backup` escribe `backups/AAAA-MM-DD/` (fuera del
  repo) con las tablas del catálogo en JSON y la lista de archivos de los buckets (los archivos no se descargan).
  `pnpm db:restore <carpeta>` simula; con `--yes` hace upsert por slug de categorías y productos y reemplaza sus
  relaciones y fotos; no borra lo que no esté en el respaldo ni copia archivos. Conviene correr el respaldo con
  regularidad (p. ej. antes de cambios grandes).
- **Usuarios del panel:** se crean en el dashboard de Supabase y se les da acceso con `pnpm db:add-admin <correo>`
  (`db:remove-admin` lo quita; no deja quitar al último admin). Cada usuario cambia su contraseña en "Mi cuenta"
  (mínimo 10 caracteres); no hay recuperación por correo.
