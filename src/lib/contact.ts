import site from "@/content/site.json";

export const phoneHref = `tel:${site.phone.replace(/[^+\d]/g, "")}`;

/** Enlace wa.me con mensaje prellenado; null mientras no haya número en site.json (whatsapp.number, con lada: 52…). */
export function whatsappHref(message: string = site.whatsapp.message): string | null {
  const number = site.whatsapp.number.replace(/\D/g, "");
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null;
}
