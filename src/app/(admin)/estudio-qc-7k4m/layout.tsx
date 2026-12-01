import type { Metadata } from "next";
import favicon from "@/assets/brand/favicon-panel-oscuro.png";
import faviconSvg from "@/assets/brand/favicon-panel-oscuro.svg";
import "@/styles/tokens.css";

/**
 * Panel de administración. Fuera de Google con noindex (aquí) y X-Robots-Tag (proxy); a propósito NO está en
 * robots.txt, que es público. Favicon de la identidad nueva (monograma claro sobre oscuro, como el panel) solo aquí:
 * el sitio público conserva el suyo.
 */
export const metadata: Metadata = {
  title: { template: "%s · Qualcomm", default: "Qualcomm" },
  icons: {
    icon: [
      { url: faviconSvg.src, type: "image/svg+xml" },
      { url: favicon.src, type: "image/png", sizes: "512x512" },
    ],
    apple: favicon.src,
  },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: LayoutProps<"/estudio-qc-7k4m">) {
  return children;
}
