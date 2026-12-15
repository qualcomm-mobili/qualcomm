import type { ReactNode } from "react";
import { Container } from "./Container";
import { Eyebrow } from "./Eyebrow";
import { Heading } from "./Heading";
import styles from "./Section.module.css";

type Props = {
  /** "light": fondo del sitio; "alt": superficie blanca; "inverse": sección oscura. */
  tone?: "light" | "alt" | "inverse";
  eyebrow?: string;
  title?: string;
  titleAs?: "h1" | "h2" | "h3";
  intro?: ReactNode;
  /** Enlace o botón a la derecha del título. */
  action?: ReactNode;
  id?: string;
  /** "tight": menos aire arriba (sigue a un encabezado de página). */
  spacing?: "default" | "tight";
  children?: ReactNode;
};

/** Sección estándar: fondo, aire vertical, contenedor y encabezado opcional. */
export function Section({ tone = "light", eyebrow, title, titleAs = "h2", intro, action, id, spacing = "default", children }: Props) {
  return (
    <section id={id} className={`${styles.section} ${styles[tone]} ${spacing === "tight" ? styles.tight : ""} ${tone === "inverse" ? "qc-inverse" : ""}`}>
      <Container>
        {title && (
          <div className={styles.head}>
            <div className={styles.titles}>
              {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
              <Heading as={titleAs} size="h2">
                {title}
              </Heading>
              {intro && <div className={styles.intro}>{intro}</div>}
            </div>
            {action}
          </div>
        )}
        {children}
      </Container>
    </section>
  );
}
