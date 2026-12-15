"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export type LeadProduct = { slug: string; name: string };

let names: Promise<Record<string, string>> | undefined;

/** Nombre del producto (se pide la lista una sola vez); null si no existe, no está disponible o falló la consulta. */
async function productName(slug: string) {
  try {
    names ??= fetch("/api/productos/").then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
    return (await names)[slug] ?? null;
  } catch {
    names = undefined;
    return null;
  }
}

/** Slug de la ficha abierta, o null fuera de las fichas. */
export function useCurrentProductSlug() {
  return usePathname()?.match(/^\/producto\/([^/]+)/)?.[1] ?? null;
}

/** Producto por slug para prellenar un formulario; con null no consulta nada. */
export function useProduct(slug: string | null): LeadProduct | null {
  const [found, setFound] = useState<{ slug: string; name: string | null } | null>(null);
  useEffect(() => {
    if (!slug) return;
    let live = true;
    productName(slug).then((name) => live && setFound({ slug, name }));
    return () => {
      live = false;
    };
  }, [slug]);
  return found && found.slug === slug && found.name ? { slug: found.slug, name: found.name } : null;
}
