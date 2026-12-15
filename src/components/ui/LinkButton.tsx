import Link from "next/link";
import type { ReactNode } from "react";
import { isContactHref } from "@/lib/contact";
import { Icon } from "./Icon";
import base from "./Button.module.css";
import styles from "./LinkButton.module.css";

type Props = {
  href: string;
  /** "text": enlace subrayado con flecha. */
  variant?: "primary" | "secondary" | "text";
  size?: "sm" | "md" | "lg";
  /** Abre en otra pestaña (PDF, WhatsApp). */
  external?: boolean;
  className?: string;
  "aria-current"?: "page";
  children: ReactNode;
};

/** Enlace con apariencia de botón (mismos estilos que <Button>). */
export function LinkButton({ href, variant = "primary", size = "md", external, className, children, ...rest }: Props) {
  const cls =
    variant === "text"
      ? `${styles.text} ${className ?? ""}`
      : `${base.button} ${variant === "primary" ? base.primary : styles.secondary} ${size === "sm" ? base.sm : ""} ${size === "lg" ? styles.lg : ""} ${className ?? ""}`;
  const content = (
    <>
      {children}
      {variant === "text" && <Icon name="arrowRight" size={18} />}
    </>
  );
  // mailto:, tel:, anclas y /?contacto (abre ContactModal) no pasan por el router.
  if (external || !href.startsWith("/") || isContactHref(href))
    return (
      <a href={href} className={cls} {...(external ? { target: "_blank", rel: "noopener" } : {})} {...rest}>
        {content}
      </a>
    );
  return (
    <Link href={href} className={cls} {...rest}>
      {content}
    </Link>
  );
}
