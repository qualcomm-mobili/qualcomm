import { cache } from "react";
import { CATEGORY_COLUMNS, PRODUCT_COLUMNS, toCategories, toProducts, type Category, type Product } from "./catalog-data";
import { createPublicClient } from "./supabase/public";
import { VISIBLE_STATUSES } from "./product-status";

export type { Category, Product };
export type { ProductImage } from "./catalog-data";

export const productHref = (slug: string) => `/producto/${slug}/`;

/** Cantidad de "Productos que te pueden interesar" del original (loop-grid de 8). */
const RELATED_COUNT = 8;

/**
 * Catálogo completo desde Supabase (solo productos con ficha pública: publicado, próximamente y descontinuado), una vez por render: `cache` de React
 * comparte el resultado entre generateMetadata, la página y sus componentes. Devuelve los mismos datos y
 * funciones que antes se exportaban sueltos sobre los JSON.
 */
export const getCatalog = cache(async () => {
  const db = createPublicClient();
  const [cats, prods] = await Promise.all([
    db.from("categories").select(CATEGORY_COLUMNS).order("sort_order"),
    db
      .from("products")
      .select(PRODUCT_COLUMNS)
      .in("status", VISIBLE_STATUSES)
      .order("sort_order")
      .order("sort_order", { referencedTable: "product_images" }),
  ]);
  if (cats.error) throw new Error(`Supabase (categories): ${cats.error.message}`);
  if (prods.error) throw new Error(`Supabase (products): ${prods.error.message}`);

  const categories = toCategories(cats.data);
  /** Todos los que tienen ficha (y van al sitemap), en el orden de /tienda/ ("Orden por defecto" de WooCommerce). */
  const products = toProducts(prods.data, cats.data);
  /** Los que salen en /tienda/, en las categorías y en relacionados: todos menos los descontinuados. */
  const listedProducts = products.filter((p) => p.status !== "descontinuado");

  const categoryBySlug = new Map(categories.map((c) => [c.slug, c]));
  const productBySlug = new Map(products.map((p) => [p.slug, p]));

  const getCategory = (slug: string) => categoryBySlug.get(slug);
  const getProduct = (slug: string) => productBySlug.get(slug);

  /** Productos de una categoría (directa), en el orden de la tienda; sin descontinuados. */
  const productsInCategory = (slug: string) => listedProducts.filter((p) => p.categories.includes(slug));

  /** Cadena de categorías de la raíz a la indicada, p. ej. [silleria, sillas-visita]. */
  function categoryChain(slug: string | null): Category[] {
    const chain: Category[] = [];
    let c = slug ? categoryBySlug.get(slug) : undefined;
    while (c) {
      chain.unshift(c);
      c = c.parent ? categoryBySlug.get(c.parent) : undefined;
    }
    return chain;
  }

  /** Ruta del archivo WooCommerce de una categoría (lo que enlaza el breadcrumb del original). */
  const archivePath = (c: Category) => `/categoria-producto/${categoryChain(c.slug).map((x) => x.slug).join("/")}/`;

  /** Mosaico de subcategorías de una principal: las que tienen imagen de mosaico, en su orden. */
  const subcategoryTiles = (parent: string) =>
    categories
      .filter((c) => c.parent === parent && c.tile)
      .sort((a, b) => a.tile!.order - b.tile!.order)
      .map((c) => ({ label: c.name, href: c.href, image: c.tile!.image }));

  /** Categorías con página de archivo propia (/categoria-producto/…/). */
  const archiveCategories = () => categories.filter((c) => c.seo);

  /** Lista empezando justo después de `slug` y dando la vuelta (para que cada ficha muestre vecinos distintos). */
  function rotateAfter(list: Product[], slug: string): Product[] {
    const i = list.findIndex((p) => p.slug === slug);
    return i < 0 ? list : [...list.slice(i + 1), ...list.slice(0, i)];
  }

  /**
   * "Productos que te pueden interesar", determinista (en WordPress eran aleatorios):
   * primero de la misma subcategoría y, si faltan, de la misma categoría principal; nunca el producto actual.
   * Dentro de cada grupo, en el orden de la tienda empezando por el siguiente al actual.
   */
  function relatedProducts(product: Product): Product[] {
    const chain = categoryChain(product.primaryCategory);
    if (!chain.length) return [];
    const sub = chain.at(-1)!;
    const main = chain[0];
    const picked: Product[] = [];
    const add = (list: Product[]) => {
      for (const p of rotateAfter(list, product.slug)) {
        if (picked.length >= RELATED_COUNT) return;
        if (p.slug !== product.slug && !picked.includes(p)) picked.push(p);
      }
    };
    add(productsInCategory(sub.slug));
    if (main.slug !== sub.slug) add(productsInCategory(main.slug));
    return picked;
  }

  return {
    categories,
    products,
    listedProducts,
    getCategory,
    getProduct,
    productsInCategory,
    categoryChain,
    archivePath,
    archiveCategories,
    subcategoryTiles,
    relatedProducts,
  };
});
