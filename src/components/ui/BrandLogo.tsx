import logo from "@/assets/brand/logo-qualcomm.svg";
import styles from "./BrandLogo.module.css";

/**
 * Logotipo de la identidad nueva (src/assets/brand/logo-qualcomm.svg, sin modificar). Se usa como máscara y se
 * pinta con --color-text, así el color sale de los tokens y no del relleno fijo del archivo.
 */
export function BrandLogo({ width, className }: { width: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label="Qualcomm"
      className={`${styles.logo} ${className ?? ""}`}
      style={{ width, ["--logo-url" as string]: `url("${logo.src}")` }}
    />
  );
}
