import type { Product } from "@/lib/catalog";
import { ProductCard } from "./ProductCard";
import styles from "./ProductGrid.module.css";

/** Cuadrícula de productos: 2 columnas en móvil, 3 en tablet y 4 en desktop. */
export function ProductGrid({ products }: { products: Product[] }) {
  if (!products.length) return <p className={styles.empty}>Por ahora no hay productos en esta categoría.</p>;
  return (
    <ul className={styles.grid}>
      {products.map((p) => (
        <li key={p.slug}>
          <ProductCard product={p} />
        </li>
      ))}
    </ul>
  );
}
