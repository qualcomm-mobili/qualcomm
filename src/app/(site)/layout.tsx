import "@/styles/tokens.css";
import "../globals.css";
import { Analytics } from "@/components/Analytics";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { WhatsAppButton } from "@/components/ui/WhatsAppButton";

/** Todas las páginas públicas: header, footer, WhatsApp y analítica. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <main id="contenido" tabIndex={-1} style={{ outline: "none" }}>
        {children}
      </main>
      <SiteFooter />
      <WhatsAppButton />
      <Analytics />
    </>
  );
}
