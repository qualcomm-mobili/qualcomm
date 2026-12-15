import type { ReactNode } from "react";
import { Img } from "../Img";
import { RichText } from "../RichText";
import { Breadcrumbs, type Crumb } from "./Breadcrumbs";
import { Container } from "./Container";
import { Heading } from "./Heading";
import styles from "./PageHeader.module.css";

type Props = {
  crumbs: Crumb[];
  title: string;
  intro?: string;
  /** Foto ancha debajo del encabezado. */
  image?: string;
  children?: ReactNode;
};

/** Encabezado editorial de las páginas internas: ruta, título grande, introducción y foto opcional. */
export function PageHeader({ crumbs, title, intro, image, children }: Props) {
  return (
    <header className={styles.header}>
      <Container>
        <Breadcrumbs items={crumbs} />
        <div className={styles.grid}>
          <Heading as="h1" size="h1">
            {title}
          </Heading>
          {(intro || children) && (
            <div className={styles.aside}>
              {intro && <RichText text={intro} className={styles.intro} />}
              {children}
            </div>
          )}
        </div>
        {image && (
          <div className={styles.media}>
            <Img src={image} fill sizes="(max-width: 1408px) 90vw, 1280px" preload />
          </div>
        )}
      </Container>
    </header>
  );
}
