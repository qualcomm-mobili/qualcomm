import type { Metadata } from "next";
import "@/styles/tokens.css";
import "./globals.css";
import { NotFoundContent } from "@/components/ui/NotFoundContent";
import { NoScriptContact } from "@/components/ui/NoScriptContact";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteOverlays } from "@/components/ui/SiteOverlays";
import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import site from "@/content/site.json";
import { siteIcons } from "@/lib/seo";
import { fontVariables } from "@/styles/fonts";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: `Página no encontrada - ${site.titleSuffix}`,
  icons: siteIcons,
  robots: { index: false, follow: true },
};

/**
 * 404 de las rutas que no existen. Es global-not-found y no app/not-found.tsx porque este último se carga también en
 * todas las páginas del panel; por eso repite <html> y el header/footer del sitio.
 */
export default function GlobalNotFound() {
  return (
    <html lang="es" className={fontVariables} data-scroll-behavior="smooth">
      <body>
        <NoScriptContact />
        <SiteHeader />
        <main id="contenido">
          <NotFoundContent />
        </main>
        <WhatsAppButton />
        <SiteFooter />
        <SiteOverlays />
      </body>
    </html>
  );
}
