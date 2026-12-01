import type { Metadata } from "next";
import site from "@/content/site.json";
import { fontVariables } from "@/styles/fonts";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  icons: {
    icon: [
      { url: site.favicons.icon32, sizes: "32x32" },
      { url: site.favicons.icon192, sizes: "192x192" },
    ],
    apple: site.favicons.apple,
  },
};

/**
 * Layout raíz: solo documento y variables de fuentes (next/font/local).
 * globals.css y el widget de WhatsApp los ponen (site)/layout.tsx y (canvas)/layout.tsx, para que el panel
 * (/admin/, grupo (admin)) no cargue los estilos del sitio viejo.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={fontVariables}>
      <body>
        {children}
      </body>
    </html>
  );
}
