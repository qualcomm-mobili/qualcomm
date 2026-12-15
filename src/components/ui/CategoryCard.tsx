import Link from "next/link";
import { Img } from "../Img";
import { Icon } from "./Icon";
import styles from "./CategoryCard.module.css";

export type CategoryTile = { label: string; href: string; image: string };

/** Mosaico de categoría: foto y nombre; toda la tarjeta es el enlace. */
export function CategoryCard({ label, href, image, sizes }: CategoryTile & { sizes: string }) {
  return (
    <Link href={href} className={styles.card}>
      <span className={styles.media}>
        <Img src={image} fill sizes={sizes} />
      </span>
      <span className={styles.label}>
        {label}
        <Icon name="arrowRight" />
      </span>
    </Link>
  );
}

/** Cuadrícula de categorías: 2 columnas en móvil y 3 desde tablet. */
export function CategoryGrid({ items }: { items: CategoryTile[] }) {
  return (
    <ul className={styles.grid}>
      {items.map((c) => (
        <li key={c.href}>
          <CategoryCard {...c} sizes="(max-width: 767px) 45vw, (max-width: 1408px) 30vw, 410px" />
        </li>
      ))}
    </ul>
  );
}
