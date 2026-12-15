import { Heading } from "./Heading";
import styles from "./Steps.module.css";

/** Proceso en pasos numerados. */
export function Steps({ items }: { items: { title: string; text: string }[] }) {
  return (
    <ol className={styles.steps}>
      {items.map((s, i) => (
        <li key={s.title} className={styles.step}>
          <span className={styles.number} aria-hidden="true">
            {i + 1}
          </span>
          <div className={styles.body}>
            <Heading as="h3" size="h4">
              {s.title}
            </Heading>
            <p>{s.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
