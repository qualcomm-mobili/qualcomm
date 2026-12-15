"use client";

import type { ReactNode } from "react";
import { setQueryParam, useQueryParam } from "@/lib/use-query-param";
import grid from "./ProductGrid.module.css";
import styles from "./ProductFilter.module.css";

export type FilterCategory = { slug: string; name: string; parent: string | null };
/** `card` llega ya pintada desde el servidor: aquí solo se decide si se muestra. */
export type FilterItem = { slug: string; categories: string[]; card: ReactNode };

/**
 * /tienda/: todos los productos con filtro por categoría, sin recargar. El estado vive en la URL (?categoria=slug),
 * así se puede compartir y funciona "atrás". El HTML del servidor siempre trae todos los productos.
 */
export function ProductFilter({ items, categories }: { items: FilterItem[]; categories: FilterCategory[] }) {
  const param = useQueryParam("categoria");
  const current = categories.find((c) => c.slug === param);
  const main = current?.parent ?? current?.slug ?? null;
  const subs = main ? categories.filter((c) => c.parent === main) : [];
  const shown = current ? items.filter((i) => i.categories.includes(current.slug)) : items;

  const chip = (label: string, slug: string | null, active: boolean) => (
    <li key={slug ?? "todas"}>
      <button type="button" className={styles.chip} aria-pressed={active} onClick={() => setQueryParam("categoria", slug)}>
        {label}
      </button>
    </li>
  );

  return (
    <>
      <div className={styles.filters} role="group" aria-label="Filtrar por categoría">
        <ul className={styles.chips}>
          {chip("Todos", null, !current)}
          {categories.filter((c) => !c.parent).map((c) => chip(c.name, c.slug, main === c.slug))}
        </ul>
        {subs.length > 0 && <ul className={`${styles.chips} ${styles.subs}`}>{subs.map((c) => chip(c.name, c.slug, current?.slug === c.slug))}</ul>}
      </div>
      <p className={styles.count} role="status">
        {shown.length === 1 ? "1 producto" : `${shown.length} productos`}
      </p>
      <ul className={grid.grid}>
        {shown.map((i) => (
          <li key={i.slug}>{i.card}</li>
        ))}
      </ul>
    </>
  );
}
