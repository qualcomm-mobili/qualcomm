import Link from "next/link";
import { Icon } from "./Icon";
import styles from "./Faq.module.css";

export type FaqItem = { question: string; answer: string; link?: { label: string; href: string; external?: boolean } };

/** Preguntas frecuentes con <details>/<summary> nativos (teclado y lectores de pantalla sin JavaScript). */
export function Faq({ items }: { items: FaqItem[] }) {
  return (
    <div className={styles.list}>
      {items.map(({ question, answer, link }) => (
        <details key={question} className={styles.item}>
          <summary className={styles.question}>
            {question}
            <Icon name="chevronDown" className={styles.icon} />
          </summary>
          <p className={styles.answer}>
            {answer}{" "}
            {link &&
              (link.external ? (
                <a href={link.href} target="_blank" rel="noopener">
                  {link.label}
                </a>
              ) : (
                <Link href={link.href}>{link.label}</Link>
              ))}
          </p>
        </details>
      ))}
    </div>
  );
}
