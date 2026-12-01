import { isVisibleStatus, type ProductStatus } from "@/lib/product-status";

/** Textos de cada estado: los mismos en la lista y en el formulario (tooltip / ⓘ). */
export const STATUS_INFO: Record<ProductStatus, { label: string; description: string }> = {
  borrador: {
    label: "Borrador",
    description: "Todavía no se publica. No se ve en el sitio (da “página no encontrada”). El slug se puede cambiar.",
  },
  publicado: {
    label: "Publicado",
    description: "Se ve en el sitio: ficha, tienda, categorías y sitemap.",
  },
  proximamente: {
    label: "Próximamente",
    description: "La ficha se ve con la etiqueta «Próximamente» y sin el botón «¡Me interesa!». Sale en la tienda y en las categorías con la misma etiqueta.",
  },
  descontinuado: {
    label: "Descontinuado",
    description: "La ficha se sigue viendo, con la etiqueta «Descontinuado», para no perder lo que Google ya tiene indexado. Sale de la tienda y de las categorías.",
  },
  oculto: {
    label: "Oculto",
    description: "Ya se publicó y se retiró. No se ve en el sitio (da “página no encontrada”). Se puede volver a publicar cuando quieras.",
  },
};

/** Para conteos: "1 borrador", "3 borradores". */
export const STATUS_PLURAL: Record<ProductStatus, string> = {
  borrador: "borradores",
  publicado: "publicados",
  proximamente: "próximamente",
  descontinuado: "descontinuados",
  oculto: "ocultos",
};

/** Orden en el que se ofrecen. */
export const STATUS_ORDER: ProductStatus[] = ["borrador", "publicado", "proximamente", "descontinuado", "oculto"];

/**
 * Estados a los que puede pasar un producto: mientras nunca se haya publicado no existe "oculto";
 * en cuanto se publica (published_at) ya no vuelve a "borrador". La base aplica la misma regla.
 */
export const allowedStatuses = (publishedAt: string | null): ProductStatus[] =>
  STATUS_ORDER.filter((s) => (publishedAt ? s !== "borrador" : s !== "oculto"));

/** Por qué no se puede elegir un estado (o null si se puede). Los visibles necesitan foto: sin ella la ficha falla. */
export function statusBlockReason(status: ProductStatus, hasPhotos: boolean): string | null {
  if (isVisibleStatus(status) && !hasPhotos) return "Necesita al menos una foto para verse en el sitio.";
  return null;
}

/** "$12,500.00" / "12500" / "12 500.5" → 12500.5; "" → null; formato inválido → NaN. */
export function parsePrice(input: string): number | null {
  const clean = input.replace(/[$\s,]|MXN/gi, "");
  if (!clean) return null;
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(clean)) return NaN;
  return Number(clean);
}

const PESOS = new Intl.NumberFormat("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatPrice = (value: number | null) => (value === null ? "" : PESOS.format(value));
