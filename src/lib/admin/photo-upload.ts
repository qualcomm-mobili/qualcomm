"use client";

import { getBrowserSupabase } from "@/lib/supabase/browser";
import { ACCEPTED_TYPES, BUCKET, MAX_BYTES, MAX_SIDE, publicPhotoUrl, type Bucket } from "./photo-rules";
import { panelPath } from "./paths";

const isHeic = (f: File) => /\.(heic|heif)$/i.test(f.name) || /hei[cf]/i.test(f.type);

/** Abre la imagen con lo que el navegador sepa decodificar (HEIC solo en Safari). */
async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close?: () => void }> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { source: img, width: img.naturalWidth, height: img.naturalHeight };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * En el navegador: redimensiona a máx. 2000 px por lado y convierte a WebP (JPEG 0.85 si el navegador no sabe
 * generar WebP, p. ej. Safari viejo). Devuelve el archivo listo y sus medidas.
 */
export async function prepareImage(file: File): Promise<{ blob: Blob; width: number; height: number; ext: "webp" | "jpg" }> {
  if (!ACCEPTED_TYPES.includes(file.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
    throw new Error("Formato no permitido. Usa JPG, PNG, WebP o HEIC.");
  }
  let decoded;
  try {
    decoded = await decode(file);
  } catch {
    throw new Error(
      isHeic(file)
        ? "Este navegador no puede abrir fotos HEIC. Conviértela a JPG, o súbela desde Safari (iPhone o Mac)."
        : "No se pudo leer la imagen. ¿Está dañada?",
    );
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(decoded.width, decoded.height));
  const width = Math.round(decoded.width * scale);
  const height = Math.round(decoded.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(decoded.source, 0, 0, width, height);
  decoded.close?.();

  for (const quality of [0.85, 0.72]) {
    const webp = await toBlob(canvas, "image/webp", quality);
    const blob = webp?.type === "image/webp" ? webp : await toBlob(canvas, "image/jpeg", quality);
    if (!blob) throw new Error("No se pudo convertir la imagen.");
    if (blob.size <= MAX_BYTES) return { blob, width, height, ext: blob.type === "image/webp" ? "webp" : "jpg" };
  }
  throw new Error("La foto pesa más de 5 MB incluso reducida. Prueba con otra.");
}

/** Sube al bucket con barra de progreso (XHR: fetch no informa el avance de subida). */
export async function uploadPhoto(ownerId: number, prepared: { blob: Blob; ext: string }, onProgress: (pct: number) => void, bucket: Bucket = BUCKET) {
  const supabase = getBrowserSupabase();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Tu sesión expiró. Vuelve a iniciar sesión.");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const path = `${ownerId}/${crypto.randomUUID()}.${prepared.ext}`;

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${url}/storage/v1/object/${bucket}/${path}`);
    xhr.setRequestHeader("Authorization", `Bearer ${session.access_token}`);
    xhr.setRequestHeader("apikey", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    xhr.setRequestHeader("Content-Type", prepared.blob.type);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("Cache-Control", "max-age=31536000");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(xhr.status === 403 || xhr.status === 401 ? "No tienes permiso para subir fotos." : `El servidor rechazó la foto (${xhr.status}).`));
    xhr.onerror = () => reject(new Error("Se cortó la conexión al subir la foto."));
    xhr.send(prepared.blob);
  });
  return { path, src: publicPhotoUrl(url, path, bucket) };
}

/**
 * Borra del bucket fotos subidas en esta edición que no se llegaron a guardar. El servidor solo borra rutas de la
 * carpeta del producto que no estén en product_images. keepalive/sendBeacon: funciona aunque se cierre la pestaña.
 */
export function discardUploads(ownerId: number, paths: string[], { beacon = false, bucket = BUCKET }: { beacon?: boolean; bucket?: Bucket } = {}) {
  if (!paths.length) return;
  const url = panelPath("fotos/descartar/");
  const body = JSON.stringify({ ownerId, bucket, paths });
  if (beacon && navigator.sendBeacon) {
    navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
    return;
  }
  void fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
}
