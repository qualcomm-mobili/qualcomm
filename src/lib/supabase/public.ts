import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

/**
 * Cliente de Supabase para el sitio público: llave anon y SIN cookies ni sesión, para que las páginas sigan
 * siendo estáticas (leer cookies las volvería dinámicas). RLS solo le deja ver productos publicados.
 * El panel (/admin/) usará otro cliente con sesión (@supabase/ssr).
 */
export function createPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
