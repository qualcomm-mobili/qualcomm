"use client";

import { startTransition, useActionState } from "react";
import { login } from "@/lib/admin/actions";
import { Button } from "../Button";
import { Field, control } from "../Field";
import { Notice } from "../Notice";
import styles from "./admin.module.css";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form
      className={styles.loginForm}
      onSubmit={(e) => {
        // Sin el reset automático de <form action>: si falla, el correo se queda escrito.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      {state && !state.ok && <Notice tone="error">{state.message}</Notice>}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Correo electrónico" htmlFor="email">
        <input id="email" name="email" type="email" autoComplete="username" required className={control} />
      </Field>
      <Field label="Contraseña" htmlFor="password">
        <input id="password" name="password" type="password" autoComplete="current-password" required className={control} />
      </Field>
      <Button type="submit" pending={pending} pendingLabel="Entrando…">
        Entrar
      </Button>
    </form>
  );
}
