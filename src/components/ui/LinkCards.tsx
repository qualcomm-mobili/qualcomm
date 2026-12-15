import { Heading } from "./Heading";
import { LinkButton } from "./LinkButton";
import styles from "./LinkCards.module.css";

type Item = { title: string; text: string; link: { label: string; href: string; external?: boolean } };

/** Tres accesos con título, texto y enlace. */
export function LinkCards({ items }: { items: Item[] }) {
  return (
    <ul className={styles.grid}>
      {items.map(({ title, text, link }) => (
        <li key={title} className={styles.card}>
          <Heading as="h3" size="h4">
            {title}
          </Heading>
          <p>{text}</p>
          <LinkButton href={link.href} variant="text" external={link.external}>
            {link.label}
          </LinkButton>
        </li>
      ))}
    </ul>
  );
}
