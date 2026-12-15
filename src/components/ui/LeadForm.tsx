"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import site from "@/content/site.json";
import { phoneHref, whatsappHref } from "@/lib/contact";
import { sendLead } from "@/lib/lead-actions";
import { HONEYPOT, LEAD_FORMS, leadSummary, readLead, validateLead, type LeadErrors, type LeadField, type LeadVariant } from "@/lib/leads";
import { trackLead } from "@/lib/analytics";
import { useQueryParam } from "@/lib/use-query-param";
import { Button } from "./Button";
import { control, describedBy, Field } from "./Field";
import { Notice } from "./Notice";
import styles from "./LeadForm.module.css";

const THANKS = "/gracias-por-contactarnos/";
const PRIVACY = "/aviso-de-privacidad/";

type Props = {
  variant: LeadVariant;
  /** Nombres por slug: con ?producto=slug en la URL, el formulario llega prellenado con ese producto. */
  products?: Record<string, string>;
};

/**
 * Formulario único del sitio (contacto, empresarial y catálogo). Valida en el navegador y otra vez en el servidor;
 * si no se puede enviar, no finge éxito: da teléfono, correo y WhatsApp, y conserva lo escrito.
 */
export function LeadForm({ variant, products }: Props) {
  const { fields, submit } = LEAD_FORMS[variant];
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(sendLead, { status: "idle" });
  // Errores del navegador; null = mandan los del servidor.
  const [clientErrors, setClientErrors] = useState<LeadErrors | null>(null);
  const errors = clientErrors ?? (state.status === "invalid" ? (state.errors ?? {}) : {});
  const slug = useQueryParam("producto");
  const product = slug && products?.[slug];

  useEffect(() => {
    if (state.status !== "ok") return;
    trackLead(variant);
    router.push(THANKS);
  }, [state, variant, router]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const found = validateLead(variant, readLead(variant, data));
    const first = fields.find((f) => found[f.name]);
    setClientErrors(first ? found : null);
    if (first) e.currentTarget.querySelector<HTMLElement>(`[name="${first.name}"]`)?.focus();
    else startTransition(() => action(data));
  }

  const id = (name: string) => `${variant}-${name}`;

  function renderControl(f: LeadField) {
    const common = {
      id: id(f.name),
      name: f.name,
      required: f.required,
      "aria-invalid": errors[f.name] ? true : undefined,
      "aria-describedby": describedBy(id(f.name), { error: errors[f.name] }),
      defaultValue: state.values?.[f.name],
    };
    if (f.type === "select")
      return (
        <select {...common} defaultValue={common.defaultValue ?? ""} className={control}>
          <option value="">Elige una opción</option>
          {f.options!.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      );
    if (f.type === "textarea")
      // key: al conocer el producto (tras hidratar) se vuelve a montar con el mensaje prellenado.
      return <textarea key={product || ""} {...common} defaultValue={common.defaultValue || (product ? `Me interesa el producto ${product}.` : "")} rows={5} className={control} />;
    return <input {...common} type={f.type} autoComplete={f.autoComplete ?? "off"} className={control} />;
  }

  return (
    <form ref={form} action={action} onSubmit={onSubmit} noValidate className={styles.form}>
      <input type="hidden" name="formulario" value={variant} />
      {product && (
        <p className={styles.product}>
          Producto de interés: <strong>{product}</strong>
          <input type="hidden" name="producto" value={slug} />
        </p>
      )}
      {fields.map((f) => (
        <div key={f.name} className={f.full ? styles.full : undefined}>
          {f.type === "consent" ? (
            <div className={styles.consent}>
              <input
                type="checkbox"
                id={id(f.name)}
                name={f.name}
                value="si"
                required
                defaultChecked={state.values?.[f.name] === "si"}
                aria-invalid={errors[f.name] ? true : undefined}
                aria-describedby={describedBy(id(f.name), { error: errors[f.name] })}
              />
              <label htmlFor={id(f.name)}>
                Acepto el{" "}
                <Link href={PRIVACY} target="_blank">
                  aviso de privacidad
                </Link>
              </label>
              {errors[f.name] && (
                <p id={`${id(f.name)}-error`} className={styles.error} role="alert">
                  {errors[f.name]}
                </p>
              )}
            </div>
          ) : (
            <Field label={f.required ? f.label : `${f.label} (opcional)`} htmlFor={id(f.name)} error={errors[f.name]}>
              {renderControl(f)}
            </Field>
          )}
        </div>
      ))}

      <div className={styles.trap} aria-hidden="true">
        <label htmlFor={id(HONEYPOT)}>No llenes este campo</label>
        <input id={id(HONEYPOT)} name={HONEYPOT} tabIndex={-1} autoComplete="off" />
      </div>

      <div className={`${styles.full} ${styles.end}`}>
        {(state.status === "error" || state.status === "limited") && !pending && (
          <Notice tone="error">
            {state.status === "limited"
              ? "Recibimos varios envíos seguidos desde tu conexión. Espera unos minutos o contáctanos directo: "
              : "No pudimos enviar tu mensaje. Contáctanos directo: "}
            <DirectContact body={state.values && leadSummary(variant, state.values)} />
          </Notice>
        )}
        {state.status === "ok" && (
          <Notice tone="success">
            Recibimos tu información. <Link href={THANKS}>Continuar</Link>
          </Notice>
        )}
        <Button type="submit" pending={pending || state.status === "ok"} pendingLabel="Enviando…" className={styles.submit}>
          {submit}
        </Button>
        {!fields.some((f) => f.type === "consent") && (
          <p className={styles.note}>
            Usamos tus datos para responderte. Consulta el <Link href={PRIVACY}>aviso de privacidad</Link>.
          </p>
        )}
      </div>
    </form>
  );
}

/** Teléfono, correo (con lo ya escrito en el cuerpo) y WhatsApp si hay número. */
function DirectContact({ body }: { body?: string }) {
  const whatsapp = whatsappHref(body);
  return (
    <>
      <a href={phoneHref}>{site.phone}</a>
      {whatsapp ? ", " : " o "}
      <a href={`mailto:${site.email}${body ? `?body=${encodeURIComponent(body)}` : ""}`}>{site.email}</a>
      {whatsapp && (
        <>
          {" o "}
          <a href={whatsapp} target="_blank" rel="noopener">
            WhatsApp
          </a>
        </>
      )}
      .
    </>
  );
}
