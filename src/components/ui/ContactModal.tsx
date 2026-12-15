"use client";

import { useState } from "react";
import site from "@/content/site.json";
import { isContactHref } from "@/lib/contact";
import { useLinkIntercept } from "@/lib/use-link-intercept";
import { useCurrentProductSlug, useProduct } from "@/lib/use-product";
import { clearQueryParams, useQueryParam } from "@/lib/use-query-param";
import { ContactInfo } from "./ContactInfo";
import { LeadForm } from "./LeadForm";
import { Modal } from "./Modal";
import styles from "./ContactModal.module.css";

/**
 * Contacto en ventana, disponible en todas las páginas. La abre cualquier enlace a /?contacto (sin salir de la página)
 * o llegar con ?contacto en la URL; &producto=slug, o estar en una ficha, prellena el producto.
 */
export function ContactModal() {
  const [link, setLink] = useState<HTMLAnchorElement | null>(null);
  const [round, setRound] = useState(0);
  const [sent, setSent] = useState(false);
  // Después de abrirla una vez el formulario sigue montado: cerrar no borra lo escrito.
  const [used, setUsed] = useState(false);
  const fromUrl = useQueryParam("contacto") !== null;
  const urlProduct = useQueryParam("producto");
  const pageProduct = useCurrentProductSlug();
  const open = fromUrl || link !== null;
  const linkProduct = link && new URL(link.href).searchParams.get("producto");
  const slug = linkProduct ?? (fromUrl ? urlProduct : null) ?? pageProduct;
  const product = useProduct(open || used ? slug : null);

  useLinkIntercept((a) => isContactHref(a.getAttribute("href")!), setLink);

  function onClose() {
    clearQueryParams("contacto", "producto");
    setLink(null);
    setUsed(!sent);
    if (sent) {
      setSent(false);
      setRound(round + 1);
    }
  }

  return (
    <Modal open={open} onClose={onClose} opener={link} title={site.contact.title} size="wide">
      {(open || used) && (
        <div className={styles.grid}>
          <div className={styles.aside}>
            <p>{site.contact.intro}</p>
            <ContactInfo showWhatsapp={false} addressLabel={site.contact.addressLabel} />
          </div>
          <LeadForm key={round} variant="contacto" product={product} onSent={() => setSent(true)} />
        </div>
      )}
    </Modal>
  );
}
