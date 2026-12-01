import type { ReactNode } from "react";
import styles from "./Notice.module.css";

/** Mensaje de estado (éxito, error o información). Se anuncia a lectores de pantalla. */
export function Notice({ tone = "info", children }: { tone?: "success" | "error" | "info"; children: ReactNode }) {
  return (
    <div className={`${styles.notice} ${styles[tone]}`} role={tone === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}
