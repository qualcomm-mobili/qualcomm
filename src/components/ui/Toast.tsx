"use client";

import { useEffect } from "react";
import styles from "./Toast.module.css";

/** Aviso flotante abajo de la pantalla; se oculta solo a los 6 s (los errores se quedan hasta cerrarlos). */
export function Toast({ message, tone, onClose }: { message: string | null; tone: "success" | "error"; onClose: () => void }) {
  useEffect(() => {
    if (!message || tone === "error") return;
    const t = setTimeout(onClose, 6000);
    return () => clearTimeout(t);
  }, [message, tone, onClose]);

  return (
    <div className={styles.region} role={tone === "error" ? "alert" : "status"} aria-live={tone === "error" ? "assertive" : "polite"}>
      {message && (
        <div className={`${styles.toast} ${styles[tone]}`}>
          <span>{message}</span>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar aviso">
            ×
          </button>
        </div>
      )}
    </div>
  );
}
