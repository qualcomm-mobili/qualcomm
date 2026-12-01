// Fotos de producto: tipos, textos y reglas. Puro (cliente y servidor).

export type PhotoKind = "catalogo" | "ambiente" | "galeria";

export const PHOTO_INFO: Record<PhotoKind, { title: string; description: string }> = {
  catalogo: {
    title: "Foto de catálogo",
    description: "El producto sin fondo, sobre blanco. Es la que se ve en las tarjetas del catálogo.",
  },
  ambiente: {
    title: "Foto en ambiente",
    description:
      "El producto en un espacio realista, para que se vea cómo luce en la realidad. Se usa como miniatura del producto en el panel y al compartir el enlace.",
  },
  galeria: {
    title: "Galería",
    description: "Acercamientos, detalles y demás fotos del producto. Se ven en la ficha.",
  },
};

/** Miniatura del panel y og:image por defecto: ambiente → catálogo → primera de galería. */
export function shareImage<T extends { kind: string; sort_order?: number }>(images: T[]): T | undefined {
  const gallery = images.filter((i) => i.kind === "galeria").sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  return images.find((i) => i.kind === "ambiente") ?? images.find((i) => i.kind === "catalogo") ?? gallery[0];
}

/** Buckets públicos: fotos de producto e imágenes de mosaico de categorías. Escribir/borrar: solo admins. */
export type Bucket = "productos" | "categorias";
export const BUCKET: Bucket = "productos";
/** Ruta de una foto nueva dentro del bucket: {id del producto o categoría}/{uuid}.webp|jpg. */
export const STORAGE_PATH = (ownerId: number) => new RegExp(`^${ownerId}/[0-9a-f-]{36}\\.(webp|jpg)$`);
export const publicPhotoUrl = (supabaseUrl: string, path: string, bucket: Bucket = BUCKET) => `${supabaseUrl}/storage/v1/object/public/${bucket}/${path}`;
/** Ruta dentro del bucket de una URL pública (o null si no es de ese bucket). */
export const pathFromPublicUrl = (supabaseUrl: string, src: string, bucket: Bucket) => {
  const prefix = `${supabaseUrl}/storage/v1/object/public/${bucket}/`;
  return src.startsWith(prefix) ? src.slice(prefix.length) : null;
};

export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
export const ACCEPT_ATTR = ".jpg,.jpeg,.png,.webp,.heic,.heif,image/jpeg,image/png,image/webp,image/heic,image/heif";
export const MAX_SIDE = 2000;
export const MAX_BYTES = 5 * 1024 * 1024;
