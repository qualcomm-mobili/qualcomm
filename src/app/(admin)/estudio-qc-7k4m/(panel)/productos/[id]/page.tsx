import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/admin/auth";
import { loadCategories, loadProduct, splitCategories } from "@/lib/admin/data";
import { StatusDot } from "@/components/ui/admin/StatusSelect";
import { STATUS_INFO } from "@/lib/admin/status";
import { ProductForm } from "@/components/ui/admin/ProductForm";
import styles from "@/components/ui/admin/admin.module.css";
import { panelPath } from "@/lib/admin/paths";

export const metadata: Metadata = { title: "Editar producto" };

const NOTICES: Record<string, string> = { creado: "Producto creado en Borrador. Revísalo y cambia su estado cuando esté listo." };

export default async function EditProductPage({ params, searchParams }: PageProps<"/estudio-qc-7k4m/productos/[id]">) {
  const [{ id }, { aviso }] = await Promise.all([params, searchParams]);
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) notFound();
  const { supabase } = await requireAdminPage();
  const [product, categories] = await Promise.all([loadProduct(supabase, productId), loadCategories(supabase)]);
  if (!product) notFound();
  const { main, sub } = splitCategories(product.categoryIds, categories);

  return (
    <>
      <div className={styles.pageHead}>
        <div>
          <Link href={panelPath("productos/")} className={styles.back}>
            ← Productos
          </Link>
          <h1 className={styles.title}>{product.name}</h1>
          <p className={styles.headStatus}>
            <StatusDot status={product.status} /> {STATUS_INFO[product.status].label}
          </p>
        </div>
      </div>
      <ProductForm
        key={product.id}
        product={product}
        categories={categories}
        mainId={main?.id ?? null}
        subId={sub?.id ?? null}
        notice={typeof aviso === "string" ? (NOTICES[aviso] ?? null) : null}
      />
    </>
  );
}
