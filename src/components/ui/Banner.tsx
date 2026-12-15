import type { ReactNode } from "react";
import { Img } from "../Img";
import { Container } from "./Container";
import { Heading } from "./Heading";
import styles from "./Banner.module.css";

/** Banda oscura con foto a un lado, para llevar a otra página. */
export function Banner({ title, text, image, children }: { title: string; text: string; image: string; children: ReactNode }) {
  return (
    <section className={`qc-inverse ${styles.banner}`}>
      <Container className={styles.inner}>
        <div className={styles.body}>
          <Heading>{title}</Heading>
          <p>{text}</p>
          {children}
        </div>
        <div className={styles.media}>
          <Img src={image} fill sizes="(max-width: 767px) 90vw, (max-width: 1408px) 45vw, 620px" />
        </div>
      </Container>
    </section>
  );
}
