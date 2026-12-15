"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import site from "@/content/site.json";
import { BrandLogo } from "./BrandLogo";
import { LinkButton } from "./LinkButton";
import { MegaMenu } from "./MegaMenu";
import { MobileMenu } from "./MobileMenu";
import { NavLink, trimSlash } from "./NavLink";
import styles from "./SiteHeader.module.css";

const { catalog, links, cta } = site.navigation;
const CATALOG_PATHS = ["/catalogo", "/tienda", "/producto/", "/categoria-producto/", ...catalog.categories.map((c) => trimSlash(c.href))];

const subscribeScroll = (onChange: () => void) => {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
};

/**
 * Header global fijo. En la Home empieza transparente sobre el hero oscuro y pasa a sólido al hacer scroll o al abrir
 * el mega menú. Desde 1025 px: navegación en una fila; antes: botón "Cotizar" compacto y menú a pantalla completa.
 */
export function SiteHeader() {
  const pathname = usePathname() ?? "";
  const scrolled = useSyncExternalStore(subscribeScroll, () => window.scrollY > 8, () => false);
  const [megaOpen, setMegaOpen] = useState(false);
  const transparent = trimSlash(pathname) === "" && !scrolled && !megaOpen;
  const inCatalog = CATALOG_PATHS.some((p) => pathname.startsWith(p));

  return (
    <header className={`${styles.header} ${transparent ? `qc-inverse ${styles.transparent}` : ""} ${scrolled || megaOpen ? styles.raised : ""}`}>
      <a href="#contenido" className={styles.skip}>
        Saltar al contenido
      </a>
      <div className={styles.inner}>
        <Link href="/" className={styles.logo} aria-label="Qualcomm, inicio">
          <BrandLogo width={168} />
        </Link>

        <nav className={styles.nav} aria-label="Principal">
          <ul className={styles.links}>
            <li>
              <MegaMenu catalog={catalog} pathname={pathname} active={inCatalog} open={megaOpen} onOpenChange={setMegaOpen} className={styles.link} />
            </li>
            {links.map((item) => (
              <li key={item.href}>
                <NavLink item={item} pathname={pathname} className={styles.link} />
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.actions}>
          <LinkButton href={cta.href} size="sm" className={styles.cta} aria-current={trimSlash(pathname) === trimSlash(cta.href) ? "page" : undefined}>
            {cta.label}
          </LinkButton>
          <MobileMenu pathname={pathname} inCatalog={inCatalog} className={styles.toggle} />
        </div>
      </div>
    </header>
  );
}
