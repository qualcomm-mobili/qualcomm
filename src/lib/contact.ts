import site from "@/content/site.json";

export const phoneHref = `tel:${site.phone.replace(/[^+\d]/g, "")}`;

/** Enlace que abre ContactModal en cualquier página, con un producto si se indica. */
export const contactHref = (product?: string) => `/?contacto${product ? `&producto=${encodeURIComponent(product)}` : ""}`;
export const isContactHref = (href: string) => /^\/\?contacto(?=$|[=&])/.test(href);

/** Enlace wa.me con mensaje prellenado; null mientras no haya número en site.json (whatsapp.number, con lada: 52…). */
export function whatsappHref(message: string = site.whatsapp.message): string | null {
  const number = site.whatsapp.number.replace(/\D/g, "");
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null;
}

/** "Hola, soy Ana. Me interesa cotizar el producto Uno." */
export function whatsappMessage({ name, product }: { name?: string; product?: string }) {
  const message = product ? `Hola, me interesa cotizar el producto ${product}.` : site.whatsapp.message;
  return name ? message.replace("Hola, me", `Hola, soy ${name}. Me`) : message;
}
