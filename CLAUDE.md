# Qualcomm — réplica de qualcomm.com.mx en Next.js

Réplica de https://qualcomm.com.mx/ (WordPress + Elementor + WooCommerce usado solo como catálogo,
sin precios ni compra) en Next.js (App Router, TypeScript) para publicar en Vercel.

Objetivo: que se vea IGUAL (desktop, tablet, móvil) con TODO el contenido, con código limpio y simple.
Nada de "div soup" de Elementor: pocos componentes propios y reutilizables.

## Reglas

- NUNCA hacer `git commit` ni `git push`, ni tocar el remoto.
- Trabajar por fases. Al terminar cada una, detenerse y entregar un reporte corto
  (qué se hizo, qué falta, dudas). No avanzar sin aprobación.
- Si algo del original no es claro o se ve roto, no inventarlo: anotarlo (ver `docs/inventario/notas.md`).
- El contenido vive en el repo como datos (JSON/MDX). Sin CMS ni WordPress.
- Por ahora nada tiene que funcionar: formularios, carrito, búsqueda y analítica solo se ven.
- Mismas rutas exactas que el original, con `trailingSlash: true`.
- Conservar el SEO de cada página (title, description, Open Graph).
- Usar `next/image` para imágenes.
- Medios (imágenes, SVG, PDFs, fuentes) descargados al repo. Si el peso total pasa de ~300 MB, detenerse y proponer alternativa.

## Fases

1. Setup + inventario de TODAS las URLs, medios y PDFs con su estado → reporte y STOP.
2. Design system + layout global + Home idéntica → STOP para revisión visual.
3. Páginas internas.
4. Catálogo: categorías, /tienda/ y las ~180 fichas generadas desde datos.
5. Verificación: script que confirme que cada URL del inventario existe localmente + capturas
   lado a lado (original vs. nuevo) en 3 anchos + reporte de diferencias.

## Fuera de alcance (solo listar)

/nueva/*, /__portada/, /design-system/, /carrito/, /finalizar-compra/, /mi-cuenta/

## Componentes base previstos

Header (menú overlay en móvil), Footer, Hero, Section, CategoryCard, ProductGrid,
ProductGallery, Form (visual).

## Rediseño (identidad nueva)

- Tokens en `src/styles/tokens.css` (muestra en `/tokens/`, noindex). Fuentes locales en `src/fonts/` vía `src/styles/fonts.ts`.
- Temas anidables: `.qc-inverse` (sección oscura) remapea los tokens semánticos y de componente; `.qc-light`
  los restablece a claro (p. ej. una superficie clara dentro de una sección oscura).
- Los componentes usan solo tokens semánticos (`--color-*`, `--button-*`, `--card-bg`…), nunca primitivos (`--qc-*`)
  directos. Los primitivos solo existen dentro de `tokens.css`.
- Los componentes nuevos se construyen en `src/components/ui/` usando solo `tokens.css`.
- Los componentes y estilos viejos no se modifican; se borran cuando la página que los usa se reemplace completa por su versión nueva.
- No mezclar sistemas en una misma página.
- Por ahora no tocar acumin-pro ni `globals.css`.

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
