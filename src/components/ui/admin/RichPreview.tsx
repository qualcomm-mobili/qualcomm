import { Fragment } from "react";
import { richTextBlocks } from "@/lib/admin/format";
import styles from "./admin.module.css";

/** Vista previa de la descripción corta con el mismo formato que la ficha (negritas, saltos y listas). */
export function RichPreview({ text }: { text: string }) {
  if (!text.trim()) return <p className={styles.muted}>Aquí verás cómo queda el texto.</p>;
  const inline = (t: string) =>
    t.split("\n").map((line, i) => (
      <Fragment key={i}>
        {i > 0 && <br />}
        {line.split("**").map((part, j) => (j % 2 ? <strong key={j}>{part}</strong> : part))}
      </Fragment>
    ));
  return (
    <div className={styles.rich}>
      {richTextBlocks(text).map((b, i) =>
        b.list ? (
          <ul key={i}>
            {b.lines.map((l, j) => (
              <li key={j}>{inline(l)}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{inline(b.lines[0])}</p>
        ),
      )}
    </div>
  );
}
