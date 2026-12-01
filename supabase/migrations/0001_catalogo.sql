-- Catálogo de productos (antes src/content/products.json y categories.json).
--
-- Acceso:
--   · anon (sitio público): lee categorías y solo productos publicados (con sus categorías e imágenes).
--   · authenticated: lo mismo; si además está en public.admins, lee todo y escribe.
--   · service_role (solo scripts/db/seed.mjs): sin RLS.
-- La comprobación de admin es un EXISTS sobre public.admins (cada usuario solo puede leer su propia fila),
-- sin funciones SECURITY DEFINER.

-- ---------------------------------------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------------------------------------

create table public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.categories (
  id                 bigint generated always as identity primary key,
  slug               text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name               text not null,
  parent_id          bigint references public.categories (id) on delete restrict,
  -- No se puede calcular (p. ej. larus/lithos apuntan a /mobiliario-italiano/).
  href               text not null,
  description        text not null default '',
  image              text,
  layout             text check (layout in ('elementor', 'woocommerce')),
  -- true = tiene archivo propio en /categoria-producto/…/ (y bloque SEO).
  has_archive        boolean not null default false,
  seo_title          text,
  seo_description    text,
  seo_og_description text,
  seo_og_image       text,
  sort_order         int not null default 0,
  updated_at         timestamptz not null default now()
);
create index categories_parent_id_idx on public.categories (parent_id);

create table public.products (
  id                  bigint generated always as identity primary key,
  slug                text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name                text not null,
  -- Formato mínimo de RichText: **negritas**, saltos de línea y listas con "- ".
  short_description   text not null default '',
  -- No se muestra en el sitio (solo 1 producto la tenía); se conserva.
  description         text not null default '',
  -- Categoría del breadcrumb y de "Productos que te pueden interesar".
  primary_category_id bigint references public.categories (id) on delete set null,
  -- null = valor calculado: "{name} - Qualcomm Mobili Italiani" / short_description sin formato / 1.ª imagen.
  seo_title           text,
  seo_description     text,
  og_image            text,
  published           boolean not null default false,
  -- Orden global (el de /tienda/); dentro de cada categoría se usa el mismo.
  sort_order          int not null default 0,
  -- Primera publicación (seo.published del original). Mientras sea null el slug se puede cambiar.
  published_at        timestamptz,
  created_at          timestamptz not null default now(),
  -- Última modificación (seo.modified del original).
  updated_at          timestamptz not null default now()
);
create index products_published_sort_idx on public.products (published, sort_order);
create index products_primary_category_id_idx on public.products (primary_category_id);

create table public.product_categories (
  product_id  bigint not null references public.products (id) on delete cascade,
  category_id bigint not null references public.categories (id) on delete restrict,
  primary key (product_id, category_id)
);
create index product_categories_category_id_idx on public.product_categories (category_id);

create table public.product_images (
  id           bigint generated always as identity primary key,
  product_id   bigint not null references public.products (id) on delete cascade,
  -- '/wp-content/uploads/…' (medios migrados, en /public) o URL pública del bucket "productos".
  src          text not null,
  -- Ruta dentro del bucket; null en los medios migrados (que nunca se borran).
  storage_path text,
  alt          text not null default '',
  width        int not null check (width > 0),
  height       int not null check (height > 0),
  sort_order   int not null default 0
);
create index product_images_product_sort_idx on public.product_images (product_id, sort_order);

-- ---------------------------------------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------------------------------------

-- updated_at: si quien escribe lo manda explícito (el seed, con la fecha original) se respeta; si no, y algo
-- cambió, pasa a now(). Así re-ejecutar el seed no altera fechas.
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.updated_at is distinct from old.updated_at then
    return new;
  end if;
  new.updated_at := old.updated_at;
  if row(new.*) is distinct from row(old.*) then
    new.updated_at := now();
  end if;
  return new;
end $$;

