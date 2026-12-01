import { requireAdminPage } from "@/lib/admin/auth";
import { AdminShell } from "@/components/ui/admin/AdminShell";

/** Todo lo que está dentro exige sesión de admin (además del proxy). */
export default async function PanelLayout({ children }: LayoutProps<"/estudio-qc-7k4m">) {
  const { user } = await requireAdminPage();
  return <AdminShell email={user.email ?? ""}>{children}</AdminShell>;
}
