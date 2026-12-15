"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Heading } from "./Heading";
import { Icon } from "./Icon";
import styles from "./Modal.module.css";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Quien la abrió: recibe el foco al cerrar (Safari no enfoca los enlaces al hacer clic). */
  opener?: HTMLElement | null;
  title: string;
  /** "wide": formulario con datos al lado, pantalla completa en móvil. "compact": angosta, hoja inferior en móvil. */
  size: "wide" | "compact";
  children: ReactNode;
};

/** Ventana sobre <dialog> nativo: foco atrapado, fondo inerte y Esc cierra. El scroll se bloquea en globals.css. */
export function Modal({ open, onClose, opener, title, size, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const titleId = useId();

  useEffect(() => {
    if (!open || ref.current?.open) return;
    const root = document.documentElement;
    root.style.setProperty("--scrollbar-width", `${window.innerWidth - root.clientWidth}px`);
    ref.current?.showModal();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`${styles.root} ${styles[size]}`}
      aria-modal="true"
      aria-labelledby={titleId}
      onClose={() => {
        onClose();
        // Si el enlace ya no se ve (estaba en el menú móvil), queda el foco que devuelve el navegador.
        if (opener?.checkVisibility?.()) opener.focus({ preventScroll: true });
      }}
      // Solo cierra si el clic empezó y terminó fuera (seleccionar texto y soltar afuera no cuenta).
      onPointerDown={(e) => {
        pressedOutside.current = e.target === e.currentTarget;
      }}
      onClick={(e) => e.target === e.currentTarget && pressedOutside.current && ref.current?.close()}
    >
      <div className={styles.panel}>
        <div className={styles.head}>
          <Heading id={titleId} size="h3">
            {title}
          </Heading>
          <button type="button" className={styles.close} aria-label="Cerrar" onClick={() => ref.current?.close()}>
            <Icon name="close" size={24} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