-- Productos: fija published_at la primera vez que se publica y bloquea el cambio de slug después.
create function public.products_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.published and new.published_at is null then
    new.published_at := now();
  end if;
  if tg_op = 'UPDATE' and new.slug <> old.slug and old.published_at is not null then
    raise exception 'El slug de un producto ya publicado no se puede cambiar (%).', old.slug
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger products_guard before insert or update on public.products
  for each row execute function public.products_guard();
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();
create trigger categories_touch before update on public.categories
  for each row execute function public.touch_updated_at();

-- Las funciones de trigger no deben poder llamarse por la API.
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.products_guard() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------
-- Permisos y RLS
-- ---------------------------------------------------------------------------------------------------------

alter table public.admins             enable row level security;
alter table public.categories         enable row level security;
alter table public.products           enable row level security;
alter table public.product_categories enable row level security;
alter table public.product_images     enable row level security;

grant select on public.categories, public.products, public.product_categories, public.product_images to anon, authenticated;
grant insert, update, delete on public.categories, public.products, public.product_categories, public.product_images to authenticated;
grant select on public.admins to authenticated;

-- admins: cada usuario ve solo su fila (lo justo para que las políticas de abajo comprueben si es admin).
-- Sin políticas de escritura: se administra con SQL o con el seed (service_role).
create policy admins_select_self on public.admins
  for select to authenticated
  using (user_id = (select auth.uid()));

-- categories
create policy categories_select_anon on public.categories
  for select to anon
  using (true);
create policy categories_select_auth on public.categories
  for select to authenticated
  using (true);
create policy categories_insert_admin on public.categories
  for insert to authenticated
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy categories_update_admin on public.categories
  for update to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy categories_delete_admin on public.categories
  for delete to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

-- products
create policy products_select_anon on public.products
  for select to anon
  using (published);
create policy products_select_auth on public.products
  for select to authenticated
  using (published or exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy products_insert_admin on public.products
  for insert to authenticated
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy products_update_admin on public.products
  for update to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy products_delete_admin on public.products
  for delete to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

-- product_categories (visibles si su producto lo es: la subconsulta a products ya aplica su RLS)
create policy product_categories_select_anon on public.product_categories
  for select to anon
  using (exists (select 1 from public.products p where p.id = product_id));
create policy product_categories_select_auth on public.product_categories
  for select to authenticated
  using (exists (select 1 from public.products p where p.id = product_id));
create policy product_categories_insert_admin on public.product_categories
  for insert to authenticated
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy product_categories_update_admin on public.product_categories
  for update to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy product_categories_delete_admin on public.product_categories
  for delete to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

-- product_images (ídem)
create policy product_images_select_anon on public.product_images
  for select to anon
  using (exists (select 1 from public.products p where p.id = product_id));
create policy product_images_select_auth on public.product_images
  for select to authenticated
  using (exists (select 1 from public.products p where p.id = product_id));
create policy product_images_insert_admin on public.product_images
  for insert to authenticated
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy product_images_update_admin on public.product_images
  for update to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy product_images_delete_admin on public.product_images
  for delete to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------------------------------------
-- Storage: bucket público "productos" (fotos nuevas, ya redimensionadas en el navegador)
-- ---------------------------------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('productos', 'productos', true, 5242880, array['image/webp', 'image/jpeg']);

-- Lectura pública por URL (/object/public/…) no necesita política. SELECT solo para admins:
-- lo requieren el borrado y el upsert de la API de Storage, y evita que cualquiera liste el bucket.
create policy productos_select_admin on storage.objects
  for select to authenticated
  using (bucket_id = 'productos' and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy productos_insert_admin on storage.objects
  for insert to authenticated
  with check (bucket_id = 'productos' and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy productos_update_admin on storage.objects
  for update to authenticated
  using (bucket_id = 'productos' and exists (select 1 from public.admins a where a.user_id = (select auth.uid())))
  with check (bucket_id = 'productos' and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
create policy productos_delete_admin on storage.objects
  for delete to authenticated
  using (bucket_id = 'productos' and exists (select 1 from public.admins a where a.user_id = (select auth.uid())));
