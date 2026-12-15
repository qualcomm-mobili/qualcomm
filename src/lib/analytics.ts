import type { LeadVariant } from "./leads";

/** Contenedor de Google Tag Manager; sin NEXT_PUBLIC_GTM_ID (o con un valor inválido) no se carga ni se registra nada. */
export const GTM_ID = /^GTM-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GTM_ID ?? "") ? process.env.NEXT_PUBLIC_GTM_ID! : null;

/** Evento de formulario enviado, para medir conversiones en GTM. */
export const trackLead = (form: LeadVariant) => push({ event: "lead_submit", form });

/** Clic en un enlace tel: o mailto:. */
export const trackContactClick = (type: "phone" | "email") => push({ event: "contact_click", type });

function push(event: Record<string, unknown>) {
  if (!GTM_ID) return;
  const w = window as typeof window & { dataLayer?: Record<string, unknown>[] };
  (w.dataLayer ??= []).push(event);
}
