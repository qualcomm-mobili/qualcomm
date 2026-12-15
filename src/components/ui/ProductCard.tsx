import Link from "next/link";
import { productHref, type Product } from "@/lib/catalog";
import { cardImage } from "@/lib/catalog-data";
import { PUBLIC_STATUS_LABEL } from "@/lib/product-status";
import { Img } from "../Img";
import { Badge } from "./Badge";
import styles from "./ProductCard.module.css";

const SIZES = "(max-width: 767px) 45vw, (max-width: 1023px) 30vw, 302px";

/** Tarjeta de producto: foto de catálogo y, al pasar el cursor, la foto en ambiente si existe. */
export function ProductCard({ product }: { product: Product }) {
  const image = cardImage(product);
  const hover = product.ambientImage && product.ambientImage.src !== image?.src ? product.ambientImage : null;
  return (
    <Link href={productHref(product.slug)} className={styles.card}>
      <span className={styles.media}>
        {image && <Img src={image.src} fill sizes={SIZES} />}
        {hover && <Img src={hover.src} fill sizes={SIZES} className={styles.hover} />}
        {product.status && (
          <span className={styles.status}>
            <Badge>{PUBLIC_STATUS_LABEL[product.status]}</Badge>
          </span>
        )}
      </span>
      <span className={styles.name}>{product.name}</span>
    </Link>
  );
}
