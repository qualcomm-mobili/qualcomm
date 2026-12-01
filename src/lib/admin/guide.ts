// Guía del panel para el cliente. Una sola fuente: la página "Ayuda" del panel la muestra y
// `pnpm docs:guia` la escribe en docs/guia-panel.md. Texto sin términos técnicos; **negrita** con dos asteriscos.

export type GuideBlock = { p: string } | { ul: string[] };
export type GuideSection = { id: string; title: string; blocks: GuideBlock[] };

export const GUIDE_TITLE = "Guía del panel";
export const GUIDE_INTRO = "Todo lo necesario para mantener el catálogo del sitio. Si algo no queda claro, escríbenos.";

export const GUIDE: GuideSection[] = [
  {
    id: "entrar",
    title: "Entrar",
    blocks: [
      { p: "Abre la dirección del panel que te compartimos (guárdala en favoritos) y entra con tu correo y tu contraseña." },
      { p: "Para salir, usa **Cerrar sesión**, abajo en el menú. En el celular, el menú se abre con el botón de tres rayas." },
    ],
  },
  {
    id: "crear",
    title: "Crear un producto",
    blocks: [
      {
        ul: [
          "En **Productos**, toca **+ Nuevo producto**.",
          "Escribe el **nombre**. La dirección de la página (el «slug») se llena sola.",
          "Elige la **categoría principal** y, si aplica, la **subcategoría**.",
          "Escribe la **descripción corta**. A la derecha ves cómo quedará: **dos asteriscos** alrededor de una palabra la ponen en negrita, y una línea que empieza con guion y espacio es una viñeta.",
          "Toca **Crear producto**. Se guarda como **Borrador** (todavía no se ve en el sitio) y aparece al inicio de la lista.",
          "Ya creado, agrega las **fotos** y cambia el **estado** cuando esté listo.",
        ],
      },
    ],
  },
  {
    id: "editar",
    title: "Editar un producto",
    blocks: [
      { p: "Toca el nombre del producto (o el lápiz) en la lista, cambia lo que necesites y toca **Guardar cambios**. Lo que guardas se ve en el sitio en unos segundos." },
      { p: "El **precio** es opcional y solo lo ves tú: no aparece en el sitio." },
      { p: "Cuando un producto ya se publicó, su dirección queda fija para no romper los enlaces que ya existen." },
      { p: "Si sales con cambios sin guardar, el panel te avisa antes." },
    ],
  },
  {
    id: "estados",
    title: "Los 5 estados",
    blocks: [
      { p: "El estado decide si el producto se ve en el sitio. Se cambia en la lista (al instante) o en la ficha del producto (al guardar)." },
      {
        ul: [
          "**Borrador**: todavía no se publica. No se ve en el sitio.",
          "**Publicado**: se ve en su página, en la tienda y en sus categorías.",
          "**Próximamente**: se ve con la etiqueta «Próximamente» y sin el botón «¡Me interesa!».",
          "**Descontinuado**: su página se sigue viendo con la etiqueta «Descontinuado» (para no perder a quien la encuentre en Google), pero sale de la tienda y de las categorías.",
          "**Oculto**: ya se había publicado y lo retiraste. No se ve en el sitio; puedes volver a publicarlo cuando quieras.",
        ],
      },
      { p: "Para que un producto se vea en el sitio necesita **al menos una foto**. Un producto que ya se publicó no puede volver a Borrador: usa Oculto." },
    ],
  },
  {
    id: "fotos",
    title: "Las fotos",
    blocks: [
      { p: "Cada producto tiene tres tipos de foto:" },
      {
        ul: [
          "**Foto de catálogo**: el producto **sin fondo, sobre blanco**. Es la que se ve en las tarjetas de la tienda y las categorías. Solo una.",
          "**Foto en ambiente**: el producto **en un espacio real** (una oficina, una sala). Es la que aparece al compartir el enlace por WhatsApp o redes. Solo una.",
          "**Galería**: acercamientos, detalles y otras vistas. Se ven en la página del producto, en el orden que elijas. Las que quieras.",
        ],
      },
      { p: "Para subir, toca el botón o **arrastra las fotos** a su recuadro (en la galería puedes soltar varias a la vez). Se acomodan solas al tamaño correcto. Sirven JPG, PNG y WebP; las fotos de iPhone (HEIC) solo desde Safari." },
      { p: "Para cambiar el orden de la galería, arrastra las fotos o usa las flechas. Con el selector de cada foto la mueves entre catálogo, ambiente y galería. Escribe un **texto alternativo** que describa la foto (si lo dejas vacío, se usa el nombre del producto)." },
      { p: "Las fotos se guardan con el botón **Guardar cambios** del producto." },
    ],
  },
  {
    id: "subcategorias",
    title: "Subcategorías",
    blocks: [
      { p: "En **Categorías** puedes cambiar el nombre, la descripción y la imagen de cada una, y crear **subcategorías** nuevas de Sillería o de Mobiliario Nacional con **+ Nueva subcategoría**." },
      { p: "Una subcategoría nueva tiene su propia página. Para que aparezca en el mosaico de su categoría principal, súbele su **imagen del mosaico** después de crearla. Luego asígnale productos desde cada producto." },
    ],
  },
  {
    id: "borrar",
    title: "Borrar",
    blocks: [
      { p: "Borrar no se puede deshacer, por eso el panel te pide confirmarlo dos veces: la segunda, escribiendo la palabra **Borrar**." },
      {
        ul: [
          "**Un producto**: se borra con sus fotos y su página deja de existir. Si solo quieres retirarlo del sitio, mejor ponlo en **Oculto**.",
          "**Una subcategoría**: solo si ya no tiene productos (primero muévelos a otra). Las categorías principales no se borran.",
        ],
      },
    ],
  },
  {
    id: "actualizar",
    title: "Actualizar sitio",
    blocks: [
      { p: "Lo que guardas en el panel se ve en el sitio solo. El botón **Actualizar sitio** (abajo en el menú) es para casos raros: si alguien cambió algo fuera del panel y no aparece en el sitio. Vuelve a generar todas las páginas; tarda unos segundos." },
    ],
  },
  {
    id: "contrasena",
    title: "Cambiar tu contraseña",
    blocks: [
      { p: "En **Mi cuenta** escribe tu contraseña actual y la nueva dos veces (al menos 10 caracteres). La próxima vez que entres, usa la nueva." },
      { p: "Si la olvidaste, pídenos que la restablezcamos." },
    ],
  },
];

/** La guía en Markdown (para docs/guia-panel.md). */
export function guideMarkdown() {
  const lines = [`# ${GUIDE_TITLE}`, "", GUIDE_INTRO, ""];
  for (const s of GUIDE) {
    lines.push(`## ${s.title}`, "");
    for (const b of s.blocks) {
      if ("p" in b) lines.push(b.p, "");
      else lines.push(...b.ul.map((li) => `- ${li}`), "");
    }
  }
  return lines.join("\n");
}
