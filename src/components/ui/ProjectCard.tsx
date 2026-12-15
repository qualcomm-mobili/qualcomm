"use client";

import Image from "next/image";
import { useState } from "react";
import type { SizedImage } from "@/lib/media";
import { Lightbox } from "./Lightbox";
import styles from "./ProjectCard.module.css";

/** Proyecto: se ve la primera foto; al abrirlo se recorre la galería completa en el visor. */
export function ProjectCard({ title, images }: { title: string; images: SizedImage[] }) {
  const [index, setIndex] = useState<number | null>(null);
  return (
    <article className={styles.card}>
      <button type="button" className={styles.button} onClick={() => setIndex(0)} aria-haspopup="dialog">
        <span className={styles.media}>
          <Image src={images[0].src} alt="" fill sizes="(max-width: 767px) 90vw, (max-width: 1408px) 45vw, 620px" />
        </span>
        <span className={styles.title}>{title}</span>
        <span className={styles.count}>{images.length} fotos</span>
      </button>
      <Lightbox images={images} index={index} onIndexChange={setIndex} title={title} />
    </article>
  );
}
