import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/admin/auth";
import { loadCategories } from "@/lib/admin/data";
import { CategoryForm } from "@/components/ui/admin/CategoryForm";
import styles from "@/components/ui/admin/admin.module.css";
import { panelPath } from "@/lib/admin/paths";

export const metadata: Metadata = { title: "Editar categoría" };

export default async function EditCategoryPage({ params, searchParams }: PageProps<"/estudio-qc-7k4m/categorias/[id]">) {
  const [{ id }, { aviso }] = await Promise.all([params, searchParams]);
  const categoryId = Number(id);
  if (!Number.isInteger(categoryId) || categoryId <= 0) notFound();
  const { supabase } = await requireAdminPage();
  const categories = await loadCategories(supabase);
  const category = categories.find((c) => c.id === categoryId);
  if (!category) notFound();
  const parent = categories.find((c) => c.id === category.parentId);

  // Dónde se ve: las 6 principales tienen página armada a mano (contenido fijo); su nombre sale en breadcrumbs.
  const usedIn = category.hasArchive
    ? `Su nombre es el título de su página (${category.href}) y aparece en los breadcrumbs de sus productos${parent && category.tileImage ? ` y en el mosaico de ${parent.name}` : ""}.`
    : parent
      ? `Sin página propia (enlaza a ${category.href}). Su nombre aparece en los breadcrumbs de sus productos.`
      : `Su página (${category.href}) tiene contenido fijo que no se edita aquí. El nombre aparece en los breadcrumbs y en los filtros del panel.`;

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <Link href={panelPath("categorias/")} className={styles.back}>
            ← Categorías
          </Link>
          <h1 className={styles.title}>{category.name}</h1>
          {parent && <p className={styles.muted}>Subcategoría de {parent.name}</p>}
        </div>
      </div>
      <CategoryForm
        key={category.id}
        category={category}
        parent={parent ?? null}
        usedIn={usedIn}
        notice={aviso === "creada" ? "Subcategoría creada. Sube su imagen para que aparezca en el mosaico." : null}
      />
    </>
  );
}
