import type { Metadata } from "next";
import site from "@/content/site.json";
import { fontVariables } from "@/styles/fonts";
import { siteIcons } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  icons: siteIcons,
};

/**
 * Layout raíz: solo documento y variables de fuentes (next/font/local).
 * tokens.css y globals.css los ponen (site)/layout.tsx y (canvas)/layout.tsx; el panel (grupo (admin)) carga lo suyo.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={fontVariables} data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
