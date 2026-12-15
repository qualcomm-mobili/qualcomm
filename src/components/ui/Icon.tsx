import styles from "./Icon.module.css";

const PATHS = {
  close: "M5 5l14 14M19 5L5 19",
  menu: "M3 7h18M3 12h18M3 17h18",
  chevronDown: "M5 9l7 7 7-7",
  arrowRight: "M4 12h16M14 6l6 6-6 6",
  arrowLeft: "M20 12H4M10 6l-6 6 6 6",
  zoomIn: "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20M10.5 7.5v6M7.5 10.5h6",
  zoomOut: "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20M7.5 10.5h6",
  expand: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
} as const;

export type IconName = keyof typeof PATHS;

/** Íconos de trazo del sistema; decorativos (el nombre accesible va en el botón o enlace). */
export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={`${styles.icon} ${className ?? ""}`}>
      <path d={PATHS[name]} />
    </svg>
  );
}
