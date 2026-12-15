import { Img } from "../Img";
import { Heading } from "./Heading";
import { LinkButton } from "./LinkButton";
import styles from "./MediaPair.module.css";

type Item = { title: string; text: string; image: string; link: { label: string; href: string } };

/** Dos bloques grandes lado a lado con foto, título, texto y enlace (italiano / nacional). */
export function MediaPair({ items }: { items: Item[] }) {
  return (
    <div className={styles.pair}>
      {items.map((item) => (
        <article key={item.title} className={styles.block}>
          <div className={styles.media}>
            <Img src={item.image} fill sizes="(max-width: 767px) 90vw, (max-width: 1408px) 45vw, 620px" />
          </div>
          <Heading as="h3" size="h3">
            {item.title}
          </Heading>
          <p>{item.text}</p>
          <LinkButton href={item.link.href} variant="text">
            {item.link.label}
          </LinkButton>
        </article>
      ))}
    </div>
  );
}
