import type { ButtonHTMLAttributes } from "react";
import styles from "./Button.module.css";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "md" | "sm";
  /** Muestra "Guardando…" (o el texto dado) y deshabilita mientras dura la acción. */
  pending?: boolean;
  pendingLabel?: string;
};

/** Botón del sistema nuevo (solo tokens.css). */
export function Button({ variant = "primary", size = "md", pending, pendingLabel, className, disabled, children, type = "button", ...rest }: Props) {
  return (
    <button
      type={type}
      className={`${styles.button} ${styles[variant]} ${size === "sm" ? styles.sm : ""} ${className ?? ""}`}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...rest}
    >
      {pending && <span className={styles.spinner} aria-hidden="true" />}
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
