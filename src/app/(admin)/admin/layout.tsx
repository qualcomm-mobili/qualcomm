import type { Metadata } from "next";
import "@/styles/tokens.css";

/** Panel de administración: fuera de Google (noindex aquí, X-Robots-Tag en el proxy y Disallow en robots.txt). */
export const metadata: Metadata = {
  title: { template: "%s · Panel Qualcomm", default: "Panel Qualcomm" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
