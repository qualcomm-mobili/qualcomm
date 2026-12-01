"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import site from "@/content/site.json";
import { setStatus } from "@/lib/admin/actions";
import type { ActionResult } from "@/lib/admin/errors";
import type { AdminProductRow } from "@/lib/admin/data";
import { panelPath } from "@/lib/admin/paths";
import { STATUS_INFO, STATUS_ORDER, allowedStatuses, statusBlockReason } from "@/lib/admin/status";
import { isVisibleStatus, type ProductStatus } from "@/lib/product-status";
import { Button } from "../Button";
import { control } from "../Field";
import { Toast } from "../Toast";
import { DeleteProductDialog } from "./DeleteProductDialog";
import { StatusSelect } from "./StatusSelect";
import styles from "./admin.module.css";

export type ListFilters = { q: string; categoria: string; estado: string };
type Option = { id: number; label: string; depth: number };
type Row = AdminProductRow & { categoryLabel: string };

type Props = {
  rows: Row[];
  total: number;
  categoryOptions: Option[];
  filters: ListFilters;
  notice?: string | null;
};

const icon = (d: string) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const ICONS = {
  view: icon("M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8ZM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z"),
  link: icon("M6.5 9.5a3 3 0 0 0 4.2 0l2.3-2.3a3 3 0 0 0-4.2-4.2l-.9.9M9.5 6.5a3 3 0 0 0-4.2 0L3 8.8A3 3 0 0 0 7.2 13l.9-.9"),
  edit: icon("M10.5 2.5l3 3L6 13H3v-3l7.5-7.5Z"),
  trash: icon("M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.8 6.5v4.5M9.2 6.5v4.5"),
};

const publicUrl = (slug: string) => new URL(`/producto/${slug}/`, site.url).toString();

/** Lista de productos: filtros (en la URL), estado al instante y acciones por fila. En el orden de la tienda. */
export function ProductList({ rows, total, categoryOptions, filters, notice }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement>(null);
  const [toast, setToast] = useState<ActionResult | null>(notice ? { ok: true, message: notice } : null);
  const [busy, setBusy] = useState<number | null>(null);
  const [toDelete, setToDelete] = useState<Row | null>(null);
  // Estado ya confirmado por el servidor, mientras llega la lista actualizada (evita ver el estado anterior).
  const [confirmed, setConfirmed] = useState<Record<number, ProductStatus>>({});
  const [, startTransition] = useTransition();
  const filtered = !!(filters.q || filters.categoria || filters.estado);
  const closeToast = useCallback(() => setToast(null), []);

  const changeStatus = (id: number, status: ProductStatus) => {
    setBusy(id);
    startTransition(async () => {
      try {
        const result = await setStatus(id, status);
        if (result.ok) setConfirmed((c) => ({ ...c, [id]: status }));
        setToast(result);
      } catch {
        setToast({ ok: false, message: "No se pudo cambiar el estado. Revisa tu conexión e inténtalo de nuevo." });
      } finally {
        setBusy(null);
      }
    });
  };

  const copyLink = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(publicUrl(slug));
      setToast({ ok: true, message: "Enlace copiado" });
    } catch {
      setToast({ ok: false, message: `No se pudo copiar. El enlace es: ${publicUrl(slug)}` });
    }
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
            <option value="">Todos los estados</option>
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS_INFO[s].label}
              </option>
            ))}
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

      <p className={styles.listMeta}>{filtered ? `${rows.length} de ${total} productos` : `${total} productos`} · en el orden de la tienda</p>

      {rows.length === 0 ? (
        <p className={styles.empty}>No hay productos con esos filtros.</p>
      ) : (
        <ol className={styles.list}>
          {rows.map((row) => {
            const p = confirmed[row.id] ? { ...row, status: confirmed[row.id], publishedAt: row.publishedAt ?? (isVisibleStatus(confirmed[row.id]) ? "ahora" : null) } : row;
            const visible = isVisibleStatus(p.status);
            const blocked = Object.fromEntries(
              STATUS_ORDER.map((s) => [s, statusBlockReason(s, p.photoCount > 0)]).filter(([, r]) => r),
            ) as Partial<Record<ProductStatus, string>>;
            return (
              <li key={p.id} className={styles.row} aria-busy={busy === p.id || undefined}>
                <div className={styles.thumb}>
                  {p.thumb ? <Image src={p.thumb.src} alt="" width={p.thumb.width} height={p.thumb.height} sizes="40px" /> : <span>Sin foto</span>}
                </div>
                <div className={styles.rowMain}>
                  <Link href={panelPath(`productos/${p.id}/`)} className={styles.rowTitle}>
                    {p.name}
                  </Link>
                  <span className={styles.rowSub}>{p.categoryLabel || "Sin categoría"}</span>
                </div>
                <div className={styles.rowStatus}>
                  <StatusSelect
                    size="sm"
                    tipSide="left"
                    label={`Estado de ${p.name}`}
                    value={p.status}
                    options={allowedStatuses(p.publishedAt)}
                    blocked={blocked}
                    pending={busy === p.id}
                    disabled={busy !== null && busy !== p.id}
                    onChange={(s) => changeStatus(p.id, s)}
                  />
                </div>
                <div className={styles.rowIcons}>
                  {visible ? (
                    <a href={`/producto/${p.slug}/`} target="_blank" rel="noreferrer" className={styles.iconButton} data-tip="Ver en el sitio" aria-label={`Ver ${p.name} en el sitio (pestaña nueva)`}>
                      {ICONS.view}
                    </a>
                  ) : (
                    <span className={styles.iconButton} aria-disabled="true" data-tip={`No se ve en el sitio (${STATUS_INFO[p.status].label})`} aria-label={`${p.name} no se ve en el sitio`}>
                      {ICONS.view}
                    </span>
                  )}
                  <button type="button" className={styles.iconButton} data-tip="Copiar enlace" aria-label={`Copiar enlace de ${p.name}`} onClick={() => copyLink(p.slug)}>
                    {ICONS.link}
                  </button>
                  <Link href={panelPath(`productos/${p.id}/`)} className={styles.iconButton} data-tip="Editar" aria-label={`Editar ${p.name}`}>
                    {ICONS.edit}
                  </Link>
                  <button type="button" className={`${styles.iconButton} ${styles.iconDanger}`} data-tip="Borrar" aria-label={`Borrar ${p.name}`} onClick={() => setToDelete(p)}>
                    {ICONS.trash}
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <DeleteProductDialog product={toDelete} onClose={() => setToDelete(null)} onDone={setToast} />
      <Toast message={toast?.message ?? null} tone={toast?.ok === false ? "error" : "success"} onClose={closeToast} />
    </>
  );
}
