import Link from "next/link";
import type { ReactNode } from "react";
import { logout } from "@/lib/admin/actions";
import { Button } from "../Button";
import { BrandLogo } from "../BrandLogo";
import { AdminNav } from "./AdminNav";
import styles from "./admin.module.css";
import { panelPath } from "@/lib/admin/paths";

/** Marco del panel: barra superior con secciones, usuario y "Cerrar sesión". */
export function AdminShell({ email, children }: { email: string; children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <div className={styles.topbarInner}>
          <Link href={panelPath("productos/")} className={styles.brand}>
            <BrandLogo width={104} />
          </Link>
          <AdminNav />
          <div className={styles.account}>
            <span className={styles.email} title={email}>
              {email}
            </span>
            <form action={logout}>
              <Button type="submit" variant="ghost" size="sm">
                Cerrar sesión
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className={styles.main}>{children}</main>
    </div>
  );
}
