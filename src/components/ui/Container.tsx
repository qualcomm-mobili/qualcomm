import type { ReactNode } from "react";
import styles from "./Container.module.css";

/** Ancho del sitio (1280 px) o de lectura (760 px), con el margen lateral fluido. */
export function Container({ size = "default", className, children }: { size?: "default" | "narrow"; className?: string; children: ReactNode }) {
  return <div className={`${styles.container} ${size === "narrow" ? styles.narrow : ""} ${className ?? ""}`}>{children}</div>;
}
