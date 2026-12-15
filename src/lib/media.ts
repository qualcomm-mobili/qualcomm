import media from "@/content/media.json";

const sizes: Record<string, number[]> = media;

export type SizedImage = { src: string; alt?: string; width: number; height: number };

/**
 * Foto con sus medidas, para pasarla a componentes de cliente sin meter media.json (grande) en su JavaScript.
 * Las del bucket de Supabase ya traen width/height; las locales se buscan en media.json. Solo en el servidor.
 */
export function withSize(image: string | { src: string; alt?: string; width?: number; height?: number }): SizedImage {
  const { src, alt, width, height } = typeof image === "string" ? { src: image, alt: undefined, width: undefined, height: undefined } : image;
  const [w, h] = width && height ? [width, height] : (sizes[src] ?? []);
  if (!w || !h) throw new Error(`Imagen sin dimensiones en media.json: ${src}`);
  return { src, ...(alt ? { alt } : {}), width: w, height: h };
}
