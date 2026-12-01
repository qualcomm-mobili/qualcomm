"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import { logout, refreshSite } from "@/lib/admin/actions";
import type { ActionResult } from "@/lib/admin/errors";
import { ConfirmDialog } from "../Dialog";
import { Toast } from "../Toast";
import { panelPath } from "@/lib/admin/paths";
import { BrandLogo } from "../BrandLogo";
import styles from "./admin.module.css";

const items = [
  { href: panelPath("productos/"), label: "Productos" },
  { href: panelPath("categorias/"), label: "Categorías" },
  { href: panelPath("ayuda/"), label: "Ayuda" },
  { href: panelPath("cuenta/"), label: "Mi cuenta" },
];

const REFRESH_TIP = "Úsalo si cambiaste algo fuera del panel (por ejemplo, directo en Supabase) y no se ve en el sitio. Lo que guardas en el panel ya se actualiza solo.";

export function AdminSidebar({ email }: { email: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [toast, setToast] = useState<ActionResult | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const closeToast = useCallback(() => setToast(null), []);
  const [lastPath, setLastPath] = useState(pathname);
  // Al navegar se cierra el cajón (celular).
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {/* Barra de celular: botón de menú + logo. En escritorio no se muestra. */}
      <div className={styles.mobileBar}>
        <button type="button" className={styles.menuButton} aria-expanded={open} aria-controls="panel-menu" aria-label="Abrir menú" onClick={() => setOpen(true)}>
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
            <path d="M3 6h16M3 11h16M3 16h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
        <Link href={panelPath("productos/")} className={styles.brand} aria-label="Productos">
          <BrandLogo width={104} />
        </Link>
      </div>

      {open && <div className={styles.backdrop} onClick={() => setOpen(false)} aria-hidden="true" />}

      <aside id="panel-menu" className={styles.sidebar} data-open={open || undefined} aria-label="Menú del panel">
        <div className={styles.sidebarTop}>
          <Link href={panelPath("productos/")} className={styles.brand} aria-label="Productos">
            <BrandLogo width={120} />
          </Link>
          <button type="button" className={styles.closeMenu} aria-label="Cerrar menú" onClick={() => setOpen(false)}>
            ×
          </button>
        </div>
        <nav className={styles.nav} aria-label="Secciones del panel">
          {items.map((i) => (
            <Link key={i.href} href={i.href} className={styles.navLink} aria-current={pathname.startsWith(i.href) ? "page" : undefined}>
              {i.label}
            </Link>
          ))}
        </nav>
        <div className={styles.sidebarBottom}>
          <button type="button" className={styles.refresh} title={REFRESH_TIP} aria-describedby="refresh-tip" onClick={() => setConfirming(true)} disabled={refreshing}>
            {refreshing ? "Actualizando…" : "Actualizar sitio"}
          </button>
          <span id="refresh-tip" className={styles.srOnly}>
            {REFRESH_TIP}
          </span>
          <span className={styles.email} title={email}>
            {email}
          </span>
          <form action={logout}>
            <button type="submit" className={styles.logout}>
              Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      <ConfirmDialog
        open={confirming}
        title="¿Actualizar el sitio?"
        confirmLabel="Actualizar"
        pending={refreshing}
        onCancel={() => setConfirming(false)}
        onConfirm={() =>
          startRefresh(async () => {
            let result: ActionResult;
            try {
              result = await refreshSite();
            } catch {
              result = { ok: false, message: "No se pudo actualizar. Revisa tu conexión e inténtalo de nuevo." };
            }
            setConfirming(false);
            setToast(result);
          })
        }
      >
        <p>Vuelve a generar todas las páginas con los datos actuales. {REFRESH_TIP}</p>
      </ConfirmDialog>
      <Toast message={toast?.message ?? null} tone={toast?.ok === false ? "error" : "success"} onClose={closeToast} />
    </>
  );
}
