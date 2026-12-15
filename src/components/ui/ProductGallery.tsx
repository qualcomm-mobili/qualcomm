"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import type { SizedImage } from "@/lib/media";
import { Icon } from "./Icon";
import { Lightbox } from "./Lightbox";
import styles from "./ProductGallery.module.css";

const SWIPE_PX = 40;

/**
 * Galería de la ficha: foto principal (se desliza y ajusta su alto), miniaturas, zoom al pasar el cursor
 * (solo si la foto original es más grande que como se ve) y visor a pantalla completa.
 */
export function ProductGallery({ images, name }: { images: SizedImage[]; name: string }) {
  const [active, setActive] = useState(0);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [zoom, setZoom] = useState<{ x: number; y: number; scale: number } | null>(null);
  const touch = useRef<number | null>(null);
  const count = images.length;
  const current = images[active];

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const scale = current.width / r.width;
    setZoom(scale > 1 ? { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, scale } : null);
  };

  return (
    <div>
      <div className={styles.viewport} style={{ aspectRatio: `${current.width} / ${current.height}` }}>
        <div className={styles.track} style={{ transform: `translateX(${-active * 100}%)` }}>
          {images.map((im, i) => (
            <div
              key={im.src + i}
              className={styles.slide}
              aria-hidden={i !== active}
              onMouseMove={i === active ? onMove : undefined}
              onMouseLeave={() => setZoom(null)}
              onClick={() => setLightbox(i)}
              onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
              onTouchEnd={(e) => {
                if (touch.current === null) return;
                const dx = e.changedTouches[0].clientX - touch.current;
                touch.current = null;
                if (dx < -SWIPE_PX && active < count - 1) setActive(active + 1);
                if (dx > SWIPE_PX && active > 0) setActive(active - 1);
              }}
            >
              <Image
                src={im.src}
                alt={im.alt || (i ? `${name}, foto ${i + 1}` : name)}
                width={im.width}
                height={im.height}
                sizes="(max-width: 1023px) 90vw, 620px"
                className={styles.image}
                preload={i === 0}
              />
              {i === active && zoom && (
                <span
                  className={styles.zoom}
                  aria-hidden="true"
                  style={{
                    backgroundImage: `url("${im.src}")`,
                    backgroundSize: `${zoom.scale * 100}%`,
                    backgroundPosition: `${zoom.x * 100}% ${zoom.y * 100}%`,
                  }}
                />
              )}
            </div>
          ))}
        </div>
        <button type="button" className={styles.expand} aria-label="Ver fotos en pantalla completa" onClick={() => setLightbox(active)}>
          <Icon name="expand" />
        </button>
      </div>

      {count > 1 && (
        <ol className={styles.thumbs}>
          {images.map((im, i) => (
            <li key={im.src + i}>
              <button type="button" className={styles.thumb} aria-current={i === active} onClick={() => setActive(i)} aria-label={`Ver foto ${i + 1} de ${count}`}>
                <Image src={im.src} alt="" fill sizes="120px" />
              </button>
            </li>
          ))}
        </ol>
      )}

      <Lightbox images={images} index={lightbox} onIndexChange={setLightbox} title={name} />
    </div>
  );
}
