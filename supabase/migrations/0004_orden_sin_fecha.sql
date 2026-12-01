-- Reordenar productos desde el panel (sort_order) no es modificar su contenido: no debe mover updated_at
-- (= "modified" en el sitemap, og:updated_time y el JSON-LD). Mismo trigger que en 0001, ignorando sort_order.
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.updated_at is distinct from old.updated_at then
    return new;
  end if;
  new.updated_at := old.updated_at;
  if (to_jsonb(new) - 'updated_at' - 'sort_order') is distinct from (to_jsonb(old) - 'updated_at' - 'sort_order') then
    new.updated_at := now();
  end if;
  return new;
end $$;

revoke execute on function public.touch_updated_at() from public, anon, authenticated;
