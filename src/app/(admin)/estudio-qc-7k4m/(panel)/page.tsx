import { redirect } from "next/navigation";
import { panelPath } from "@/lib/admin/paths";

export default function AdminHome() {
  redirect(panelPath("productos/"));
}
