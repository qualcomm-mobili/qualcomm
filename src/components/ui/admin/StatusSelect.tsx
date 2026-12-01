"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ProductStatus } from "@/lib/product-status";
import { STATUS_INFO } from "@/lib/admin/status";
import styles from "./StatusSelect.module.css";

type Props = {
  value: ProductStatus;
  /** Estados que se ofrecen (ya filtrados por las reglas: sin "borrador" si ya se publicó, etc.). */
  options: ProductStatus[];
  /** Opciones visibles pero no elegibles, con el motivo. */
  blocked?: Partial<Record<ProductStatus, string>>;
  onChange: (status: ProductStatus) => void;
  /** Si se da, se envía en el formulario como <input type="hidden">. */
  name?: string;
  disabled?: boolean;
  pending?: boolean;
  size?: "sm" | "md";
  /** Lado del tooltip en escritorio. */
  tipSide?: "left" | "right";
  label?: string;
};

export function StatusDot({ status }: { status: ProductStatus }) {
  return <span className={styles.dot} data-status={status} aria-hidden="true" />;
}

/**
 * Selector de estado con la explicación de cada opción: tooltip al pasar el mouse (escritorio) o ⓘ que la muestra
 * al tocar (celular). Hecho a mano porque un <select> nativo no permite tooltips por opción.
 */
export function StatusSelect({ value, options, blocked = {}, onChange, name, disabled, pending, size = "md", tipSide = "right", label = "Estado" }: Props) {
  const [open, setOpen] = useState(false);
  const [tipFor, setTipFor] = useState<ProductStatus | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        root.current?.querySelector<HTMLButtonElement>("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (s: ProductStatus) => {
    setOpen(false);
    setTipFor(null);
    if (s !== value) onChange(s);
  };

  return (
    <div ref={root} className={`${styles.root} ${size === "sm" ? styles.sm : ""}`} data-tip-side={tipSide}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        className={styles.trigger}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${STATUS_INFO[value].label}`}
        title={STATUS_INFO[value].description}
        disabled={disabled || pending}
        onClick={() => setOpen((o) => !o)}
      >
        <StatusDot status={value} />
        <span className={styles.triggerLabel}>{pending ? "Guardando…" : STATUS_INFO[value].label}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className={styles.chevron}>
          <path d="M3 4.5 6 7.5l3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <ul className={styles.menu} role="listbox" aria-label={label}>
          {options.map((s) => {
            const reason = blocked[s];
            const tipId = `${id}-${s}`;
            return (
              <li key={s} className={styles.option} role="option" aria-selected={s === value} aria-disabled={!!reason || undefined}>
                <button type="button" className={styles.optionMain} disabled={!!reason} aria-describedby={tipId} onClick={() => choose(s)}>
                  <StatusDot status={s} />
                  <span>{STATUS_INFO[s].label}</span>
                  {s === value && <span className={styles.check} aria-hidden="true">✓</span>}
                </button>
                <button
                  type="button"
                  className={styles.info}
                  aria-label={`Qué significa «${STATUS_INFO[s].label}»`}
                  aria-expanded={tipFor === s}
                  onClick={() => setTipFor(tipFor === s ? null : s)}
                >
                  ⓘ
                </button>
                <span id={tipId} role="tooltip" className={styles.tip} data-open={tipFor === s || undefined}>
                  {STATUS_INFO[s].description}
                  {reason && <strong className={styles.tipReason}>{reason}</strong>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
