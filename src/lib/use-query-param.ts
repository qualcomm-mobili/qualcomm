"use client";

import { useSyncExternalStore } from "react";

const CHANGE = "qc:query";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

/**
 * Valor de un parámetro de la URL. No usa useSearchParams a propósito: en una página estática saca del HTML del
 * servidor todo lo que lo rodea; así el HTML sale completo y el valor se aplica al hidratar.
 */
export const useQueryParam = (name: string) =>
  useSyncExternalStore(
    subscribe,
    () => new URLSearchParams(window.location.search).get(name),
    () => null,
  );

/** Cambia (o quita, con null) un parámetro de la URL sin recargar ni mover el scroll. */
export function setQueryParam(name: string, value: string | null) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set(name, value);
  else url.searchParams.delete(name);
  if (url.href === window.location.href) return;
  window.history.pushState(null, "", url);
  window.dispatchEvent(new Event(CHANGE));
}

/** Quita parámetros de la URL sin recargar ni agregar una entrada al historial. */
export function clearQueryParams(...names: string[]) {
  const url = new URL(window.location.href);
  if (!names.some((n) => url.searchParams.has(n))) return;
  names.forEach((n) => url.searchParams.delete(n));
  window.history.replaceState(null, "", url);
  window.dispatchEvent(new Event(CHANGE));
}
