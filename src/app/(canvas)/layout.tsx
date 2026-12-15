import "@/styles/tokens.css";
import "../globals.css";

/** Páginas internas sin header ni footer (solo /tokens/). */
export default function CanvasLayout({ children }: LayoutProps<"/">) {
  return children;
}
