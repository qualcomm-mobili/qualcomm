"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "../Dialog";

/**
 * Avisa antes de perder cambios sin guardar: al recargar/cerrar la pestaña (aviso del navegador, el único
 * posible ahí) y al seguir un enlace del panel (diálogo propio). Devuelve el diálogo para pintarlo.
 */
/** onDiscard: se llama al confirmar "Salir sin guardar" (p. ej. para borrar fotos subidas que no se guardaron). */
export function useUnsavedChanges(dirty: boolean, onDiscard?: () => void) {
  const router = useRouter();
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    // Fase de captura en window: corre antes que el onClick de <Link>.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return; // sale del sitio: lo cubre beforeunload
      if (url.pathname === location.pathname && url.search === location.search) return;
      e.preventDefault();
      e.stopPropagation();
      setTarget(url.pathname + url.search + url.hash);
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  return (
    <ConfirmDialog
      open={target !== null}
      title="¿Salir sin guardar?"
      confirmLabel="Salir sin guardar"
      cancelLabel="Seguir editando"
      tone="danger"
      onCancel={() => setTarget(null)}
      onConfirm={() => {
        const href = target!;
        setTarget(null);
        onDiscard?.();
        router.push(href);
      }}
    >
      <p>Tienes cambios que no se han guardado. Si sales ahora, se pierden.</p>
    </ConfirmDialog>
  );
}
