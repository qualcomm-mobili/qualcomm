import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPage } from "@/lib/admin/auth";
import { loadCategories } from "@/lib/admin/data";
import { ProductForm } from "@/components/ui/admin/ProductForm";
import styles from "@/components/ui/admin/admin.module.css";
import { panelPath } from "@/lib/admin/paths";

export const metadata: Metadata = { title: "Nuevo producto" };

export default async function NewProductPage() {
  const { supabase } = await requireAdminPage();
  const categories = await loadCategories(supabase);
  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <Link href={panelPath("productos/")} className={styles.back}>
            ← Productos
          </Link>
          <h1 className={styles.title}>Nuevo producto</h1>
        </div>
      </div>
      <ProductForm product={null} categories={categories} mainId={null} subId={null} />
    </>
  );
}
