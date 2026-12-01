import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "./types";

/**
 * Cliente de Supabase CON la sesión del usuario (cookies). Solo para el panel (/admin/): leer cookies vuelve
 * dinámica la página, así que el sitio público usa ./public.ts. Llave anon: RLS decide qué puede hacer cada quien.
 * Crear uno nuevo por petición (nunca compartirlo).
 */
export async function createServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  const cookieStore = await cookies();
  return createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) cookieStore.set(name, value, options);
        } catch {
          // Desde un Server Component no se pueden escribir cookies: el proxy (src/proxy.ts) ya refrescó la sesión.
        }
      },
    },
  });
}
