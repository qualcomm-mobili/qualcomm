"use client";

import { startTransition, useActionState, useCallback, useState } from "react";
import { changePassword } from "@/lib/admin/actions";
import type { ActionResult } from "@/lib/admin/errors";
import { MIN_PASSWORD_LENGTH } from "@/lib/admin/format";
import { Button } from "../Button";
import { Field, control, describedBy } from "../Field";
import { Toast } from "../Toast";
import styles from "./admin.module.css";

/** Cambiar la propia contraseña (la actual y la nueva dos veces). */
export function PasswordForm() {
  const [state, action, saving] = useActionState(changePassword, null);
  const [toast, setToast] = useState<ActionResult | null>(null);
  const [formKey, setFormKey] = useState(0);
  const closeToast = useCallback(() => setToast(null), []);
  const errors = state?.ok === false ? (state.fields ?? {}) : {};

  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state) {
      setToast(state);
      if (state.ok) setFormKey((k) => k + 1); // vacía los campos
    }
  }

  const input = (id: string, label: string, autoComplete: string, hint?: string) => (
    <Field label={label} htmlFor={id} error={errors[id]} hint={hint}>
      <input
        id={id}
        name={id}
        type="password"
        className={control}
        autoComplete={autoComplete}
        required
        aria-invalid={!!errors[id] || undefined}
        aria-describedby={describedBy(id, { hint: !!hint, error: errors[id] })}
      />
    </Field>
  );

  return (
    <form
      key={formKey}
      className={`${styles.card} ${styles.narrowCard}`}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <h2 className={styles.cardTitle}>Cambiar contraseña</h2>
      {input("current", "Contraseña actual", "current-password")}
      {input("new", "Nueva contraseña", "new-password", `Al menos ${MIN_PASSWORD_LENGTH} caracteres. Mejor una frase fácil de recordar para ti y difícil de adivinar.`)}
      {input("repeat", "Repite la nueva contraseña", "new-password")}
      <div>
        <Button type="submit" pending={saving} pendingLabel="Guardando…">
          Cambiar contraseña
        </Button>
      </div>
      <Toast message={toast?.message ?? null} tone={toast?.ok === false ? "error" : "success"} onClose={closeToast} />
    </form>
  );
}
