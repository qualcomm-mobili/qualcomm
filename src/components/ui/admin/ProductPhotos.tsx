"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type DragEvent, type ReactNode } from "react";
import { ACCEPT_ATTR, PHOTO_INFO, type PhotoKind } from "@/lib/admin/photo-rules";
import { ConfirmDialog } from "../Dialog";
import type { FormImage, Upload, usePhotoEditor } from "./usePhotoEditor";
import styles from "./ProductPhotos.module.css";

type Editor = ReturnType<typeof usePhotoEditor>;
type Common = {
  editor: Editor;
  images: FormImage[];
  productName: string;
  /** Si hay motivo, no se puede quitar esa foto (p. ej. la última de un producto visible). */
  removeBlockedReason: (key: string) => string | null;
  /** null = producto sin guardar (todavía no se pueden subir fotos). */
  productId: number | null;
};

const PHOTO_KEY = "application/x-qc-photo";
const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes("Files");

/** Botón "Subir" con <input type=file> escondido. */
function UploadButton({ multiple, onFiles, children, disabled }: { multiple?: boolean; onFiles: (f: File[]) => void; children: ReactNode; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className={styles.uploadButton} onClick={() => input.current?.click()} disabled={disabled}>
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT_ATTR}
        multiple={multiple}
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
}

function UploadTile({ upload, onDismiss }: { upload: Upload; onDismiss: () => void }) {
  return (
    <div className={styles.uploadTile} data-error={upload.error ? "" : undefined} role={upload.error ? "alert" : "status"}>
      <span className={styles.uploadName}>{upload.name}</span>
      {upload.error ? (
        <>
          <span className={styles.uploadError}>{upload.error}</span>
          <button type="button" className={styles.linkButton} onClick={onDismiss}>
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
  );
}

/** Vista ampliada de una foto (diálogo propio). */
function PhotoZoom({ image, onClose }: { image: FormImage | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (image && !d.open) d.showModal();
    if (!image && d.open) d.close();
  }, [image]);
  return (
    <dialog ref={ref} className={styles.zoom} onCancel={onClose} onClick={onClose} aria-label="Foto ampliada">
      {image && (
        <>
          <Image src={image.src} alt={image.alt} width={image.width} height={image.height} sizes="90vw" className={styles.zoomImage} />
          <button type="button" className={styles.zoomClose} aria-label="Cerrar">
            ×
          </button>
        </>
      )}
    </dialog>
  );
}

/** Una foto con su vista previa, tipo, texto alternativo y acciones. */
function PhotoTile({
  image,
  index,
  total,
  common,
  onZoom,
  onAskRemove,
  draggable,
}: {
  image: FormImage;
  index?: number;
  total?: number;
  common: Common;
  onZoom: () => void;
  onAskRemove: () => void;
  draggable?: boolean;
}) {
  const { editor, productName } = common;
  const altId = useId();
  const inGallery = image.kind === "galeria";
  return (
    <div
      className={styles.tile}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData(PHOTO_KEY, image.key);
        e.dataTransfer.effectAllowed = "move";
      }}
      data-photo-key={image.key}
    >
      <button type="button" className={styles.preview} onClick={onZoom} aria-label={`Ampliar foto${image.alt ? `: ${image.alt}` : ""}`}>
        <Image src={image.src} alt="" width={image.width} height={image.height} sizes="(max-width: 600px) 45vw, 200px" />
        {!image.id && <span className={styles.newTag}>Nueva</span>}
      </button>
      <label className={styles.altField} htmlFor={altId}>
        <span>Texto alternativo</span>
        <input id={altId} value={image.alt} placeholder={productName || "Nombre del producto"} onChange={(e) => editor.setAlt(image.key, e.target.value)} />
      </label>
      <div className={styles.tileActions}>
        <label className={styles.kindSelect}>
          <span className={styles.srOnly}>Tipo de foto</span>
          <select value={image.kind} onChange={(e) => editor.move(image.key, e.target.value as PhotoKind)} aria-label="Tipo de foto">
            <option value="catalogo">Catálogo</option>
            <option value="ambiente">Ambiente</option>
            <option value="galeria">Galería</option>
          </select>
        </label>
        {inGallery && total !== undefined && index !== undefined && (
          <>
            <button type="button" className={styles.iconBtn} aria-label="Mover antes" title="Mover antes" disabled={index === 0} onClick={() => editor.reorder(index, index - 1)}>
              ←
            </button>
            <button type="button" className={styles.iconBtn} aria-label="Mover después" title="Mover después" disabled={index === total - 1} onClick={() => editor.reorder(index, index + 1)}>
              →
            </button>
          </>
        )}
        <button type="button" className={`${styles.iconBtn} ${styles.danger}`} aria-label="Quitar foto" title="Quitar foto" onClick={onAskRemove}>
          ✕
        </button>
      </div>
    </div>
  );
}

/** Confirmación al quitar (o explicación si no se puede). */
function useRemove(common: Common) {
  const [target, setTarget] = useState<FormImage | null>(null);
  const reason = target ? common.removeBlockedReason(target.key) : null;
  const dialog = (
    <ConfirmDialog
      open={!!target}
      title={reason ? "No se puede quitar esta foto" : "¿Quitar esta foto?"}
      confirmLabel={reason ? "Entendido" : "Quitar"}
      tone={reason ? "primary" : "danger"}
      onCancel={() => setTarget(null)}
      onConfirm={() => {
        if (!reason && target) common.editor.remove(target.key);
        setTarget(null);
      }}
    >
      {reason ? (
        <p>{reason}</p>
      ) : target?.storagePath ? (
        <p>Se quita del producto al guardar y su archivo se borra.</p>
      ) : (
        <p>Se quita del producto al guardar. El archivo original del sitio no se borra.</p>
      )}
    </ConfirmDialog>
  );
  return { ask: setTarget, dialog };
}

