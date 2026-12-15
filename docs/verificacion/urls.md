# Verificación de URLs y SEO

Local: http://localhost:3300 — 2026-12-15T19:21:02.469Z

| Tipo | URLs | OK |
|---|---|---|
| pagina | 23 | 23 |
| redirección | 9 | 9 |
| archivo | 16 | 16 |
| página quitada | 3 | 3 |
| nueva | 1 | 1 |
| descubierta | 1 | 1 |
| producto | 207 | 199 |
| imagen movida | 225 | 225 |
| **Total** | 485 | 477 |

## Diferencias por campo

- **estado**: 7 URLs (p. ej. `/producto/flight-malla/`, `/producto/flight-tela/`, `/producto/jojo/`, `/producto/orlando-con-cabecera/`)
- **title**: 1 URLs (p. ej. `/producto/lar-3/`)
- **twitter**: 1 URLs (p. ej. `/producto/lar-3/`)
- **og**: 2 URLs (p. ej. `/producto/lar-3/`, `/producto/lar-3/`)

## Detalle

- `/producto/flight-malla/` (producto, 404)
  - estado 404 (se esperaba 200)
- `/producto/flight-tela/` (producto, 404)
  - estado 404 (se esperaba 200)
- `/producto/jojo/` (producto, 404)
  - estado 404 (se esperaba 200)
- `/producto/lar-3/` (producto, 200)
  - title: «LAR-3 - Qualcomm Mobili Italiani» ≠ «Larus - Lar 3 - Qualcomm Mobili Italiani»
  - twitter:title: «LAR-3 - Qualcomm Mobili Italiani» ≠ «Larus - Lar 3 - Qualcomm Mobili Italiani»
  - og:title: «LAR-3 - Qualcomm Mobili Italiani» ≠ «Larus - Lar 3 - Qualcomm Mobili Italiani»
  - og:updated_time: «2023-11-25T08:42:20-06:00» ≠ «2026-12-01T14:15:24-06:00»
- `/producto/orlando-con-cabecera/` (producto, 404)
  - estado 404 (se esperaba 200)
- `/producto/orlando-sin-cabecera/` (producto, 404)
  - estado 404 (se esperaba 200)
- `/producto/orlando-trineo/` (producto, 404)
  - estado 404 (se esperaba 200)
- `/producto/torino/` (producto, 404)
  - estado 404 (se esperaba 200)

## Diferencias intencionales (16 URLs)

- Rank Math no publica og:title/twitter:title en archivos de categoría; aquí sí (mismo texto que <title>).

## Fuera de alcance (404 esperado)

- `/__portada/` → 404
- `/carrito/` → 404
- `/design-system/` → 404
- `/finalizar-compra/` → 404
- `/mi-cuenta/` → 404
- `/mi-cuenta/lost-password/` → 404
- `/nueva/` → 404
- `/nueva/detalle-categoria/` → 404
- `/nueva/detalle-producto/` → 404
- `/nueva/home/` → 404
