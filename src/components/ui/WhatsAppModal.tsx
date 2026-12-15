"use client";

import { useState } from "react";
import { useLinkIntercept } from "@/lib/use-link-intercept";
import { useCurrentProductSlug, useProduct } from "@/lib/use-product";
import { LeadForm } from "./LeadForm";
import { Modal } from "./Modal";
import styles from "./WhatsAppModal.module.css";

/**
 * Mini formulario antes de abrir WhatsApp: pide nombre y teléfono para que Qualcomm tenga el contacto aunque la persona
 * no escriba. Lo abren los enlaces con data-whatsapp (botón flotante, footer y fichas).
 */
export function WhatsAppModal() {
  const [link, setLink] = useState<HTMLAnchorElement | null>(null);
  const slug = useCurrentProductSlug();
  const product = useProduct(link ? slug : null);

  useLinkIntercept((a) => "whatsapp" in a.dataset, setLink);

  return (
    <Modal open={link !== null} onClose={() => setLink(null)} opener={link} title="WhatsApp" size="compact">
      {/* Al cerrar se desmonta: también cancela la apertura automática de WhatsApp. */}
      {link && (
        <div className={styles.body}>
          <LeadForm variant="whatsapp" product={product} />
        </div>
      )}
    </Modal>
  );
}
