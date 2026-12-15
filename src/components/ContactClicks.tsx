"use client";

import { useEffect } from "react";
import { trackContactClick } from "@/lib/analytics";

/** Registra en GTM los clics en cualquier enlace tel: o mailto: del sitio. */
export function ContactClicks() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const href = (e.target as Element).closest?.("a[href]")?.getAttribute("href");
      if (href?.startsWith("tel:")) trackContactClick("phone");
      else if (href?.startsWith("mailto:")) trackContactClick("email");
    };
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
