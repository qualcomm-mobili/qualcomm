"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import site from "@/content/site.json";
import { trackLead } from "@/lib/analytics";
import { phoneHref, whatsappHref, whatsappMessage } from "@/lib/contact";
import { sendLead, type LeadResult } from "@/lib/lead-actions";
import { HONEYPOT, LEAD_FORMS, leadRows, leadSummary, readLead, validateLead, type LeadErrors, type LeadField, type LeadValues, type LeadVariant } from "@/lib/leads";
import type { LeadProduct } from "@/lib/use-product";
import { Button } from "./Button";
import { control, describedBy, Field } from "./Field";
import { Heading } from "./Heading";
import { Notice } from "./Notice";
import { SuccessCheck } from "./SuccessCheck";
import styles from "./LeadForm.module.css";

const PRIVACY = "/aviso-de-privacidad/";
/** WhatsApp nunca espera más que esto a que se registre el contacto. */
const WHATSAPP_WAIT_MS = 4000;
const WHATSAPP_OPEN_MS = 1500;

type Props = {
  variant: LeadVariant;
  /** Producto de interés; puede llegar después de montar (se consulta su nombre). */
  product?: LeadProduct | null;
  onSent?: () => void;
};

/**
 * Formulario único del sitio (contacto, empresarial, catálogo y WhatsApp) en tres pasos: llenar, confirmar y éxito.
 * Valida en el navegador y otra vez en el servidor. Si no se puede enviar no finge éxito: da los datos directos y
 * conserva lo escrito. La excepción es WhatsApp, que se abre aunque el registro falle.
 */
