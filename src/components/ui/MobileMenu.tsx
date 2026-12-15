"use client";

import { useEffect, useRef, useState } from "react";
import site from "@/content/site.json";
import { BrandLogo } from "./BrandLogo";
import { Icon } from "./Icon";
import { LinkButton } from "./LinkButton";
import { NavLink } from "./NavLink";
import styles from "./MobileMenu.module.css";

const { catalog, links, cta } = site.navigation;

/**
 * Menú de móvil y tablet: panel oscuro a pantalla completa sobre <dialog> nativo (foco atrapado y devuelto, Esc
 * cierra). Los mismos enlaces que el header; Catálogo es un acordeón.
 */
export function MobileMenu({ pathname, inCatalog, className }: { pathname: string; inCatalog: boolean; className: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    const desktop = window.matchMedia("(min-width: 1025px)");
    const close = () => ref.current?.close();
    desktop.addEventListener("change", close);
    return () => {
      root.style.overflow = previous;
      desktop.removeEventListener("change", close);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={`${styles.icon} ${className}`}
        aria-label="Abrir menú"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          ref.current?.showModal();
          setOpen(true);
        }}
      >
        <Icon name="menu" size={26} />
      </button>
      <dialog
        ref={ref}
        className={`qc-inverse ${styles.panel}`}
        aria-label="Menú"
        onClose={() => setOpen(false)}
        onClick={(e) => (e.target as Element).closest("a") && ref.current?.close()}
      >
        <div className={styles.bar}>
          <BrandLogo width={150} />
          <button type="button" className={styles.icon} aria-label="Cerrar menú" onClick={() => ref.current?.close()}>
            <Icon name="close" size={26} />
          </button>
        </div>
        <nav aria-label="Menú" className={styles.nav}>
          <ul>
            <li className={styles.item}>
              <details open={inCatalog}>
                <summary className={styles.link}>
                  {catalog.label}
                  <Icon name="chevronDown" className={styles.chevron} />
                </summary>
                <ul className={styles.sub}>
                  {[...catalog.categories, ...catalog.links].map((l) => (
                    <li key={l.href}>
                      <NavLink item={l} pathname={pathname} className={styles.subLink} />
                    </li>
                  ))}
                </ul>
              </details>
            </li>
            {links.map((l) => (
              <li key={l.href} className={styles.item}>
                <NavLink item={l} pathname={pathname} className={styles.link} />
              </li>
            ))}
          </ul>
          <LinkButton href={cta.href} size="lg" className={styles.cta}>
            {cta.label}
          </LinkButton>
        </nav>
      </dialog>
    </>
  );
}
