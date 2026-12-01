"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminImage } from "@/lib/admin/data";
import type { PhotoKind } from "@/lib/admin/photo-rules";
import { discardUploads, prepareImage, uploadPhoto } from "@/lib/admin/photo-upload";

/** Foto en el formulario: la de la base o una recién subida (sin id hasta guardar). */
export type FormImage = AdminImage & { key: string; /** Orden de selección de una subida (para respetarlo aunque terminen en otro orden). */ seq?: number };
export type Upload = { key: string; name: string; kind: PhotoKind; progress: number; error?: string };

export const toFormImages = (images: AdminImage[]): FormImage[] => images.map((i) => ({ ...i, key: `id-${i.id}` }));

/** Lo que se manda al servidor en el campo oculto "images" (el orden de las de galería es su orden). */
export const serializeImages = (images: FormImage[]) =>
  JSON.stringify(images.map(({ id, kind, alt, src, storagePath, width, height }) => (id ? { id, kind, alt } : { kind, alt, src, storagePath, width, height })));

/**
 * Estado de las fotos del formulario. Nada toca la base hasta Guardar: las subidas van al bucket y quedan
 * "pendientes"; si se quitan, se reemplazan o se sale sin guardar, se borran del bucket (descartar).
 */
export function usePhotoEditor(productId: number | null, images: FormImage[], setImages: (fn: (prev: FormImage[]) => FormImage[]) => void) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const pending = useRef(new Set<string>());
  const seq = useRef(0);

  // Al cerrar o salir de la página (no al cancelar el aviso): descartar subidas sin guardar.
  useEffect(() => {
    if (!productId) return;
    const onHide = () => discardUploads(productId, [...pending.current], { beacon: true });
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, [productId]);

  const discard = useCallback(
    (paths: (string | null)[]) => {
      const list = paths.filter((p): p is string => !!p && pending.current.has(p));
      list.forEach((p) => pending.current.delete(p));
      if (productId && list.length) discardUploads(productId, list);
    },
    [productId],
  );

  /** Tras guardar bien: las pendientes ya están en la base. */
  const markSaved = useCallback(() => pending.current.clear(), []);
  const discardAll = useCallback(() => discard([...pending.current]), [discard]);

  const place = (prev: FormImage[], image: FormImage): FormImage[] => {
    if (image.kind === "galeria") {
      // Las subidas entran en el orden en que se eligieron, no en el que terminan de subir.
      const lastBefore = prev.findLastIndex((i) => i.kind === "galeria" && (i.seq === undefined || i.seq < (image.seq ?? Infinity)));
      const at = lastBefore < 0 ? prev.findIndex((i) => i.kind === "galeria") : lastBefore + 1;
      return at < 0 ? [...prev, image] : [...prev.slice(0, at), image, ...prev.slice(at)];
    }
    // Catálogo/ambiente: un solo espacio; la que estaba se reemplaza (si era subida sin guardar, se descarta).
    const old = prev.find((i) => i.kind === image.kind);
    if (old && !old.id) discard([old.storagePath]);
    return [...prev.filter((i) => i.kind !== image.kind), image];
  };

  function upload(files: File[], kind: PhotoKind) {
    if (!productId) return;
    const list = kind === "galeria" ? files : files.slice(0, 1);
    for (const file of list) {
      const key = `new-${crypto.randomUUID()}`;
      const order = ++seq.current;
      setUploads((u) => [...u, { key, name: file.name, kind, progress: 0 }]);
      const patch = (p: Partial<Upload>) => setUploads((u) => u.map((x) => (x.key === key ? { ...x, ...p } : x)));
      (async () => {
        try {
          const prepared = await prepareImage(file);
          patch({ progress: 5 });
          const { path, src } = await uploadPhoto(productId, prepared, (pct) => patch({ progress: Math.max(5, pct) }));
          pending.current.add(path);
          setUploads((u) => u.filter((x) => x.key !== key));
          setImages((prev) => place(prev, { key, seq: order, src, storagePath: path, alt: "", width: prepared.width, height: prepared.height, kind }));
        } catch (e) {
          patch({ error: e instanceof Error ? e.message : "No se pudo subir la foto." });
        }
      })();
    }
  }

  const dismissUpload = (key: string) => setUploads((u) => u.filter((x) => x.key !== key));

  function remove(key: string) {
    setImages((prev) => {
      const img = prev.find((i) => i.key === key);
      if (img && !img.id) discard([img.storagePath]);
      return prev.filter((i) => i.key !== key);
    });
  }

  /** Cambia el tipo. Si el espacio de catálogo/ambiente estaba ocupado, la que estaba pasa al final de la galería. */
  function move(key: string, kind: PhotoKind) {
    setImages((prev) => {
      const img = prev.find((i) => i.key === key);
      if (!img || img.kind === kind) return prev;
      let rest = prev.filter((i) => i.key !== key);
      if (kind !== "galeria") {
        const occupant = rest.find((i) => i.kind === kind);
        if (occupant) rest = [...rest.filter((i) => i !== occupant), { ...occupant, kind: "galeria" }];
      }
      return [...rest, { ...img, kind }];
    });
  }

  /** Reordena la galería (índices dentro de la galería). */
  function reorder(from: number, to: number) {
    setImages((prev) => {
      const gallery = prev.filter((i) => i.kind === "galeria");
      if (to < 0 || to >= gallery.length || from === to) return prev;
      const [item] = gallery.splice(from, 1);
      gallery.splice(to, 0, item);
      return [...prev.filter((i) => i.kind !== "galeria"), ...gallery];
    });
  }

  const setAlt = (key: string, alt: string) => setImages((prev) => prev.map((i) => (i.key === key ? { ...i, alt } : i)));

  return { uploads, upload, dismissUpload, remove, move, reorder, setAlt, markSaved, discardAll, busy: uploads.some((u) => !u.error) };
}
