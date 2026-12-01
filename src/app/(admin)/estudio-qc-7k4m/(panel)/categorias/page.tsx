import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPage } from "@/lib/admin/auth";
import { loadCategories } from "@/lib/admin/data";
import { panelPath } from "@/lib/admin/paths";
import { CategoryList } from "@/components/ui/admin/CategoryList";
import styles from "@/components/ui/admin/admin.module.css";

export const metadata: Metadata = { title: "Categorías" };

const NOTICES: Record<string, string> = { borrada: "Subcategoría borrada." };

export default async function CategoriesPage({ searchParams }: PageProps<"/estudio-qc-7k4m/categorias">) {
  const { aviso } = await searchParams;
  const { supabase } = await requireAdminPage();
  const categories = await loadCategories(supabase);
  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <h1 className={styles.title}>Categorías</h1>
          <p className={styles.muted}>Las principales se editan pero no se crean ni se borran. Las subcategorías nuevas van en Sillería o Mobiliario Nacional.</p>
        </div>
        <Link href={panelPath("categorias/nueva/")} className={styles.buttonLink}>
          + Nueva subcategoría
        </Link>
      </div>
      <CategoryList categories={categories} notice={typeof aviso === "string" ? (NOTICES[aviso] ?? null) : null} />
    </>
  );
}
