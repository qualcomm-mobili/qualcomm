/**
 * Ruta del panel. No se enlaza desde el sitio público, no está en robots.txt ni en el sitemap.
 * Si se cambia: renombrar también src/app/(admin)/estudio-qc-7k4m/ y el matcher de src/proxy.ts
 * (el matcher tiene que ser un literal).
 */
export const PANEL = "/estudio-qc-7k4m";
export const panelPath = (path = "") => `${PANEL}/${path}`;
