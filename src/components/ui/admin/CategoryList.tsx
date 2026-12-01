"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useState } from "react";
import site from "@/content/site.json";
import { deleteCategory } from "@/lib/admin/actions";
import type { ActionResult } from "@/lib/admin/errors";
import type { AdminCategory } from "@/lib/admin/data";
import { canDeleteCategory } from "@/lib/admin/category-rules";
import { panelPath } from "@/lib/admin/paths";
import { ConfirmDialog } from "../Dialog";
import { Toast } from "../Toast";
import { TypeToDeleteDialog } from "./DeleteProductDialog";
import { ICONS } from "./icons";
import styles from "./admin.module.css";

const count = (n: number) => (n === 1 ? "1 producto" : `${n} productos`);

/** Lista de categorías en árbol (principal y sus subcategorías), con Ver, Copiar enlace, Editar y Borrar. */
export function CategoryList({ categories, notice }: { categories: AdminCategory[]; notice?: string | null }) {
  const [toast, setToast] = useState<ActionResult | null>(notice ? { ok: true, message: notice } : null);
  const [toDelete, setToDelete] = useState<AdminCategory | null>(null);
  const [blocked, setBlocked] = useState<AdminCategory | null>(null);
  const closeToast = useCallback(() => setToast(null), []);
  const mains = categories.filter((c) => c.parentId === null);

  const copy = async (href: string) => {
    const url = new URL(href, site.url).toString();
    try {
      await navigator.clipboard.writeText(url);
      setToast({ ok: true, message: "Enlace copiado" });
    } catch {
      setToast({ ok: false, message: `No se pudo copiar. El enlace es: ${url}` });
    }
  };

  const row = (c: AdminCategory, sub: boolean) => (
    <li key={c.id} className={`${styles.row} ${sub ? styles.subRow : ""}`}>
      <div className={styles.thumb} data-empty={!c.tileImage || undefined}>{c.tileImage ? <Image src={c.tileImage} alt="" width={80} height={60} sizes="40px" /> : <span aria-hidden="true" />}</div>
      <div className={styles.rowMain}>
        <Link href={panelPath(`categorias/${c.id}/`)} className={styles.rowTitle}>
          {c.name}
        </Link>
        <span className={styles.rowSub}>
          {c.href} · {count(c.productCount)}
          {sub && !c.tileImage && c.hasArchive && " · sin imagen de mosaico"}
        </span>
      </div>
      <div className={styles.rowIcons}>
        <a href={c.href} target="_blank" rel="noreferrer" className={styles.iconButton} data-tip="Ver en el sitio" aria-label={`Ver ${c.name} en el sitio (pestaña nueva)`}>
          {ICONS.view}
        </a>
        <button type="button" className={styles.iconButton} data-tip="Copiar enlace" aria-label={`Copiar enlace de ${c.name}`} onClick={() => copy(c.href)}>
          {ICONS.link}
        </button>
        <Link href={panelPath(`categorias/${c.id}/`)} className={styles.iconButton} data-tip="Editar" aria-label={`Editar ${c.name}`}>
          {ICONS.edit}
        </Link>
        {canDeleteCategory(c) ? (
          <button
            type="button"
            className={`${styles.iconButton} ${styles.iconDanger}`}
            data-tip={c.productCount ? `Tiene ${count(c.productCount)}: muévelos primero` : "Borrar"}
            aria-label={`Borrar ${c.name}`}
            onClick={() => (c.productCount ? setBlocked(c) : setToDelete(c))}
          >
            {ICONS.trash}
          </button>
        ) : (
          <span className={styles.iconSpacer} aria-hidden="true" />
        )}
      </div>
    </li>
  );

  return (
    <>
      <ol className={styles.list}>
        {mains.map((m) => [row(m, false), ...categories.filter((c) => c.parentId === m.id).map((c) => row(c, true))])}
      </ol>
      <ConfirmDialog open={!!blocked} title="Todavía tiene productos" confirmLabel="Entendido" onCancel={() => setBlocked(null)} onConfirm={() => setBlocked(null)}>
        {blocked && (
          <p>
            «{blocked.name}» tiene {count(blocked.productCount)}. Muévelos a otra categoría (desde cada producto) antes de borrarla.
          </p>
        )}
      </ConfirmDialog>
      <TypeToDeleteDialog
        name={toDelete?.name ?? null}
        onClose={() => setToDelete(null)}
        onDelete={() => deleteCategory(toDelete!.id)}
        onDone={setToast}
        warning={
          toDelete && (
            <p>
              <strong>Su página dejará de existir:</strong> <code>{toDelete.href}</code> dará “página no encontrada” y sale del sitemap y del mosaico de
              su página principal.
            </p>
          )
        }
      />
      <Toast message={toast?.message ?? null} tone={toast?.ok === false ? "error" : "success"} onClose={closeToast} />
    </>
  );
}
