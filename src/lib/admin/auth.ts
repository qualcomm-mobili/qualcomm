import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { panelPath } from "@/lib/admin/paths";

/**
 * Sesión del panel: usuario verificado con Supabase Auth (getUser consulta al servidor de Auth, no solo la cookie)
 * y si está en public.admins (RLS solo le deja leer su propia fila). Una vez por petición (cache de React).
 */
export const getSession = cache(async () => {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, isAdmin: false } as const;
  const { data } = await supabase.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
  return { supabase, user, isAdmin: !!data } as const;
});

/** Para páginas del panel: sin sesión → login; con sesión pero sin permiso → login con aviso. */
export async function requireAdminPage() {
  const session = await getSession();
  if (!session.user) redirect(panelPath("login/"));
  if (!session.isAdmin) redirect(panelPath("login/?error=sin-permiso"));
  return session;
}
