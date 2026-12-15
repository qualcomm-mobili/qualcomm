import styles from "./Heading.module.css";

type Props = {
  as?: "h1" | "h2" | "h3" | "h4" | "p";
  size?: "display" | "h1" | "h2" | "h3" | "h4";
  id?: string;
  className?: string;
  /** Texto del titular; la palabra entre asteriscos va en itálica: "Espacios *de* trabajo". */
  children: string;
};

/** Titular de la identidad nueva (Libre Caslon). display, h1 y h2 van en mayúsculas. */
export function Heading({ as: Tag = "h2", size = "h2", id, className, children }: Props) {
  return (
    <Tag id={id} className={`${styles.heading} ${styles[size]} ${className ?? ""}`}>
      {children.split("*").map((part, i) =>
        i % 2 ? (
          <span key={i} className="qc-connector">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </Tag>
  );
}

/** El mismo texto sin los asteriscos (para aria-label, title…). */
export const plainHeading = (text: string) => text.replaceAll("*", "");
