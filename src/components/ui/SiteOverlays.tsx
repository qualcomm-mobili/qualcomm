import { Analytics } from "../Analytics";
import { ContactModal } from "./ContactModal";
import { WhatsAppModal } from "./WhatsAppModal";

/** Lo que acompaña a todas las páginas públicas: ventanas de contacto y WhatsApp, y analítica. */
export function SiteOverlays() {
  return (
    <>
      <ContactModal />
      <WhatsAppModal />
      <Analytics />
    </>
  );
}
