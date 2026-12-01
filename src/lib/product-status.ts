// Estados de producto (columna products.status). Puro: lo usan el sitio, el panel y los scripts de Node.

export const PRODUCT_STATUSES = ["borrador", "publicado", "oculto", "proximamente", "descontinuado"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

/** Con ficha pública (lo único que RLS deja leer a anon). */
export const VISIBLE_STATUSES = ["publicado", "proximamente", "descontinuado"] as const satisfies readonly ProductStatus[];
export type VisibleStatus = (typeof VISIBLE_STATUSES)[number];

export const isProductStatus = (s: unknown): s is ProductStatus => PRODUCT_STATUSES.includes(s as ProductStatus);
export const isVisibleStatus = (s: string): s is VisibleStatus => VISIBLE_STATUSES.includes(s as VisibleStatus);
/** En /tienda/, en las categorías y en "Productos que te pueden interesar" (descontinuado no). */
export const isListedStatus = (s: string) => s === "publicado" || s === "proximamente";

/** Etiqueta que se muestra en el sitio público (publicado no lleva). */
export const PUBLIC_STATUS_LABEL: Record<Exclude<VisibleStatus, "publicado">, string> = {
  proximamente: "Próximamente",
  descontinuado: "Descontinuado",
};
