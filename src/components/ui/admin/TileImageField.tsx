"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ACCEPT_ATTR, pathFromPublicUrl } from "@/lib/admin/photo-rules";
import { discardUploads, prepareImage, uploadPhoto } from "@/lib/admin/photo-upload";
import { ConfirmDialog } from "../Dialog";
import styles from "./ProductPhotos.module.css";

type Props = {
  /** null = categoría sin guardar (todavía no se puede subir). */
  categoryId: number | null;
  value: string;
  onChange: (src: string) => void;
  /** Se llama con una función que descarta la subida pendiente (para "Salir sin guardar"). */
  registerDiscard?: (fn: () => void) => void;
  /** Tras guardar bien: la subida pendiente ya quedó en la base. */
  savedToken?: unknown;
};

type Upload = { name: string; progress: number; error?: string };

/**
 * Imagen del mosaico de una subcategoría: un solo espacio (subir / reemplazar / quitar), con la misma subida que
 * las fotos de producto (redimensiona, WebP/JPEG, progreso) al bucket "categorias" en {id}/{uuid}.
 */
export function TileImageField({ categoryId, value, onChange, registerDiscard, savedToken }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [upload, setUpload] = useState<Upload | null>(null);
  const [over, setOver] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const pending = useRef<string | null>(null);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;

  const discardPending = (beacon = false) => {
    if (categoryId && pending.current) discardUploads(categoryId, [pending.current], { bucket: "categorias", beacon });
    pending.current = null;
  };

  useEffect(() => {
    registerDiscard?.(() => discardPending());
    if (!categoryId) return;
    const onHide = () => discardPending(true);
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId]);

  // Guardado bien: la imagen nueva ya está en la base, deja de ser "pendiente".
  useEffect(() => {
    if (pathFromPublicUrl(url, value, "categorias") === pending.current) pending.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedToken]);

  async function start(file: File) {
    if (!categoryId) return;
    setUpload({ name: file.name, progress: 0 });
    try {
      const prepared = await prepareImage(file);
      setUpload({ name: file.name, progress: 5 });
      const { path, src } = await uploadPhoto(categoryId, prepared, (pct) => setUpload({ name: file.name, progress: Math.max(5, pct) }), "categorias");
      discardPending(); // la que estaba subida sin guardar ya no sirve
      pending.current = path;
      setUpload(null);
      onChange(src);
    } catch (e) {
      setUpload({ name: file.name, progress: 0, error: e instanceof Error ? e.message : "No se pudo subir la imagen." });
    }
  }

  return (
    <div
      className={styles.slot}
      data-over={over || undefined}
      onDragOver={(e) => {
        if (!categoryId) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (file) start(file);
      }}
    >
      {value ? (
        <div className={styles.tile}>
          <div className={`qc-light ${styles.preview}`} style={{ cursor: "default" }}>
            <Image src={value} alt="" width={400} height={300} sizes="320px" />
          </div>
          <div className={styles.tileActions}>
            <button type="button" className={`${styles.iconBtn} ${styles.danger}`} aria-label="Quitar imagen" title="Quitar imagen" onClick={() => setConfirm(true)}>
              ✕
            </button>
          </div>
        </div>
      ) : !upload ? (
        <p className={styles.empty}>{categoryId ? "Sin imagen: no aparece en el mosaico. Súbela o arrastra un archivo aquí." : "Guarda la subcategoría para poder subir su imagen."}</p>
      ) : null}
      {upload && (
        <div className={styles.uploadTile} data-error={upload.error ? "" : undefined} role={upload.error ? "alert" : "status"}>
          <span className={styles.uploadName}>{upload.name}</span>
          {upload.error ? (
            <>
              <span className={styles.uploadError}>{upload.error}</span>
              <button type="button" className={styles.linkButton} onClick={() => setUpload(null)}>
                Quitar aviso
              </button>
            </>
          ) : (
            <>
              <progress max={100} value={upload.progress} aria-label={`Subiendo ${upload.name}`} />
              <span className={styles.muted}>{upload.progress < 5 ? "Preparando…" : `Subiendo… ${upload.progress}%`}</span>
            </>
          )}
        </div>
      )}
      {categoryId && (
        <>
          <button type="button" className={styles.uploadButton} onClick={() => input.current?.click()} disabled={!!upload && !upload.error}>
            {value ? "Reemplazar imagen" : "Subir imagen"}
          </button>
          <input
            ref={input}
            type="file"
            accept={ACCEPT_ATTR}
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) start(file);
            }}
          />
        </>
      )}
      <ConfirmDialog
        open={confirm}
        title="¿Quitar la imagen del mosaico?"
        confirmLabel="Quitar"
        tone="danger"
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          if (pathFromPublicUrl(url, value, "categorias") === pending.current) discardPending();
          onChange("");
        }}
      >
        <p>Al guardar, la subcategoría deja de aparecer en el mosaico de su página principal (su página propia sigue igual).</p>
      </ConfirmDialog>
    </div>
  );
}
