import "@/styles/tokens.css";
import "../globals.css";
import { NoScriptContact } from "@/components/ui/NoScriptContact";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteOverlays } from "@/components/ui/SiteOverlays";
import { WhatsAppButton } from "@/components/ui/WhatsAppButton";

/** Todas las páginas públicas: header, footer, WhatsApp y analítica. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <NoScriptContact />
      <SiteHeader />
      <main id="contenido" tabIndex={-1} style={{ outline: "none" }}>
        {children}
      </main>
      <WhatsAppButton />
      <SiteFooter />
      <SiteOverlays />
    </>
  );
}
