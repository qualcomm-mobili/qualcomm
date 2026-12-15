import { Heading } from "./Heading";
import styles from "./Feature.module.css";

/** Argumentos con título y texto, separados por una línea. */
export function FeatureGrid({ items }: { items: { title: string; text: string }[] }) {
  return (
    <ul className={styles.features}>
      {items.map((f) => (
        <li key={f.title} className={styles.feature}>
          <Heading as="h3" size="h4">
            {f.title}
          </Heading>
          <p>{f.text}</p>
        </li>
      ))}
    </ul>
  );
}

/** Datos de prueba (cifra o palabra grande + explicación). */
export function StatList({ items }: { items: { value: string; label: string }[] }) {
  return (
    <dl className={styles.stats}>
      {items.map((s) => (
        <div key={s.value} className={styles.stat}>
          <dt>{s.value}</dt>
          <dd>{s.label}</dd>
        </div>
      ))}
    </dl>
  );
}
