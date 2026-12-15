"use client";

import { useEffect, useEffectEvent } from "react";

/**
 * Atiende con JavaScript los clics en ciertos enlaces de toda la página (p. ej. los que abren una ventana). Sin
 * JavaScript, o al abrir en otra pestaña, el enlace funciona normal. El aviso llega cuando terminó el clic, para que
 * antes se cierre lo que el propio clic cierra (el menú móvil).
 */
export function useLinkIntercept(matches: (link: HTMLAnchorElement) => boolean, onClick: (link: HTMLAnchorElement) => void) {
  const handle = useEffectEvent((e: MouseEvent) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = (e.target as Element).closest?.<HTMLAnchorElement>("a[href]");
    if (!link || !matches(link)) return;
    e.preventDefault();
    setTimeout(() => onClick(link));
  });
  useEffect(() => {
    const listener = (e: MouseEvent) => handle(e);
    window.addEventListener("click", listener, true);
    return () => window.removeEventListener("click", listener, true);
  }, []);
}
