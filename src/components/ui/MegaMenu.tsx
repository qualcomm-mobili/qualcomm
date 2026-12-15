"use client";

import Image from "next/image";
import { useEffect, useRef, type KeyboardEvent } from "react";
import type { CategoryTile } from "./CategoryCard";
import { Icon } from "./Icon";
import { NavLink, type NavItem } from "./NavLink";
import styles from "./MegaMenu.module.css";

type Props = {
  catalog: { label: string; categories: CategoryTile[]; links: NavItem[] };
  pathname: string;
  /** La página actual es del catálogo. */
  active: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Clase del enlace del header (para el botón). */
  className: string;
};

/**
 * Desplegable de Catálogo. Botón con aria-expanded (Enter/Espacio lo abre); abierto, Tab recorre solo el botón y el
 * panel; Esc cierra y devuelve el foco; también cierra al elegir un enlace o al hacer clic fuera.
 */
export function MegaMenu({ catalog, pathname, active, open, onOpenChange, className }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) onOpenChange(false);
    };
    // Al pasar a tablet el botón desaparece: no dejar el panel abierto detrás.
    const desktop = window.matchMedia("(min-width: 1025px)");
    const onResize = () => onOpenChange(false);
    document.addEventListener("pointerdown", onPointer);
    desktop.addEventListener("change", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      desktop.removeEventListener("change", onResize);
    };
  }, [open, onOpenChange]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === "Escape") {
      onOpenChange(false);
      trigger.current?.focus();
    }
    if (e.key === "Tab") {
      const items = [...root.current!.querySelectorAll<HTMLElement>("button, a[href]")];
      const edge = e.shiftKey ? items[0] : items.at(-1);
      if (document.activeElement === edge) {
        e.preventDefault();
        (e.shiftKey ? items.at(-1) : items[0])?.focus();
      }
    }
  };

  return (
    <div ref={root} onKeyDown={onKeyDown}>
      <button
        ref={trigger}
        type="button"
        className={className}
        aria-expanded={open}
        aria-controls="menu-catalogo"
        aria-current={active ? "true" : undefined}
        onClick={() => onOpenChange(!open)}
      >
        {catalog.label}
        <Icon name="chevronDown" size={16} className={`${styles.chevron} ${open ? styles.up : ""}`} />
      </button>
      <div id="menu-catalogo" hidden={!open} className={styles.panel}>
        {open && (
          <div className={styles.inner} onClick={(e) => (e.target as Element).closest("a") && onOpenChange(false)}>
            <ul className={styles.categories}>
              {catalog.categories.map((c) => (
                <li key={c.href}>
                  <NavLink item={c} pathname={pathname} className={styles.category}>
                    <span className={styles.thumb}>
                      <Image src={c.image} alt="" fill sizes="88px" />
                    </span>
                    {c.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <ul className={styles.links}>
              {catalog.links.map((l) => (
                <li key={l.href}>
                  <NavLink item={l} pathname={pathname} className={styles.more} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
