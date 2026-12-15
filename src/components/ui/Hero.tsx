import type { ReactNode } from "react";
import { Img } from "../Img";
import { Breadcrumbs, type Crumb } from "./Breadcrumbs";
import { Container } from "./Container";
import { Heading } from "./Heading";
import styles from "./Hero.module.css";

type Props = {
  title: string;
  text: string;
  image: string;
  imageAlt?: string;
  /**
   * "full": foto a pantalla completa con velo oscuro, debajo del header transparente (Home).
   * "split": texto y foto lado a lado sobre fondo oscuro.
   */
  variant?: "full" | "split";
  crumbs?: Crumb[];
  /** Botones. */
  children?: ReactNode;
};

export function Hero({ title, text, image, imageAlt = "", variant = "full", crumbs, children }: Props) {
  const photo = (
    <div className={styles.media}>
      <Img src={image} alt={imageAlt} fill sizes={variant === "full" ? "100vw" : "(max-width: 1023px) 100vw, 50vw"} preload fetchPriority="high" />
    </div>
  );
  return (
    <section className={`qc-inverse ${styles.hero} ${styles[variant]}`}>
      {photo}
      <Container className={styles.inner}>
        {crumbs && <Breadcrumbs items={crumbs} />}
        <div className={styles.content}>
          <Heading as="h1" size={variant === "full" ? "display" : "h1"}>
            {title}
          </Heading>
          <p className={styles.text}>{text}</p>
          {children && <div className={styles.actions}>{children}</div>}
        </div>
      </Container>
    </section>
  );
}
