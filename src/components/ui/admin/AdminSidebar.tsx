"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { logout } from "@/lib/admin/actions";
import { panelPath } from "@/lib/admin/paths";
import { BrandLogo } from "../BrandLogo";
import styles from "./admin.module.css";

const items = [
  { href: panelPath("productos/"), label: "Productos" },
  { href: panelPath("categorias/"), label: "Categorías" },
];

export function AdminSidebar({ email }: { email: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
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
    </>
  );
}
