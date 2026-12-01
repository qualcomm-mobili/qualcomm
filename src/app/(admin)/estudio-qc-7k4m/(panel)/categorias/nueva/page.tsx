import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPage } from "@/lib/admin/auth";
import { loadCategories } from "@/lib/admin/data";
import { panelPath } from "@/lib/admin/paths";
import { SUBCATEGORY_PARENTS } from "@/lib/admin/category-rules";
import { CategoryForm } from "@/components/ui/admin/CategoryForm";
import styles from "@/components/ui/admin/admin.module.css";

export const metadata: Metadata = { title: "Nueva subcategoría" };

export default async function NewCategoryPage() {
  const { supabase } = await requireAdminPage();
  const categories = await loadCategories(supabase);
  const parentOptions = SUBCATEGORY_PARENTS.map((slug) => categories.find((c) => c.slug === slug))
    .filter((c) => !!c)
    .map((c) => ({ id: c.id, name: c.name, slug: c.slug }));
  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <Link href={panelPath("categorias/")} className={styles.back}>
            ← Categorías
          </Link>
          <h1 className={styles.title}>Nueva subcategoría</h1>
        </div>
      </div>
      <CategoryForm
        category={null}
        parentOptions={parentOptions}
        usedIn="Tendrá su propia página con sus productos, entra al sitemap y aparece en el mosaico de su principal cuando le subas su imagen."
      />
    </>
  );
}
