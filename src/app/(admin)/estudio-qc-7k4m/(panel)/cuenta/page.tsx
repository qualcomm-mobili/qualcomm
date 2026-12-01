import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/admin/auth";
import { PasswordForm } from "@/components/ui/admin/PasswordForm";
import styles from "@/components/ui/admin/admin.module.css";

export const metadata: Metadata = { title: "Mi cuenta" };

export default async function AccountPage() {
  const { user } = await requireAdminPage();
  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <h1 className={styles.title}>Mi cuenta</h1>
          <p className={styles.muted}>Entras con {user.email}.</p>
        </div>
      </div>
      <PasswordForm />
    </>
  );
}
