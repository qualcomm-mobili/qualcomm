import styles from "./MapEmbed.module.css";

/** Mapa de Google con carga diferida: no pide nada a Google hasta que se acerca a la pantalla. */
export function MapEmbed({ src, title }: { src: string; title: string }) {
  return (
    <div className={styles.frame}>
      <iframe src={src} title={title} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className={styles.map} />
    </div>
  );
}
