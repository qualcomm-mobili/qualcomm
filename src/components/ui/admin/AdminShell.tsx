import type { ReactNode } from "react";
import { AdminSidebar } from "./AdminSidebar";
import styles from "./admin.module.css";

/** Marco del panel: menú lateral fijo (en celular, un cajón que se abre con un botón) y el contenido. */
export function AdminShell({ email, children }: { email: string; children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <AdminSidebar email={email} />
      <main className={styles.main}>{children}</main>
    </div>
  );
}
