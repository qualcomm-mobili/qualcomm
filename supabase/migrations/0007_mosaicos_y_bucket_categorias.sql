-- Categorías (#48): mosaicos de subcategorías desde la base y bucket para sus imágenes.
--
-- tile_image / tile_order: imagen y posición del mosaico de la subcategoría en la página de su principal
-- (hoy solo Sillería y Mobiliario Nacional tienen mosaico). Antes vivían a mano en src/content/pages/*.json.
-- Una subcategoría sin tile_image no sale en el mosaico.

alter table public.categories
  add column tile_image text,
  add column tile_order int not null default 0;

update public.categories c
set tile_image = v.image, tile_order = v.pos
from (values
  ('sillas-directivas', '/wp-content/uploads/2023/11/Orlando-con-cabecera-1.jpg', 0),
  ('sillas-ejecutivas', '/wp-content/uploads/2023/11/Ovidio-1.jpg', 1),
  ('sillas-operativas', '/wp-content/uploads/2023/11/Suiza-Negra-1.jpg', 2),
  ('sillas-secretariales', '/wp-content/uploads/2023/11/Junior-1.jpg', 3),
  ('sillas-industriales', '/wp-content/uploads/2023/11/Silla-Industrial-con-Aro-1.jpg', 4),
  ('sillas-visita', '/wp-content/uploads/2023/11/Pinko-Tapizada-1.jpg', 5),
  ('sillas-escolar', '/wp-content/uploads/2023/11/Pupitre-Vita-1.jpg', 6),
  ('taburetes', '/wp-content/uploads/2023/11/Tom-1.jpg', 7),
  ('bancas', '/wp-content/uploads/2023/11/Banca-Karla-1.jpg', 8),
  ('linea-temx', '/wp-content/uploads/2023/11/TEMX-One-1.jpg', 0),
  ('linea-air-duo', '/wp-content/uploads/2023/11/Air-Duo-AD1-1.jpg', 1),
  ('linea-basic', '/wp-content/uploads/2023/11/Basic-BA1-1.jpg', 2),
  ('linea-quadri', '/wp-content/uploads/2023/11/Quadri-Q3-1.jpeg', 3),
  ('linea-versatil', '/wp-content/uploads/2023/11/Versatil-V1-1.jpg', 4),
  ('linea-dinamo', '/wp-content/uploads/2023/11/Dinamo-1.jpg', 5)
) v(slug, image, pos)
where c.slug = v.slug;

-- Bucket público "categorias" (imágenes de mosaico subidas desde el panel): lectura pública por URL;
-- escribir, borrar y listar solo admins. Rutas: {category_id}/{uuid}.webp|jpg.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('categorias', 'categorias', true, 5242880, array['image/webp', 'image/jpeg']);

create policy categorias_select_admin on storage.objects
  for select to authenticated
  using (bucket_id = 'categorias' and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy categorias_insert_admin on storage.objects
  for insert to authenticated
  with check (bucket_id = 'categorias' and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy categorias_update_admin on storage.objects
  for update to authenticated
  using (bucket_id = 'categorias' and exists (select 1 from public.admins a where a.user_id = (select auth.uid())))
  with check (bucket_id = 'categorias' and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy categorias_delete_admin on storage.objects
  for delete to authenticated
  using (bucket_id = 'categorias' and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
