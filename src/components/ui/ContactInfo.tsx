import site from "@/content/site.json";
import { phoneHref, whatsappHref } from "@/lib/contact";
import styles from "./ContactInfo.module.css";

/** Teléfono, correo, WhatsApp (si hay número) y dirección. */
export function ContactInfo({ address = true }: { address?: boolean }) {
  const whatsapp = whatsappHref();
  return (
    <dl className={styles.list}>
      <div>
        <dt>Teléfono</dt>
        <dd>
          <a href={phoneHref}>{site.phone}</a>
        </dd>
      </div>
      <div>
        <dt>Correo</dt>
        <dd>
          <a href={`mailto:${site.email}`}>{site.email}</a>
        </dd>
      </div>
      {whatsapp && (
        <div>
          <dt>WhatsApp</dt>
          <dd>
            <a href={whatsapp} target="_blank" rel="noopener">
              Escríbenos por WhatsApp
            </a>
          </dd>
        </div>
      )}
      {address && (
        <div>
          <dt>Dirección</dt>
          <dd>
            <address className={styles.address}>
              {site.address.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </address>
          </dd>
        </div>
      )}
    </dl>
  );
}
