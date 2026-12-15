# Qualcomm — sitio de qualcomm.com.mx en Next.js

Sitio público (catálogo sin precios ni compra, venta empresarial) y panel de productos, en Next.js (App Router,
TypeScript), publicado en Vercel. Nació como réplica del WordPress original; desde el rediseño (diciembre 2026) ya no
se copia: usa la identidad nueva. Lo histórico de la réplica está en `docs/fase-*.md` y `docs/inventario/`.

## Reglas

- NUNCA hacer `git commit` ni `git push`, ni tocar el remoto. Cada push a `main` publica en producción: todo se valida
  en local.
- El contenido vive en el repo como datos (`src/content/`); el catálogo, en Supabase.
- Mismas rutas que el WordPress original, con `trailingSlash: true`. Las que se quitan llevan 301 en `next.config.ts`
  (`/contacto/` → `/?contacto`, `/gracias-por-contactarnos/` → `/`). Conservar el SEO de cada página (title,
  description, canonical, Open Graph, JSON-LD).
- `next/image` para imágenes. Medios descargados al repo; cero CDNs y cero Google Fonts (fuentes locales en `src/fonts/`).
- Imágenes en `public/img/{proyectos,paginas,marcas}/` y PDFs en `public/descargas/`: nombres descriptivos en minúsculas y con
  guiones; caché de 1 año (para cambiar una foto, otro nombre). Al agregar o quitar: `pnpm media:manifest` y
  `pnpm verify:assets`. `src/content/media-redirects.json` mapea las rutas viejas de WordPress (301).
  `public/wp-content/` solo guarda las fotos del catálogo porque la base apunta ahí: no tocarla hasta migrarlas a
  Supabase Storage.
- Medios: si el peso total de `public/` pasa de ~300 MB, detenerse y proponer alternativa.
- Sin dependencias pesadas: nada de Tailwind, librerías de UI ni de animación.

## Rediseño

- **Un solo sistema:** CSS Modules + tokens de `src/styles/tokens.css` (muestra en `/tokens/`, noindex). `globals.css`
  es solo un reset mínimo. Breakpoints: 768 / 1024 / 1280.
- Los componentes usan solo tokens semánticos (`--color-*`, `--button-*`, `--card-bg`…), nunca primitivos (`--qc-*`).
  Los primitivos solo existen dentro de `tokens.css`.
- Temas anidables: `.qc-inverse` (sección oscura) remapea los tokens; `.qc-light` los restablece a claro.
- Componentes en `src/components/ui/`. En `src/components/` solo quedan utilidades sin diseño propio: `Img`, `RichText`,
  `SeoExtras` y `Analytics`. Antes de crear un componente, revisar si ya existe.
- Titulares con `<Heading>`: `"Espacios *de* trabajo"` pone la palabra entre asteriscos en itálica (`.qc-connector`).
- Bordes: sm 4 / md 6 / lg 10. Movimiento sutil con `--duration-*` (se anula con `prefers-reduced-motion`).
- `Img` importa `media.json` (grande): usarlo solo en componentes de servidor. Los de cliente reciben las fotos con sus
  medidas (`withSize` de `src/lib/media.ts`).
- **Navegación:** una sola fuente, `src/content/site.json` → `navigation` y `footer`. El footer toma las categorías de
  `navigation.catalog`.
- **No inventar datos:** solo lo que está en `src/content/`, Supabase y el brandbook (24 años, fabricantes, diseños según
  requerimientos, asesoría, transporte e instalación propios, marcas italianas + producción nacional, showroom en
  Guadalupe NL, 16 proyectos). Lo no verificable va a `docs/rediseno/contenido-por-validar.md`, no al sitio.
- **Formularios:** un solo `LeadForm` (variantes `contacto`, `empresarial`, `catalogo`, `whatsapp`), siempre en tres
  pasos: llenar, confirmar, éxito. Campos y validación en
  `src/lib/leads.ts` (cliente y servidor); envío con Resend en `src/lib/lead-actions.ts`. Sin las variables de
  `.env.example` no se finge éxito: se muestran los datos de contacto directo. Excepción: WhatsApp se abre aunque el
  registro falle.
