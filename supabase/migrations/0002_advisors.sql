-- Advisor de seguridad (0028/0029): public.rls_auto_enable() es la función SECURITY DEFINER del event trigger
-- "ensure_rls" que crea Supabase (activa RLS en cada tabla nueva de public). No es nuestra ni debe ser una RPC:
-- se quita EXECUTE a los roles de la API. El event trigger sigue funcionando (lo dispara quien ejecuta el DDL,
-- p. ej. postgres en las migraciones).
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
