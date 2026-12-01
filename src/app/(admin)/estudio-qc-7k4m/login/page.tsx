import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/admin/auth";
import { logout } from "@/lib/admin/actions";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { LoginForm } from "@/components/ui/admin/LoginForm";
import { BrandLogo } from "@/components/ui/BrandLogo";
import styles from "@/components/ui/admin/admin.module.css";
import { panelPath } from "@/lib/admin/paths";

export const metadata: Metadata = { title: { absolute: "Iniciar sesión" } };

export default async function LoginPage({ searchParams }: PageProps<"/estudio-qc-7k4m/login">) {
  const { next, aviso, error } = await searchParams;
  const session = await getSession();
  if (session.isAdmin) redirect(panelPath("productos/"));

  return (
    <div className={`qc-inverse ${styles.loginPage}`}>
      <div className={styles.loginBox}>
        <h1 className={styles.loginLogo}>
          <BrandLogo width={140} />
        </h1>
        {aviso === "salida" && <Notice tone="success">Cerraste sesión.</Notice>}
        {session.user ? (
          // Sesión válida pero sin permiso (no está en la tabla de administradores).
          <>
            <Notice tone="error">
              La cuenta <strong>{session.user.email}</strong> no tiene acceso al panel.
            </Notice>
            <form action={logout}>
              <Button type="submit" variant="secondary">
                Cerrar sesión y entrar con otra cuenta
              </Button>
            </form>
          </>
        ) : (
          <>
            {error === "sin-permiso" && <Notice tone="error">Tu cuenta no tiene acceso al panel.</Notice>}
            {typeof next === "string" && next && <Notice>Inicia sesión para continuar.</Notice>}
            <LoginForm next={typeof next === "string" ? next : undefined} />
            <p className={styles.muted}>¿Olvidaste tu contraseña? Pide a quien administra el sitio que la restablezca.</p>
          </>
        )}
      </div>
    </div>
  );
}
