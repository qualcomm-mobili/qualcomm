-- Privilegios mínimos. Supabase da por defecto TODOS los privilegios (incl. TRUNCATE, que no pasa por RLS)
-- a anon y authenticated sobre cada tabla nueva de public; los GRANT de 0001 no los quitaban.
-- Se revoca todo y se deja exactamente lo que necesitan (RLS sigue decidiendo qué filas):
--   · anon: solo leer el catálogo;
--   · authenticated: leer y escribir el catálogo (las políticas limitan la escritura a admins) y leer admins.
revoke all on public.admins, public.categories, public.products, public.product_categories, public.product_images from anon, authenticated;

grant select on public.categories, public.products, public.product_categories, public.product_images to anon, authenticated;
grant insert, update, delete on public.categories, public.products, public.product_categories, public.product_images to authenticated;
grant select on public.admins to authenticated;
