"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SizedImage } from "@/lib/media";
import { Icon } from "./Icon";
import styles from "./Lightbox.module.css";

type Props = {
  images: SizedImage[];
  /** Índice abierto; null = cerrado. */
  index: number | null;
  onIndexChange: (index: number | null) => void;
  /** Nombre del proyecto o producto. */
  title: string;
};

const SWIPE_PX = 50;

/**
 * Visor de fotos a pantalla completa sobre <dialog> nativo (foco atrapado y devuelto, fondo inerte, Esc cierra).
 * Navegación: flechas en pantalla, ←/→ del teclado y deslizar en táctil, en bucle. Zoom con el botón o doble clic.
 */
export function Lightbox(props: Props) {
  return props.index === null ? null : <Viewer {...props} index={props.index} />;
}

function Viewer({ images, index, onIndexChange, title }: Props & { index: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  const start = useRef<number | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [drag, setDrag] = useState(0);
  const count = images.length;

  const go = useCallback(
    (delta: number) => {
      setZoomed(false);
      onIndexChange((index + delta + count) % count);
    },
    [index, count, onIndexChange],
  );
  // close() devuelve el foco a quien abrió; el evento "close" avisa al padre.
  const close = () => ref.current?.close();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = previous;
    };
  }, []);

  const endDrag = (x: number | null) => {
    if (start.current === null) return;
    const dx = x === null ? 0 : x - start.current;
    start.current = null;
    setDrag(0);
    if (Math.abs(dx) > SWIPE_PX && count > 1) go(dx < 0 ? 1 : -1);
  };
  const isNear = (i: number) => Math.min(Math.abs(i - index), count - Math.abs(i - index)) <= 1;

  return (
    <dialog
      ref={ref}
      className={`qc-inverse ${styles.root}`}
      aria-label={`Fotos: ${title}`}
      onClose={() => onIndexChange(null)}
      onKeyDown={(e) => {
        if (count < 2) return;
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
    >
      <div className={styles.toolbar}>
        <p className={styles.title}>
          {title}
          <span className={styles.counter} aria-live="polite">
            <span className="visually-hidden">Foto </span>
            {index + 1} / {count}
          </span>
        </p>
        <button type="button" className={styles.btn} aria-label={zoomed ? "Alejar" : "Acercar"} onClick={() => setZoomed((z) => !z)}>
          <Icon name={zoomed ? "zoomOut" : "zoomIn"} size={22} />
        </button>
        <button type="button" className={styles.btn} aria-label="Cerrar" onClick={close} autoFocus>
          <Icon name="close" size={22} />
        </button>
      </div>

      <div
        className={styles.stage}
        onPointerDown={(e) => {
          if (!zoomed) start.current = e.clientX;
        }}
        onPointerMove={(e) => start.current !== null && setDrag(e.clientX - start.current)}
        onPointerUp={(e) => endDrag(e.clientX)}
        onPointerCancel={() => endDrag(null)}
        onPointerLeave={() => endDrag(null)}
      >
        <div className={styles.track} style={{ transform: `translateX(calc(${-index * 100}% + ${drag}px))`, transition: drag ? "none" : undefined }}>
          {images.map((im, i) => (
            <div key={im.src + i} className={styles.slide} aria-hidden={i !== index} onClick={(e) => e.target === e.currentTarget && close()}>
              {isNear(i) && (
                <div className={`${styles.frame} ${i === index && zoomed ? styles.zoomed : ""}`} onDoubleClick={() => setZoomed((z) => !z)}>
                  <Image src={im.src} alt={im.alt || `${title}, foto ${i + 1}`} width={im.width} height={im.height} sizes="100vw" className={styles.image} draggable={false} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {count > 1 && (
        <>
          <button type="button" className={`${styles.btn} ${styles.arrow} ${styles.prev}`} aria-label="Foto anterior" onClick={() => go(-1)}>
            <Icon name="arrowLeft" size={24} />
          </button>
          <button type="button" className={`${styles.btn} ${styles.arrow} ${styles.next}`} aria-label="Foto siguiente" onClick={() => go(1)}>
            <Icon name="arrowRight" size={24} />
          </button>
        </>
      )}
    </dialog>
  );
}
