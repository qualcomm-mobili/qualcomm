/** Utilidades puras del panel (sirven en cliente y servidor). */

/** Mismo formato que exige la base: minúsculas, números y guiones simples. */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** "Silla Ejecutiva Ñandú 2.0" → "silla-ejecutiva-nandu-2-0". */
export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Normaliza para buscar sin importar mayúsculas ni acentos. */
export const searchKey = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export type RichBlock = { list: boolean; lines: string[] };

/**
 * Mismo formato que src/components/RichText.tsx (el que pinta la ficha): **negritas**, saltos de línea y
 * listas con líneas que empiezan por "- ". Se repite aquí para la vista previa del panel sin cargar estilos viejos.
 */
export function richTextBlocks(text: string): RichBlock[] {
  const lines = text.split("\n");
  if (!lines.some((l) => l.startsWith("- "))) return [{ list: false, lines: [text] }];
  const blocks: RichBlock[] = [];
  for (const line of lines) {
    const list = line.startsWith("- ");
    const last = blocks.at(-1);
    if (last && last.list === list) last.lines.push(list ? line.slice(2) : line);
    else blocks.push({ list, lines: [list ? line.slice(2) : line] });
  }
  return blocks.map((b) => (b.list ? b : { list: false, lines: [b.lines.join("\n")] }));
}

/** Mínimo de caracteres de una contraseña nueva del panel (Mi cuenta). */
export const MIN_PASSWORD_LENGTH = 10;
