"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { control, Field } from "./Field";
import styles from "./CategorySearch.module.css";

type Item = { label: string; href: string };

const key = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/**
 * Buscador de categorías del 404. Empieza con las principales; las subcategorías se piden a /api/categorias/ al
 * enfocar el campo (así no viajan en el HTML de cada página).
 */
export function CategorySearch({ initial }: { initial: Item[] }) {
  const [items, setItems] = useState(initial);
  const [query, setQuery] = useState("");
  const asked = useRef(false);
  const results = items.filter((i) => key(i.label).includes(key(query.trim())));

  async function loadAll() {
    if (asked.current) return;
    asked.current = true;
    try {
      const res = await fetch("/api/categorias/");
      if (!res.ok) throw new Error(String(res.status));
      setItems(await res.json());
    } catch {
      asked.current = false; // se quedan las principales; se reintenta al volver a enfocar
    }
  }

  return (
    <div className={styles.search}>
      <Field label="Categoría" htmlFor="buscar-categoria">
        <input id="buscar-categoria" type="search" className={control} autoComplete="off" value={query} onFocus={loadAll} onChange={(e) => setQuery(e.target.value)} />
      </Field>
      <p className="visually-hidden" role="status">
        {results.length} categorías
      </p>
      {results.length ? (
        <ul className={styles.results}>
          {results.map((i) => (
            <li key={i.label}>
              <Link href={i.href}>{i.label}</Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>
          No hay categorías con ese nombre. Prueba en <Link href="/tienda/">todos los productos</Link>.
        </p>
      )}
    </div>
  );
}
