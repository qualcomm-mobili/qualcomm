-- Estados de producto (reemplazan el booleano published) y precio interno.
--
--   borrador      nunca publicado; no se ve (404); slug editable.
--   publicado     ficha visible; en /tienda/, categorías y sitemap.
--   oculto        ya se publicó y se retiró; no se ve (404). Requiere published_at.
--   proximamente  ficha visible con etiqueta "Próximamente", sin "¡Me interesa!"; en tienda y categorías.
--   descontinuado ficha visible con etiqueta "Descontinuado"; fuera de tienda y categorías; sigue en el sitemap.
--
-- Regla única: borrador ⇔ published_at es null. published_at se fija la primera vez que el producto pasa a un
-- estado visible y ya no se puede borrar; desde ahí no vuelve a borrador y el slug queda bloqueado.
-- price: MXN, opcional, solo para el panel. anon no puede leer esa columna (privilegios por columna).

alter table public.products
  add column status text not null default 'borrador'
    check (status in ('borrador', 'publicado', 'oculto', 'proximamente', 'descontinuado')),
  add column price numeric(12, 2) check (price >= 0);

-- Rellenar status no es una modificación del contenido: sin el trigger de updated_at (si no, todas las fichas
-- cambiarían su fecha de modificación en el sitemap y og:updated_time).
alter table public.products disable trigger products_touch;
update public.products
set status = case when published then 'publicado' when published_at is null then 'borrador' else 'oculto' end;
alter table public.products enable trigger products_touch;

-- Primero el trigger nuevo (el viejo usa la columna published).
create or replace function public.products_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status in ('publicado', 'proximamente', 'descontinuado') and new.published_at is null then
    new.published_at := now();
  end if;
  if tg_op = 'UPDATE' and old.published_at is not null and new.published_at is null then
    raise exception 'La fecha de primera publicación no se puede borrar.' using errcode = 'check_violation';
  end if;
  if new.status = 'borrador' and new.published_at is not null then
    raise exception 'Un producto que ya se publicó no puede volver a borrador.' using errcode = 'check_violation';
  end if;
  if new.status = 'oculto' and new.published_at is null then
    raise exception 'Solo se puede ocultar un producto que ya se publicó.' using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and new.slug <> old.slug and old.published_at is not null then
    raise exception 'El slug de un producto ya publicado no se puede cambiar (%).', old.slug
      using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke execute on function public.products_guard() from public, anon, authenticated;

alter table public.products
  add constraint products_status_published_at_check check ((status = 'borrador') = (published_at is null));

-- Lectura pública: solo estados visibles.
drop policy products_select_anon on public.products;
drop policy products_select_auth on public.products;
create policy products_select_anon on public.products
  for select to anon
  using (status in ('publicado', 'proximamente', 'descontinuado'));
create policy products_select_auth on public.products
  for select to authenticated
  using (
    status in ('publicado', 'proximamente', 'descontinuado')
    or exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
  );

drop index public.products_published_sort_idx;
alter table public.products drop column published;
create index products_status_sort_idx on public.products (status, sort_order);

-- TRANSITORIO: el deploy que ya está en producción (código de Fase C) filtra por published. Se deja como columna
-- calculada de solo lectura para no romper su revalidación mientras se despliega este cambio. Quitarla con una
-- migración posterior cuando producción ya use status.
alter table public.products
  add column published boolean generated always as (status in ('publicado', 'proximamente', 'descontinuado')) stored;

-- price: anon lee todas las columnas MENOS price. (Si se agrega una columna nueva que el sitio necesite,
-- hay que darle SELECT a anon explícitamente.) authenticated conserva la tabla completa: solo hay cuentas de admin.
revoke select on public.products from anon;
grant select (
  id, slug, name, short_description, description, primary_category_id, seo_title, seo_description, og_image,
  status, sort_order, published_at, created_at, updated_at, published
) on public.products to anon;