- **Contacto:** no hay página; es `ContactModal`, montado en todas las páginas por `SiteOverlays`. Se abre con cualquier enlace
  a `/?contacto` (`contactHref(slug)` para precargar un producto) o llegando con `?contacto`. Los enlaces con `data-whatsapp`
  abren `WhatsAppModal`. Ventanas nuevas: usar `Modal`.
- **Medición (solo con `NEXT_PUBLIC_GTM_ID`):** `lead_submit { form }` únicamente si el correo salió, y `contact_click { type }` en
  los `tel:` y `mailto:`.
- **404:** `src/app/global-not-found.tsx` (rutas que no existen) y `src/app/(site)/not-found.tsx` (fichas y categorías).
  No crear `src/app/not-found.tsx`: Next lo cargaría también en el panel.

## Panel de productos (Supabase)

- **Rutas:** panel en `/estudio-qc-7k4m/` (login `/estudio-qc-7k4m/login/`), definido en `src/lib/admin/paths.ts`,
  `src/app/(admin)/estudio-qc-7k4m/` y el matcher literal de `src/proxy.ts`. `/admin/` da 404. No se enlaza ni se
  anuncia (no va en robots.txt ni en el sitemap); fuera de Google con `noindex` + `X-Robots-Tag`. Secciones:
  Productos, Categorías, Ayuda, Mi cuenta y el botón "Actualizar sitio".
- **Datos:** el sitio lee el catálogo de Supabase (`src/lib/catalog.ts`, llave anon, sin cookies → páginas estáticas
  con ISR). Cada guardado del panel llama `revalidatePath("/", "layout")`. Los JSON de `src/content/` son la foto de la
  migración (fuente del seed), no el estado actual: no borrarlos.
- **Reglas que impone la base** (no solo el panel): estados `borrador | publicado | oculto | proximamente |
  descontinuado`; borrador ⇔ sin `published_at`; tras publicar no vuelve a borrador y el slug queda fijo; un producto
  visible necesita al menos una foto; máx. 1 foto de catálogo y 1 de ambiente. Guardar un producto es una sola
  transacción (`public.save_product`, security invoker → RLS aplica). Escribir: solo usuarios en `public.admins`.
- **SEO automático:** título, descripción y og:image se calculan (vacío en "SEO avanzado" = automático); solo se guarda
  un valor si alguien lo escribe distinto.
- **Seguridad:** `SUPABASE_SERVICE_ROLE_KEY` solo en scripts de Node (`scripts/db/*`, `scripts/verify/panel-e2e.mjs`),
  nunca en `src/` ni en el bundle. anon no lee `products.price` (privilegios por columna). Buckets `productos` y
  `categorias`: lectura pública, escribir/borrar/listar solo admins. `/api/keepalive/` exige `CRON_SECRET`.
- **Migraciones:** `supabase/migrations/NNNN_*.sql`, aplicadas con el MCP; regenerar `src/lib/supabase/types.ts` y correr
  los advisors después de cada una.
- **Scripts:** `pnpm db:check` (base vs JSON de la migración; con diferencias es normal tras editar; `--strict` para
  exigir 0), `db:backup` (a `backups/AAAA-MM-DD/`, fuera del repo), `db:restore <carpeta> [--yes]` (sin `--yes` solo
  simula), `db:add-admin <correo>` / `db:remove-admin <correo>` (el usuario se crea antes en el dashboard de Supabase),
  `db:seed` (solo para una base vacía), `docs:guia` (regenera `docs/guia-panel.md` desde `src/lib/admin/guide.ts`),
  `verify:panel` (Playwright contra `pnpm build && pnpm start`; crea y borra sus propios datos).
- **Keepalive:** Vercel Cron diario (`vercel.json`) → `/api/keepalive/` con `Authorization: Bearer $CRON_SECRET`, para
  que el plan Free no pause la base.
- **Diseño del panel:** oscuro (`.qc-inverse`), solo tokens de `tokens.css`, componentes en `src/components/ui/`.
