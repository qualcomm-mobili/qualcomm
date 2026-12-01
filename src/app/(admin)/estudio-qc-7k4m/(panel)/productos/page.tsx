import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPage } from "@/lib/admin/auth";
import { loadCategories, loadProductRows } from "@/lib/admin/data";
import { searchKey } from "@/lib/admin/format";
import { STATUS_INFO, STATUS_ORDER, STATUS_PLURAL } from "@/lib/admin/status";
import { ProductList } from "@/components/ui/admin/ProductList";
import styles from "@/components/ui/admin/admin.module.css";
import { panelPath } from "@/lib/admin/paths";

export const metadata: Metadata = { title: "Productos" };

const NOTICES: Record<string, string> = { borrado: "Producto borrado." };
const param = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function ProductsPage({ searchParams }: PageProps<"/estudio-qc-7k4m/productos">) {
  const sp = await searchParams;
  const filters = { q: param(sp.q).trim(), categoria: param(sp.categoria), estado: param(sp.estado) };
  const { supabase } = await requireAdminPage();
  const [categories, all] = await Promise.all([loadCategories(supabase), loadProductRows(supabase)]);

  const byId = new Map(categories.map((c) => [c.id, c]));
  const label = (id: number | null) => {
    const c = id ? byId.get(id) : undefined;
    if (!c) return "";
    const parent = c.parentId ? byId.get(c.parentId) : undefined;
    return parent ? `${parent.name} › ${c.name}` : c.name;
  };

  const q = searchKey(filters.q);
  const categoryId = Number(filters.categoria) || null;
  const rows = all
    .filter((p) => !q || searchKey(p.name).includes(q))
    .filter((p) => !categoryId || p.categoryIds.includes(categoryId))
    .filter((p) => !filters.estado || p.status === filters.estado)
    .map((p) => ({ ...p, categoryLabel: label(p.primaryCategoryId) }));

  // Principales y, debajo de cada una, sus subcategorías.
  const categoryOptions = categories
    .filter((c) => c.parentId === null)
    .flatMap((m) => [{ id: m.id, label: m.name, depth: 0 }, ...categories.filter((c) => c.parentId === m.id).map((c) => ({ id: c.id, label: c.name, depth: 1 }))]);

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <h1 className={styles.title}>Productos</h1>
          <p className={styles.muted}>
            {STATUS_ORDER.map((s) => ({ s, n: all.filter((p) => p.status === s).length }))
              .filter(({ n }) => n > 0)
              .map(({ s, n }) => `${n} ${n === 1 ? STATUS_INFO[s].label.toLowerCase() : STATUS_PLURAL[s]}`)
              .join(" · ")}
          </p>
        </div>
        <Link href={panelPath("productos/nuevo/")} className={styles.buttonLink}>
          + Nuevo producto
        </Link>
      </div>
      <ProductList rows={rows} total={all.length} categoryOptions={categoryOptions} filters={filters} notice={NOTICES[param(sp.aviso)] ?? null} />
    </>
  );
}
