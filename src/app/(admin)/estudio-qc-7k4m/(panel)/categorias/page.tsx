import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPage } from "@/lib/admin/auth";
import { loadCategories } from "@/lib/admin/data";
import styles from "@/components/ui/admin/admin.module.css";
import { panelPath } from "@/lib/admin/paths";

export const metadata: Metadata = { title: "Categorías" };

export default async function CategoriesPage() {
  const { supabase } = await requireAdminPage();
  const categories = await loadCategories(supabase);
  const mains = categories.filter((c) => c.parentId === null);
  const item = (c: (typeof categories)[number]) => (
    <>
      <Link href={panelPath(`categorias/${c.id}/`)}>{c.name}</Link>
      <span className={styles.treeMeta}>{c.href}</span>
    </>
  );

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <h1 className={styles.title}>Categorías</h1>
          <p className={styles.muted}>Puedes cambiar el nombre, la descripción y el SEO. Crear o borrar categorías no está disponible por ahora.</p>
        </div>
      </div>
      <div className={styles.tree}>
        {mains.map((m) => {
          const children = categories.filter((c) => c.parentId === m.id);
          return (
            <section key={m.id} className={styles.treeGroup}>
              <div className={styles.treeItem}>{item(m)}</div>
              {children.length > 0 && (
                <ul>
                  {children.map((c) => (
                    <li key={c.id} className={styles.treeItem}>
                      {item(c)}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
