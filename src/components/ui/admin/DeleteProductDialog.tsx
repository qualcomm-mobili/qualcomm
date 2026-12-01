"use client";

import { useState, useTransition } from "react";
import { deleteProduct } from "@/lib/admin/actions";
import type { ActionResult } from "@/lib/admin/errors";
import { isVisibleStatus, type ProductStatus } from "@/lib/product-status";
import { ConfirmDialog } from "../Dialog";
import { control } from "../Field";
import styles from "./admin.module.css";

const WORD = "Borrar";

type Props = {
  product: { id: number; name: string; slug: string; status: ProductStatus } | null;
  onClose: () => void;
  onDone: (result: ActionResult) => void;
};

/** Borrado con doble confirmación: 1) aviso de qué pasa en el sitio; 2) escribir «Borrar» para activar el botón final. */
export function DeleteProductDialog({ product, onClose, onDone }: Props) {
  const [step, setStep] = useState<1 | 2>(1);
  const [typed, setTyped] = useState("");
  const [pending, start] = useTransition();
  const close = () => {
    setStep(1);
    setTyped("");
    onClose();
  };
  if (!product) return null;
  const visible = isVisibleStatus(product.status);

  return (
    <>
      <ConfirmDialog
        open={step === 1}
        title={`¿Seguro que quieres borrar «${product.name}»?`}
        confirmLabel="Sí, continuar"
        tone="danger"
        onCancel={close}
        onConfirm={() => setStep(2)}
      >
        {visible ? (
          <p>
            <strong>Su página dejará de existir en el sitio:</strong> quien abra <code>/producto/{product.slug}/</code> (o llegue desde Google) verá
            “página no encontrada”, y sale de la tienda, las categorías y el sitemap.
          </p>
        ) : (
          <p>Este producto no se ve en el sitio, así que nada público cambia.</p>
        )}
        <p>Se borran también sus categorías y fotos. No se puede deshacer.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={step === 2}
        title="Último paso"
        confirmLabel="Borrar definitivamente"
        tone="danger"
        pending={pending}
        confirmDisabled={typed.trim() !== WORD}
        onCancel={close}
        onConfirm={() =>
          start(async () => {
            let result: ActionResult;
            try {
              result = await deleteProduct(product.id);
            } catch {
              result = { ok: false, message: "No se pudo borrar. Revisa tu conexión e inténtalo de nuevo." };
            }
            close();
            onDone(result);
          })
        }
      >
        <label className={styles.confirmWord}>
          <span>
            Para confirmar, escribe <strong>{WORD}</strong>:
          </span>
          <input className={control} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label={`Escribe ${WORD} para confirmar`} />
        </label>
      </ConfirmDialog>
    </>
  );
}