export function LeadForm({ variant, product, onSent }: Props) {
  const { fields, submit } = LEAD_FORMS[variant];
  const form = useRef<HTMLFormElement>(null);
  const stepTitle = useRef<HTMLDivElement>(null);
  const [errors, setErrors] = useState<LeadErrors>({});
  /** Datos por confirmar; null = llenando. */
  const [review, setReview] = useState<LeadValues | null>(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<"error" | "limited" | null>(null);
  const [done, setDone] = useState(false);
  const step = done ? "done" : review ? "review" : "form";

  // Al pasar a confirmar o a éxito, el foco va al título del paso (y el lector lo anuncia).
  useEffect(() => {
    if (step !== "form") stepTitle.current?.focus();
  }, [step]);

  // El nombre del producto se conoce después de montar: prellena el mensaje si sigue vacío.
  const productName = product?.name;
  useEffect(() => {
    const message = form.current?.querySelector<HTMLTextAreaElement>('textarea[name="mensaje"]');
    if (productName && message && (!message.value || message.value === message.dataset.prefill)) message.value = message.dataset.prefill = `Me interesa el producto ${productName}.`;
  }, [productName]);

  function edit(found: LeadErrors = {}) {
    const target = fields.find((f) => found[f.name]) ?? fields[0];
    // Se pinta de inmediato: el campo está oculto durante la confirmación y oculto no recibe el foco.
    flushSync(() => {
      setErrors(found);
      setFailure(null);
      setReview(null);
    });
    form.current?.querySelector<HTMLElement>(`[name="${target.name}"]`)?.focus();
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (review) return;
    const values = readLead(variant, new FormData(e.currentTarget));
    const found = validateLead(variant, values);
    if (Object.keys(found).length) return edit(found);
    setErrors({});
    setReview(values);
  }

  async function confirm() {
    setPending(true);
    setFailure(null);
    const sending: Promise<LeadResult> = sendLead(new FormData(form.current!)).catch(() => ({ status: "error" }));
    sending.then((r) => r.status === "ok" && trackLead(variant));
    if (variant === "whatsapp") {
      await Promise.race([sending, new Promise((r) => setTimeout(r, WHATSAPP_WAIT_MS))]);
      setDone(true);
      return;
    }
    const result = await sending;
    setPending(false);
    if (result.status === "ok") {
      setDone(true);
      onSent?.();
    } else if (result.status === "invalid") edit(result.errors);
    else setFailure(result.status);
  }

  if (done)
    return (
      <div className={styles.done}>
        <SuccessCheck />
        <div ref={stepTitle} tabIndex={-1} className={styles.doneText}>
          {variant === "whatsapp" ? (
            <OpenWhatsApp href={whatsappHref(whatsappMessage({ name: review?.nombre, product: productName }))!} />
          ) : (
            <>
              <Heading as="h3" size="h3">
                ¡Gracias!
              </Heading>
              <p>Tu información ha sido enviada correctamente. Uno de nuestros agentes estará respondiendo a la brevedad posible.</p>
            </>
          )}
        </div>
      </div>
    );

  const id = (name: string) => `${variant}-${name}`;

  function renderControl(f: LeadField) {
    const common = {
      id: id(f.name),
      name: f.name,
      required: f.required,
      "aria-invalid": errors[f.name] ? true : undefined,
      "aria-describedby": describedBy(id(f.name), { error: errors[f.name] }),
    };
    if (f.type === "select")
      return (
        <select {...common} defaultValue="" className={control}>
          <option value="">Elige una opción</option>
          {f.options!.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      );
    if (f.type === "textarea") return <textarea {...common} rows={variant === "contacto" ? 3 : 5} className={control} />;
    return <input {...common} type={f.type} autoComplete={f.autoComplete ?? "off"} className={control} />;
  }

  return (
    <form ref={form} onSubmit={onSubmit} noValidate className={styles.form}>
      <input type="hidden" name="formulario" value={variant} />
      {product && <input type="hidden" name="producto" value={product.slug} />}

      <div className={styles.fields} hidden={step !== "form"}>
        {variant === "whatsapp" && <p className={styles.full}>Déjanos tus datos y abrimos la conversación.</p>}
        {product && (
          <p className={styles.product}>
            Producto de interés: <strong>{product.name}</strong>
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
          <Button type="submit" className={styles.submit}>
            {submit}
          </Button>
          {!fields.some((f) => f.type === "consent") && (
            <p className={styles.note}>
              Usamos tus datos para responderte. Consulta el{" "}
              <Link href={PRIVACY} target="_blank">
                aviso de privacidad
              </Link>
              .
            </p>
          )}
          <noscript>
            <p className={styles.note}>
              Este formulario necesita JavaScript. Contáctanos directo: <DirectContact />
            </p>
          </noscript>
        </div>
      </div>

      {review && (
        <div className={styles.review}>
          <div ref={stepTitle} tabIndex={-1} className={styles.reviewTitle}>
            <Heading as="h3" size="h4">
              Confirma tus datos
            </Heading>
          </div>
          <dl className={styles.rows}>
            {[...(product ? [["Producto", product.name]] : []), ...leadRows(variant, review)].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {failure && (
            <Notice tone="error">
              {failure === "limited"
                ? "Recibimos varios envíos seguidos desde tu conexión. Espera unos minutos o contáctanos directo: "
                : "No pudimos enviar tu mensaje. Contáctanos directo: "}
              <DirectContact body={leadSummary(variant, review)} />
            </Notice>
          )}
          <div className={styles.actions}>
            <Button variant="secondary" className={styles.submit} disabled={pending} onClick={() => edit()}>
              Editar
            </Button>
            <Button className={styles.submit} pending={pending} pendingLabel="Enviando…" onClick={confirm}>
              Confirmar y enviar
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}

/** Abre WhatsApp poco después del éxito; si la persona cierra antes la ventana, se cancela. */
function OpenWhatsApp({ href }: { href: string }) {
  useEffect(() => {
    const timer = setTimeout(() => window.location.assign(href), WHATSAPP_OPEN_MS);
    return () => clearTimeout(timer);
  }, [href]);
  return (
    <>
      <Heading as="h3" size="h3">
        Listo
      </Heading>
      <p>
        Se abrirá WhatsApp. Si no se abre, <a href={href}>haz clic aquí</a>.
      </p>
    </>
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
