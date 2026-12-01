import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { panelPath } from "@/lib/admin/paths";

/**
 * Solo para el panel (src/lib/admin/paths.ts): refresca la sesión de Supabase (reescribe las cookies si el token
 * se renovó) y manda al login del panel a quien no tenga sesión. Es un filtro rápido: cada página y cada server action del panel
 * vuelve a comprobar sesión + admin (src/lib/admin/auth.ts), y RLS lo comprueba otra vez en la base.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });

  // getClaims valida el JWT (y lo renueva si caducó); no confiar en getSession() en el servidor.
  const { data } = await supabase.auth.getClaims();
  const { pathname, search } = request.nextUrl;

  if (!data?.claims && !pathname.startsWith(panelPath("login"))) {
    const login = new URL(panelPath("login/"), request.url);
    if (pathname !== panelPath()) login.searchParams.set("next", pathname + search);
    const redirect = NextResponse.redirect(login);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    redirect.headers.set("X-Robots-Tag", "noindex, nofollow");
    return redirect;
  }

  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  // Literal obligatorio (Next lo analiza en el build): debe coincidir con PANEL.
  matcher: "/estudio-qc-7k4m/:path*",
};
