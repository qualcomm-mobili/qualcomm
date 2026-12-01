import type { ReactNode } from "react";
import styles from "./Field.module.css";

type Props = {
  label: ReactNode;
  /** id del control: une label, ayuda y error (aria-describedby se pone en el control con describedBy()). */
  htmlFor: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
};

/** Etiqueta + control + ayuda + error. El control (input/textarea/select) usa la clase `control`. */
export function Field({ label, htmlFor, hint, error, children }: Props) {
  return (
    <div className={styles.field} data-invalid={error ? "" : undefined}>
      <label htmlFor={htmlFor} className={styles.label}>
        {label}
      </label>
      {children}
      {hint && (
        <div id={`${htmlFor}-hint`} className={styles.hint}>
          {hint}
        </div>
      )}
      {error && (
        <p id={`${htmlFor}-error`} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** aria-describedby para el control de un Field. */
export const describedBy = (id: string, { hint, error }: { hint?: boolean; error?: string }) =>
  [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

export const control = styles.control;
