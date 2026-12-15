"use server";

import { headers } from "next/headers";
import site from "@/content/site.json";
import { getCatalog, productHref } from "./catalog";
import { HONEYPOT, isLeadVariant, leadSummary, readLead, validateLead, type LeadErrors, type LeadValues, type LeadVariant } from "./leads";

export type LeadResult = {
  /** "error": no se pudo enviar (faltan variables, falló Resend, bot…): se ofrecen los datos de contacto directo. */
  status: "invalid" | "limited" | "error" | "ok";
  errors?: LeadErrors;
};

// Límite básico: envíos por IP en memoria de la instancia (Vercel puede tener varias; frena abusos simples).
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function overLimit(ip: string) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) return true;
  hits.set(ip, [...recent, now]);
  return false;
}

const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

const subject = (variant: LeadVariant, v: LeadValues, product?: string) =>
  oneLine(
    variant === "empresarial"
      ? `Cotización empresarial – ${v.empresa}`
      : variant === "catalogo"
        ? `Solicitud de catálogo – ${v.nombre}`
        : variant === "whatsapp"
          ? `WhatsApp – ${v.nombre}${product ? ` (${product})` : ""}`
          : `${product ? `Interés en ${product}` : "Contacto"} – ${v.empresa || v.nombre}`,
  );

/** Recibe cualquiera de los formularios (LeadForm) y lo manda por correo con la API de Resend. */
export async function sendLead(data: FormData): Promise<LeadResult> {
  const variant = data.get("formulario");
  if (!isLeadVariant(variant)) return { status: "error" };
  const values = readLead(variant, data);
  const errors = validateLead(variant, values);
  if (Object.keys(errors).length) return { status: "invalid", errors };
  if (data.get(HONEYPOT)) return { status: "error" };

  const { RESEND_API_KEY, LEADS_TO_EMAIL, LEADS_FROM_EMAIL } = process.env;
  if (!RESEND_API_KEY || !LEADS_TO_EMAIL || !LEADS_FROM_EMAIL) {
    console.error("Formulario sin enviar: faltan RESEND_API_KEY, LEADS_TO_EMAIL o LEADS_FROM_EMAIL.");
    return { status: "error" };
  }

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (overLimit(ip)) return { status: "limited" };

  // El producto llega como slug y se busca en el catálogo: nunca se copia texto libre de la URL al correo.
  const slug = data.get("producto");
  let product: { name: string; url: string } | undefined;
  if (typeof slug === "string" && slug) {
    try {
      const found = (await getCatalog()).getProduct(slug);
      if (found) product = { name: found.name, url: new URL(productHref(found.slug), site.url).toString() };
    } catch {
      // Sin catálogo no se pierde el mensaje: la página de origen también lleva el slug.
    }
  }

  const text = [
    variant === "whatsapp" && "Esta persona abrió WhatsApp desde el sitio. Si no escribe, contáctala:",
    leadSummary(variant, values),
    product && `Producto: ${product.name} (${product.url})`,
    `Página de origen: ${h.get("referer") ?? "desconocida"}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: LEADS_FROM_EMAIL,
        to: LEADS_TO_EMAIL.split(",").map((e) => e.trim()),
        ...(values.correo ? { reply_to: values.correo } : {}),
        subject: subject(variant, values, product?.name),
        text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Resend respondió ${res.status}`);
  } catch (e) {
    console.error("Formulario sin enviar:", e instanceof Error ? e.message : e);
    return { status: "error" };
  }
  return { status: "ok" };
}
