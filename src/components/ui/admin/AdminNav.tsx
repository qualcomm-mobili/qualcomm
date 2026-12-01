"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./admin.module.css";
import { panelPath } from "@/lib/admin/paths";

const items = [
  { href: panelPath("productos/"), label: "Productos" },
  { href: panelPath("categorias/"), label: "Categorías" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className={styles.nav} aria-label="Secciones del panel">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className={styles.navLink} aria-current={pathname.startsWith(i.href) ? "page" : undefined}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
