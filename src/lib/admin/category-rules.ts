// Reglas de categorías del panel. Puro (cliente y servidor).

/**
 * Principales que aceptan subcategorías nuevas: las que tienen mosaico en su página (Sillería y Mobiliario
 * Nacional). Las principales no se crean ni se borran (van en el rediseño).
 */
export const SUBCATEGORY_PARENTS = ["silleria", "mobiliario-nacional"];

/** No se borra nunca (es donde caen los productos sin categoría). */
export const PROTECTED_CATEGORY = "sin-categorizar";

export const canDeleteCategory = (c: { parentId: number | null; slug: string }) => c.parentId !== null && c.slug !== PROTECTED_CATEGORY;