/** Catálogo o ambiente: un solo espacio con subir / reemplazar / quitar. Acepta arrastrar archivos o una foto de la galería. */
export function PhotoSlot({ kind, ...common }: Common & { kind: "catalogo" | "ambiente" }) {
  const image = common.images.find((i) => i.kind === kind) ?? null;
  const uploads = common.editor.uploads.filter((u) => u.kind === kind);
  const [zoom, setZoom] = useState<FormImage | null>(null);
  const [over, setOver] = useState(false);
  const remove = useRemove(common);
  const info = PHOTO_INFO[kind];
  return (
    <section className={styles.section} aria-labelledby={`photo-${kind}`}>
      <h2 id={`photo-${kind}`} className={styles.title}>
        {info.title}
      </h2>
      <p className={styles.description}>{info.description}</p>
      <div
        className={styles.slot}
        data-over={over || undefined}
        onDragOver={(e) => {
          if (!common.productId) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const key = e.dataTransfer.getData(PHOTO_KEY);
          if (key) common.editor.move(key, kind);
          else if (hasFiles(e)) common.editor.upload([...e.dataTransfer.files], kind);
        }}
      >
        {image ? (
          <PhotoTile image={image} common={common} onZoom={() => setZoom(image)} onAskRemove={() => remove.ask(image)} />
        ) : !uploads.length ? (
          <p className={styles.empty}>{common.productId ? "Sin foto. Súbela o arrastra un archivo aquí." : "Guarda el producto para poder agregar fotos."}</p>
        ) : null}
        {uploads.map((u) => (
          <UploadTile key={u.key} upload={u} onDismiss={() => common.editor.dismissUpload(u.key)} />
        ))}
        {common.productId && (
          <UploadButton onFiles={(f) => common.editor.upload(f, kind)}>{image ? "Reemplazar foto" : "Subir foto"}</UploadButton>
        )}
      </div>
      {remove.dialog}
      <PhotoZoom image={zoom} onClose={() => setZoom(null)} />
    </section>
  );
}

/** Galería: varias fotos, ordenables arrastrando o con botones. */
export function PhotoGallery(common: Common) {
  const gallery = common.images.filter((i) => i.kind === "galeria");
  const uploads = common.editor.uploads.filter((u) => u.kind === "galeria");
  const [zoom, setZoom] = useState<FormImage | null>(null);
  const [over, setOver] = useState(false);
  const remove = useRemove(common);
  const info = PHOTO_INFO.galeria;
  return (
    <section className={`${styles.section} ${styles.gallerySection}`} aria-labelledby="photo-galeria">
      <div className={styles.galleryHead}>
        <div>
          <h2 id="photo-galeria" className={styles.title}>
            {info.title}
          </h2>
          <p className={styles.description}>{info.description}</p>
        </div>
        {common.productId && (
          <UploadButton multiple onFiles={(f) => common.editor.upload(f, "galeria")}>
            Subir fotos
          </UploadButton>
        )}
      </div>
      <div
        className={styles.dropzone}
        data-over={over || undefined}
        onDragOver={(e) => {
          if (!common.productId) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const key = e.dataTransfer.getData(PHOTO_KEY);
          if (key) {
            // Soltar sobre una foto: ocupa su lugar. Sobre el fondo: al final. Si venía de catálogo/ambiente, pasa a galería.
            const targetKey = (e.target as HTMLElement).closest<HTMLElement>("[data-photo-key]")?.dataset.photoKey;
            const from = gallery.findIndex((g) => g.key === key);
            if (from < 0) {
              common.editor.move(key, "galeria");
              return;
            }
            const to = targetKey ? gallery.findIndex((g) => g.key === targetKey) : gallery.length - 1;
            if (to >= 0) common.editor.reorder(from, to);
          } else if (hasFiles(e)) common.editor.upload([...e.dataTransfer.files], "galeria");
        }}
      >
        {gallery.length === 0 && !uploads.length && (
          <p className={styles.empty}>
            {common.productId ? "No hay fotos en la galería. Súbelas con el botón o arrástralas aquí (puedes soltar varias a la vez)." : "Guarda el producto para poder agregar fotos."}
          </p>
        )}
        <ol className={styles.grid}>
          {gallery.map((img, i) => (
            <li key={img.key}>
              <PhotoTile image={img} index={i} total={gallery.length} common={common} draggable onZoom={() => setZoom(img)} onAskRemove={() => remove.ask(img)} />
            </li>
          ))}
          {uploads.map((u) => (
            <li key={u.key}>
              <UploadTile upload={u} onDismiss={() => common.editor.dismissUpload(u.key)} />
            </li>
          ))}
        </ol>
        {common.productId && gallery.length > 1 && <p className={styles.hint}>Arrastra las fotos para cambiar el orden, o usa ← →. La primera es la principal de la ficha.</p>}
      </div>
      {remove.dialog}
      <PhotoZoom image={zoom} onClose={() => setZoom(null)} />
    </section>
  );
}
