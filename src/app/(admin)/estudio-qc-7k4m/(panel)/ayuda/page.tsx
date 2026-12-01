import type { Metadata } from "next";
import { Fragment } from "react";
import { requireAdminPage } from "@/lib/admin/auth";
import { GUIDE, GUIDE_INTRO, GUIDE_TITLE } from "@/lib/admin/guide";
import styles from "@/components/ui/admin/admin.module.css";

export const metadata: Metadata = { title: "Ayuda" };

/** **negrita** → <strong>. */
const inline = (text: string) => text.split("**").map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <Fragment key={i}>{part}</Fragment>));

/** Guía del panel (misma fuente que docs/guia-panel.md). */
export default async function HelpPage() {
  await requireAdminPage();
  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <h1 className={styles.title}>{GUIDE_TITLE}</h1>
          <p className={styles.muted}>{GUIDE_INTRO}</p>
        </div>
      </div>
      <div className={styles.guide}>
        <nav className={`${styles.card} ${styles.guideToc}`} aria-label="Temas de la guía">
          <ol>
            {GUIDE.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.title}</a>
              </li>
            ))}
          </ol>
        </nav>
        <div className={styles.guideBody}>
          {GUIDE.map((s) => (
            <section key={s.id} id={s.id} className={styles.card} aria-labelledby={`h-${s.id}`}>
              <h2 id={`h-${s.id}`} className={styles.cardTitle}>
                {s.title}
              </h2>
              {s.blocks.map((b, i) =>
                "p" in b ? (
                  <p key={i} className={styles.guideText}>
                    {inline(b.p)}
                  </p>
                ) : (
                  <ul key={i} className={styles.guideList}>
                    {b.ul.map((li, j) => (
                      <li key={j}>{inline(li)}</li>
                    ))}
                  </ul>
                ),
              )}
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
