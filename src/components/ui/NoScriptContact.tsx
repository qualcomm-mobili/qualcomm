import site from "@/content/site.json";
import { phoneHref } from "@/lib/contact";
import styles from "./NoScriptContact.module.css";

/** Sin JavaScript no se puede abrir ContactModal: /?contacto y todas las páginas dan los datos directos. */
export function NoScriptContact() {
  return (
    <noscript>
      <p className={styles.note}>
        Para cotizar, llámanos al <a href={phoneHref}>{site.phone}</a> o escríbenos a <a href={`mailto:${site.email}`}>{site.email}</a>. Showroom: {site.address.join(", ")}.
      </p>
    </noscript>
  );
}
