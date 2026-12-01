/** Resultado de una server action del panel. */
export type ActionResult = {
  ok: boolean;
  message: string;
  /** Errores por campo (name del input → mensaje). */
  fields?: Record<string, string>;
};

export const fail = (message: string, fields?: Record<string, string>): ActionResult => ({ ok: false, message, fields });
export const done = (message: string): ActionResult => ({ ok: true, message });

type DbError = { code?: string; message?: string; details?: string } | null | undefined;

/** Traduce un error de Supabase/Postgres a un mensaje que entienda quien usa el panel. */
export function dbMessage(error: DbError): string {
  const code = error?.code ?? "";
  const text = `${error?.message ?? ""} ${error?.details ?? ""}`;
  if (code === "23505") {
    if (text.includes("slug")) return "Ya existe un producto con ese slug (dirección web). Elige otro.";
    return "Ya existe un registro con esos mismos datos.";
  }
  if (code === "23514") {
    if (text.includes("volver a borrador")) return "Un producto que ya se publicó no puede volver a Borrador. Usa «Oculto» para retirarlo del sitio.";
    if (text.includes("Solo se puede ocultar")) return "Solo se puede ocultar un producto que ya se publicó; mientras tanto déjalo en Borrador.";
    if (text.includes("price")) return "El precio no puede ser negativo.";
    if (text.includes("ya publicado")) return "El slug de un producto que ya se publicó no se puede cambiar (rompería los enlaces y Google).";
    if (text.includes("slug")) return "El slug solo puede tener minúsculas, números y guiones (sin espacios ni acentos).";
    if (text.includes("width") || text.includes("height")) return "Una de las imágenes no tiene medidas válidas.";
    return "Algún dato no tiene el formato correcto.";
  }
  if (code === "23503") return "Una categoría o registro relacionado ya no existe. Recarga la página e inténtalo de nuevo.";
  if (code === "23502") return "Falta un dato obligatorio.";
  if (code === "42501") return "No tienes permiso para hacer este cambio. Vuelve a iniciar sesión.";
  if (code === "PGRST301" || code === "PGRST303" || /jwt/i.test(text)) return "Tu sesión expiró. Vuelve a iniciar sesión.";
  if (!code && /fetch|network|ECONN|ENOTFOUND|timeout/i.test(text)) return "No se pudo conectar con la base de datos. Revisa tu conexión e inténtalo de nuevo.";
  return `No se pudo guardar por un error de la base de datos${error?.message ? `: ${error.message}` : "."}`;
}

/** Traduce los errores de inicio de sesión de Supabase Auth. */
export function authMessage(error: { code?: string; message?: string; status?: number }): string {
  const code = error.code ?? "";
  if (code === "invalid_credentials" || /invalid login/i.test(error.message ?? "")) return "Correo o contraseña incorrectos.";
  if (code === "email_not_confirmed") return "Esta cuenta aún no confirma su correo.";
  if (code === "user_banned") return "Esta cuenta está bloqueada.";
  if (code === "over_request_rate_limit" || error.status === 429) return "Demasiados intentos. Espera unos minutos y vuelve a intentarlo.";
  if (!error.status) return "No se pudo conectar con el servidor de acceso. Revisa tu conexión.";
  return "No se pudo iniciar sesión. Inténtalo de nuevo.";
}
