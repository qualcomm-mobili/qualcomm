import type { ReactNode } from "react";
import { Heading } from "./Heading";
import { Section } from "./Section";
import styles from "./SplitSection.module.css";

type Props = {
  title: string;
  titleAs?: "h1" | "h2";
  /** Debajo del título, en la columna izquierda. */
  aside?: ReactNode;
  id?: string;
  tone?: "light" | "alt" | "inverse";
  children: ReactNode;
};

/** Sección de dos columnas: título a la izquierda y contenido (formulario, preguntas…) a la derecha. */
export function SplitSection({ title, titleAs = "h2", aside, id, tone, children }: Props) {
  return (
    <Section id={id} tone={tone}>
      <div className={styles.split}>
        <div className={styles.aside}>
          <Heading as={titleAs}>{title}</Heading>
          {aside}
        </div>
        <div>{children}</div>
      </div>
    </Section>
  );
}
