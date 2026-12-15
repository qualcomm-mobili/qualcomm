import Link from "next/link";
import site from "@/content/site.json";
import { BrandLogo } from "./BrandLogo";
import { ContactInfo } from "./ContactInfo";
import { Container } from "./Container";
import { CurrentYear } from "./CurrentYear";
import { Heading } from "./Heading";
import { LinkButton } from "./LinkButton";
import { NavLink, type NavItem } from "./NavLink";
import styles from "./SiteFooter.module.css";

/** Footer global oscuro: llamada a la acción, datos de la marca, columnas de enlaces y copyright. */
export function SiteFooter() {
  const { cta, columns } = site.footer;
  const groups: { title: string; links: NavItem[] }[] = [
    { title: site.navigation.catalog.label, links: [...site.navigation.catalog.categories, { label: "Todos los productos", href: "/tienda/" }] },
    ...columns,
  ];
  return (
    <footer className={`qc-inverse ${styles.footer}`}>
      <Container>
        <div className={styles.cta}>
          <Heading className={styles.ctaTitle}>{cta.title}</Heading>
          <div className={styles.ctaBody}>
            <p>{cta.text}</p>
            <div className={styles.buttons}>
              <LinkButton href={cta.primary.href} size="lg">
                {cta.primary.label}
              </LinkButton>
              <LinkButton href={cta.secondary.href} size="lg" variant="secondary">
                {cta.secondary.label}
              </LinkButton>
            </div>
          </div>
        </div>

        <div className={styles.main}>
          <div className={styles.brand}>
            <Link href="/" aria-label="Qualcomm, inicio" className={styles.logo}>
              <BrandLogo width={200} />
            </Link>
            <ContactInfo />
            <ul className={styles.socials}>
              {site.socials.map((s) => (
                <li key={s.href}>
                  <a href={s.href} target="_blank" rel="noopener nofollow">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          {groups.map((g) => (
            <nav key={g.title} aria-label={g.title}>
              <p className={styles.groupTitle}>{g.title}</p>
              <ul>
                {g.links.map((l) => (
                  <li key={l.href}>
                    <NavLink item={l} className={styles.link} />
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <p className={styles.copyright}>
          © <CurrentYear built={new Date().getFullYear()} /> {site.titleSuffix}
        </p>
      </Container>
    </footer>
  );
}
