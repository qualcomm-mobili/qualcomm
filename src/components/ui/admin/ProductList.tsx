"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { moveProduct, setPublished, type MoveTo } from "@/lib/admin/actions";
import type { ActionResult } from "@/lib/admin/errors";
import type { AdminProductRow } from "@/lib/admin/data";
import { Badge } from "../Badge";
import { Button } from "../Button";
import { control } from "../Field";
import { Toast } from "../Toast";
import styles from "./admin.module.css";
import { panelPath } from "@/lib/admin/paths";

export type ListFilters = { q: string; categoria: string; estado: string };
type Option = { id: number; label: string; depth: number };

type Props = {
  rows: (AdminProductRow & { categoryLabel: string })[];
  total: number;
  categoryOptions: Option[];
  filters: ListFilters;
  notice?: string | null;
};

/** Flecha (y raya de tope para inicio/final), en un SVG de 16 px que hereda el color. */
const arrow = (down: boolean, edge: boolean) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={down ? { transform: "rotate(180deg)" } : undefined}>
    {edge && <path d="M3 2.5h10" />}
    <path d={edge ? "M8 14V6M4.5 9.5 8 6l3.5 3.5" : "M8 14V3M4.5 6.5 8 3l3.5 3.5"} />
  </svg>
);

const MOVES: { to: MoveTo; label: string; icon: React.ReactNode }[] = [
  { to: "top", label: "Mover al inicio", icon: arrow(false, true) },
  { to: "up", label: "Subir", icon: arrow(false, false) },
  { to: "down", label: "Bajar", icon: arrow(true, false) },
  { to: "bottom", label: "Mover al final", icon: arrow(true, true) },
];

/** Lista de productos: filtros (en la URL), publicar/ocultar rápido y orden de la tienda. */
export function ProductList({ rows, total, categoryOptions, filters, notice }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement>(null);
  const [toast, setToast] = useState<ActionResult | null>(notice ? { ok: true, message: notice } : null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const filtered = !!(filters.q || filters.categoria || filters.estado);
  const closeToast = useCallback(() => setToast(null), []);

  const run = (key: string, fn: () => Promise<ActionResult>) => {
    setBusy(key);
    startTransition(async () => {
      try {
        setToast(await fn());
      } catch {
        setToast({ ok: false, message: "No se pudo completar la acción. Revisa tu conexión e inténtalo de nuevo." });
      } finally {
        setBusy(null);
      }
    });
  };

  const applyFilters = () => {
    const data = new FormData(formRef.current!);
    const params = new URLSearchParams();
    for (const k of ["q", "categoria", "estado"]) {
      const v = String(data.get(k) ?? "").trim();
      if (v) params.set(k, v);
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };

  return (
    <>
      <form
        key={`${filters.q}|${filters.categoria}|${filters.estado}`}
        ref={formRef}
        className={styles.filters}
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          applyFilters();
        }}
      >
        <label className={styles.filterSearch}>
          <span className={styles.srOnly}>Buscar por nombre</span>
          <input name="q" type="search" placeholder="Buscar por nombre…" defaultValue={filters.q} className={control} />
        </label>
        <label>
          <span className={styles.srOnly}>Categoría</span>
          <select name="categoria" defaultValue={filters.categoria} className={control} onChange={applyFilters}>
            <option value="">Todas las categorías</option>
            {categoryOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.depth ? `— ${o.label}` : o.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={styles.srOnly}>Estado</span>
          <select name="estado" defaultValue={filters.estado} className={control} onChange={applyFilters}>
            <option value="">Publicados y ocultos</option>
            <option value="publicado">Solo publicados</option>
            <option value="oculto">Solo ocultos</option>
          </select>
        </label>
        <Button type="submit" variant="secondary">
          Buscar
        </Button>
        {filtered && (
          <Link href={pathname} className={styles.textLink}>
            Quitar filtros
          </Link>
        )}
      </form>

      <p className={styles.listMeta}>
        {filtered ? `${rows.length} de ${total} productos` : `${total} productos`} · en el orden de la tienda
        {filtered && <> · Para cambiar el orden, quita los filtros.</>}
      </p>

      {rows.length === 0 ? (
        <p className={styles.empty}>No hay productos con esos filtros.</p>
      ) : (
        <ol className={styles.list}>
          {rows.map((p, i) => (
            <li key={p.id} className={styles.row} aria-busy={busy?.endsWith(`:${p.id}`) || undefined}>
              <div className={styles.thumb}>
                {p.thumb ? <Image src={p.thumb.src} alt="" width={p.thumb.width} height={p.thumb.height} sizes="64px" /> : <span>Sin foto</span>}
              </div>
              <div className={styles.rowMain}>
                <Link href={panelPath(`productos/${p.id}/`)} className={styles.rowTitle}>
                  {p.name}
                </Link>
                <span className={styles.rowSub}>{p.categoryLabel || "Sin categoría"}</span>
              </div>
              <div className={styles.rowStatus}>
                <Badge tone={p.published ? "success" : "neutral"}>{p.published ? "Publicado" : "Oculto"}</Badge>
              </div>
              <div className={styles.rowActions}>
                <Button
                  size="sm"
                  variant="secondary"
                  pending={busy === `pub:${p.id}`}
                  disabled={!!busy}
                  onClick={() => run(`pub:${p.id}`, () => setPublished(p.id, !p.published))}
                >
                  {p.published ? "Ocultar" : "Publicar"}
                </Button>
                {!filtered && (
                  <span className={styles.moves} role="group" aria-label={`Orden de ${p.name}`}>
                    {MOVES.map((m) => {
                      const atEdge = (m.to === "top" || m.to === "up") ? i === 0 : i === rows.length - 1;
                      return (
                        <button
                          key={m.to}
                          type="button"
                          className={styles.moveButton}
                          title={m.label}
                          aria-label={`${m.label}: ${p.name}`}
                          disabled={atEdge || !!busy}
                          onClick={() => run(`${m.to}:${p.id}`, () => moveProduct(p.id, m.to))}
                        >
                          {busy === `${m.to}:${p.id}` ? "…" : m.icon}
                        </button>
                      );
                    })}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
      <Toast message={toast?.message ?? null} tone={toast?.ok === false ? "error" : "success"} onClose={closeToast} />
    </>
  );
}
