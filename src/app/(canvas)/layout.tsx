import "../globals.css";
import { WhatsAppWidget } from "@/components/WhatsAppWidget";

/** Páginas "canvas": sin header ni footer (p. ej. /gracias-por-contactarnos/), con los estilos y el widget del sitio. */
export default function CanvasLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      {children}
      <WhatsAppWidget />
    </>
  );
}
