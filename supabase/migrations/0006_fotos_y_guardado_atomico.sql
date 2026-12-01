-- Fase D: fotos por tipo y guardado atómico del producto.
--
-- 1. Se quita la columna provisional products.published (producción ya usa status). Su GRANT a anon se va con ella.
-- 2. product_images.kind: catalogo (máx. 1) | ambiente (máx. 1) | galeria (ilimitada, ordenada por sort_order).
--    Las fotos existentes quedan como galeria en su orden.
-- 3. public.save_product(payload): guarda datos + categorías + fotos (y su orden) en UNA transacción.
--    SECURITY INVOKER: corre con los permisos de quien llama, así que RLS sigue decidiendo (solo admins escriben).

alter table public.products drop column published;

alter table public.product_images
  add column kind text not null default 'galeria' check (kind in ('catalogo', 'ambiente', 'galeria'));
create unique index product_images_one_catalogo_idx on public.product_images (product_id) where kind = 'catalogo';
create unique index product_images_one_ambiente_idx on public.product_images (product_id) where kind = 'ambiente';

/*
  payload = {
    "id": 123 | null,                       -- null = alta (nace en borrador, al inicio de la tienda)
    "product": { name, slug, short_description, primary_category_id, price, seo_title, seo_description, og_image, status },
    "category_ids": [1, 5],
    "images": [                             -- en orden; el orden de las de galería es su sort_order
      { "id": 9 | null, "src", "storage_path" | null, "alt", "width", "height", "kind" }
    ]
  }
  Devuelve { "id": <producto>, "removed": [<storage_path de las fotos del bucket que se quitaron>] }
  para que el servidor borre esos archivos DESPUÉS de confirmar la transacción.
*/
create function public.save_product(payload jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  p jsonb := payload -> 'product';
  pid bigint := nullif(payload ->> 'id', '')::bigint;
  is_new boolean := nullif(payload ->> 'id', '') is null;
  new_status text;
  old_updated timestamptz;
  rel_before text;
  rel_after text;
  removed text[] := '{}';
  img jsonb;
  img_kind text;
  img_path text;
  gallery_pos int := 0;
  rows_changed int;
begin
  if (select count(*) from jsonb_array_elements(coalesce(payload -> 'images', '[]')) e where e ->> 'kind' = 'catalogo') > 1
     or (select count(*) from jsonb_array_elements(coalesce(payload -> 'images', '[]')) e where e ->> 'kind' = 'ambiente') > 1 then
    raise exception 'Solo puede haber una foto de catálogo y una foto en ambiente.' using errcode = 'check_violation';
  end if;

  -- ---- Producto ----
  if is_new then
    insert into public.products (slug, name, short_description, primary_category_id, price, seo_title, seo_description, og_image, status, sort_order)
    values (
      p ->> 'slug', p ->> 'name', coalesce(p ->> 'short_description', ''), (p ->> 'primary_category_id')::bigint,
      (p ->> 'price')::numeric, p ->> 'seo_title', p ->> 'seo_description', p ->> 'og_image', 'borrador',
      coalesce((select min(sort_order) from public.products), 1) - 1
    )
    returning id, status into pid, new_status;
  else
    select updated_at into old_updated from public.products where id = pid for update;
    if not found then
      raise exception 'Este producto ya no existe.' using errcode = 'P0002';
    end if;
    -- "Firma" de categorías y fotos para saber si cambiaron (y entonces marcar la fecha de modificación).
    select coalesce(string_agg(category_id::text, ',' order by category_id), '') || '|' ||
           coalesce((select string_agg(concat_ws(':', id, kind, sort_order, alt, src), ',' order by id) from public.product_images where product_id = pid), '')
      into rel_before from public.product_categories where product_id = pid;

    update public.products set
      slug = p ->> 'slug',
      name = p ->> 'name',
      short_description = coalesce(p ->> 'short_description', ''),
      primary_category_id = (p ->> 'primary_category_id')::bigint,
      price = (p ->> 'price')::numeric,
      seo_title = p ->> 'seo_title',
      seo_description = p ->> 'seo_description',
      og_image = p ->> 'og_image',
      status = p ->> 'status'
    where id = pid
    returning status into new_status;
    get diagnostics rows_changed = row_count;
    if rows_changed = 0 then
      raise exception 'No tienes permiso para editar este producto.' using errcode = '42501';
    end if;
  end if;

  -- ---- Categorías ----
  delete from public.product_categories
  where product_id = pid
    and category_id not in (select value::bigint from jsonb_array_elements_text(coalesce(payload -> 'category_ids', '[]')));
  insert into public.product_categories (product_id, category_id)
  select pid, value::bigint from jsonb_array_elements_text(coalesce(payload -> 'category_ids', '[]'))
  on conflict do nothing;

  -- ---- Fotos ----
  -- Las que ya no vienen se borran (y se devuelven sus rutas del bucket para borrar el archivo).
  with gone as (
    delete from public.product_images
    where product_id = pid
      and id not in (
        select (e ->> 'id')::bigint from jsonb_array_elements(coalesce(payload -> 'images', '[]')) e where nullif(e ->> 'id', '') is not null
      )
    returning storage_path
  )
  select coalesce(array_agg(storage_path) filter (where storage_path is not null), '{}') into removed from gone;

  -- Todas a galería primero: así intercambiar catálogo/ambiente con una de galería no choca con los índices únicos.
  update public.product_images set kind = 'galeria' where product_id = pid and kind <> 'galeria';

  for img in select value from jsonb_array_elements(coalesce(payload -> 'images', '[]')) loop
    img_kind := img ->> 'kind';
    if img_kind not in ('catalogo', 'ambiente', 'galeria') then
      raise exception 'Tipo de foto no válido: %', img_kind using errcode = 'check_violation';
    end if;
    if nullif(img ->> 'id', '') is not null then
      update public.product_images
      set kind = img_kind,
          alt = coalesce(img ->> 'alt', ''),
          sort_order = case when img_kind = 'galeria' then gallery_pos else 0 end
      where id = (img ->> 'id')::bigint and product_id = pid;
      get diagnostics rows_changed = row_count;
      if rows_changed = 0 then
        raise exception 'Una de las fotos no pertenece a este producto.' using errcode = 'check_violation';
      end if;
    else
      img_path := nullif(img ->> 'storage_path', '');
      -- Fotos nuevas: solo archivos de la carpeta del propio producto en el bucket.
      if img_path is null or img_path !~ ('^' || pid || '/[0-9a-f-]{36}\.(webp|jpg)$') then
        raise exception 'Ruta de foto no válida.' using errcode = 'check_violation';
      end if;
      insert into public.product_images (product_id, src, storage_path, alt, width, height, kind, sort_order)
      values (
        pid, img ->> 'src', img_path, coalesce(img ->> 'alt', ''), (img ->> 'width')::int, (img ->> 'height')::int, img_kind,
        case when img_kind = 'galeria' then gallery_pos else 0 end
      );
    end if;
    if img_kind = 'galeria' then
      gallery_pos := gallery_pos + 1;
    end if;
  end loop;

  -- Un producto con ficha pública necesita al menos una foto (sin ella la ficha falla).
  if new_status in ('publicado', 'proximamente', 'descontinuado')
     and not exists (select 1 from public.product_images where product_id = pid) then
    raise exception 'Un producto visible en el sitio necesita al menos una foto.' using errcode = 'check_violation';
  end if;

  -- Si solo cambiaron categorías o fotos, la fila del producto no cambió: se marca la fecha de modificación aquí.
  if not is_new then
    select coalesce(string_agg(category_id::text, ',' order by category_id), '') || '|' ||
           coalesce((select string_agg(concat_ws(':', id, kind, sort_order, alt, src), ',' order by id) from public.product_images where product_id = pid), '')
      into rel_after from public.product_categories where product_id = pid;
    if rel_after is distinct from rel_before then
      update public.products set updated_at = now() where id = pid and updated_at = old_updated;
    end if;
  end if;

  return jsonb_build_object('id', pid, 'removed', to_jsonb(removed));
end $$;

revoke execute on function public.save_product(jsonb) from public, anon;
grant execute on function public.save_product(jsonb) to authenticated;
