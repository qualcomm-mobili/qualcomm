import Link from "next/link";
import type { ReactNode } from "react";
import { isContactHref } from "@/lib/contact";

export type NavItem = { label: string; href: string; external?: boolean };

/** Enlace de navegación: interno con el router; externo o PDF en otra pestaña; /?contacto abre ContactModal. */
export function NavLink({ item, pathname, className, children }: { item: NavItem; pathname?: string; className?: string; children?: ReactNode }) {
  if (item.external)
    return (
      <a href={item.href} target="_blank" rel="noopener" className={className}>
        {children ?? item.label}
      </a>
    );
  if (isContactHref(item.href))
    return (
      <a href={item.href} className={className}>
        {children ?? item.label}
      </a>
    );
  const current = pathname !== undefined && trimSlash(item.href) === trimSlash(pathname);
  return (
    <Link href={item.href} className={className} aria-current={current ? "page" : undefined}>
      {children ?? item.label}
    </Link>
  );
}

/** "/empresas/" y "/empresas" son la misma página ("/" → ""). */
export const trimSlash = (path: string) => path.replace(/\/+$/, "");
