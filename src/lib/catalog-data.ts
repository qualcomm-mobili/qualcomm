// Tipos del catálogo y traducción filas de Supabase ⇄ objetos que usan las páginas.
// Sin imports en tiempo de ejecución (solo `import type`) para que también lo carguen los scripts de Node
// (scripts/db/seed.mjs y check-seed.mjs) y verifiquen exactamente esta lógica.
import type { PageSeo } from "./seo";
import type { Tables } from "./supabase/types";
import type { VisibleStatus } from "./product-status";

export type Category = {
  slug: string;
  name: string;
  parent: string | null;
  href: string;
  description: string;
  image?: string;
  /** Solo las categorías con archivo propio en /categoria-producto/…/ */
  seo?: PageSeo;
  /** "elementor": plantilla de archivo de Elementor; "woocommerce": plantilla por defecto (como /tienda/). */
  layout?: "elementor" | "woocommerce";
  /** Mosaico en la página de su principal (solo subcategorías que tienen imagen de mosaico). */
  tile?: { image: string; order: number };
};

/** Foto pública. width/height solo en las del bucket (las de /wp-content/ los toman de media.json). */
export type ProductImage = { src: string; alt: string; width?: number; height?: number };

export type Product = {
  slug: string;
  name: string;
  categories: string[];
  /** Categoría que muestra el breadcrumb del original. */
  primaryCategory: string | null;
  shortDescription: string;
  description?: string;
  /** Fotos de la ficha: la galería; si está vacía, catálogo y ambiente. */
  images: ProductImage[];
  /** Foto de catálogo (sin fondo): la de las tarjetas. Solo si existe. */
  catalogImage?: ProductImage;
  /** Foto en ambiente: miniatura del panel, og:image por defecto (y hover de tarjetas en el rediseño). Solo si existe. */
  ambientImage?: ProductImage;
  /** Solo si no es "publicado": la ficha se ve con etiqueta (proximamente) o fuera de listados (descontinuado). */
  status?: Exclude<VisibleStatus, "publicado">;
  seo: PageSeo & { published?: string; modified?: string };
};

export const CATEGORY_COLUMNS =
  "id, slug, name, parent_id, href, description, image, layout, has_archive, seo_title, seo_description, seo_og_description, seo_og_image, sort_order, tile_image, tile_order";
export const PRODUCT_COLUMNS =
  "id, slug, name, short_description, description, primary_category_id, seo_title, seo_description, og_image, status, published_at, updated_at, sort_order, product_categories(category_id), product_images(src, alt, width, height, sort_order, kind, storage_path)";

type CategoryRow = Pick<Tables<"categories">, "id" | "slug" | "name" | "parent_id" | "href" | "description" | "image" | "layout" | "has_archive" | "seo_title" | "seo_description" | "seo_og_description" | "seo_og_image" | "sort_order" | "tile_image" | "tile_order">;
type ProductRow = Pick<Tables<"products">, "id" | "slug" | "name" | "short_description" | "description" | "primary_category_id" | "seo_title" | "seo_description" | "og_image" | "status" | "published_at" | "updated_at" | "sort_order"> & {
  product_categories: Pick<Tables<"product_categories">, "category_id">[];
  product_images: Pick<Tables<"product_images">, "src" | "alt" | "width" | "height" | "sort_order" | "kind" | "storage_path">[];
};

// ---------- Valores calculados (null en la BD = usar estos) ----------

export const defaultProductTitle = (name: string) => `${name} - Qualcomm Mobili Italiani`;
/** Título SEO calculado de una subcategoría (el formato de las existentes, con raya). */
export const defaultCategoryTitle = (name: string) => `${name} – Qualcomm Mobili Italiani`;

/** short_description sin formato, como la meta description de Rank Math: sin **, sin "- " y en un renglón. */
/** Foto de las tarjetas (tienda, categorías, relacionados): catálogo → primera de galería → ambiente. */
export const cardImage = (p: Pick<Product, "catalogImage" | "images">) => p.catalogImage ?? p.images[0];

/** Todas las fotos públicas distintas del producto (sitemap y JSON-LD). */
export const allImages = (p: Pick<Product, "images" | "catalogImage" | "ambientImage">) =>
  [...p.images, p.catalogImage, p.ambientImage].filter((i, n, list): i is ProductImage => !!i && list.findIndex((j) => j?.src === i.src) === n);

export const plainText = (text: string) =>
  text
    .replace(/\*\*/g, "")
    .split("\n")
    .map((l) => l.replace(/^- /, "").trim())
    .filter(Boolean)
    .join(" ");

/** Fecha ISO con el offset de Ciudad de México, como la publicaba WordPress: 2023-11-26T14:29:16-06:00. */
export function toMexicoIso(value: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Mexico_City",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
      timeZoneName: "longOffset",
    })
      .formatToParts(new Date(value))
      .map((p) => [p.type, p.value]),
  );
  const offset = parts.timeZoneName === "GMT" ? "+00:00" : parts.timeZoneName.replace("GMT", "");
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${offset}`;
}

// ---------- Filas → objetos ----------

export function toCategories(rows: CategoryRow[]): Category[] {
  const slugById = new Map(rows.map((r) => [r.id, r.slug]));
  return [...rows]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((r) => ({
      slug: r.slug,
      name: r.name,
      parent: r.parent_id === null ? null : (slugById.get(r.parent_id) ?? null),
      href: r.href,
      description: r.description,
      ...(r.image ? { image: r.image } : {}),
      ...(r.has_archive
        ? {
            seo: {
              title: r.seo_title ?? defaultCategoryTitle(r.name),
              description: r.seo_description ?? "",
              canonical: r.href,
              ogType: "article",
              ...(r.seo_og_image ? { ogImage: r.seo_og_image } : {}),
              ...(r.seo_og_description !== null ? { ogDescription: r.seo_og_description } : {}),
            },
          }
        : {}),
      ...(r.layout ? { layout: r.layout as Category["layout"] } : {}),
      ...(r.tile_image ? { tile: { image: r.tile_image, order: r.tile_order } } : {}),
    }));
}

export function toProducts(rows: ProductRow[], categoryRows: Pick<CategoryRow, "id" | "slug" | "sort_order">[]): Product[] {
  const catById = new Map(categoryRows.map((c) => [c.id, c]));
  return [...rows]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((r) => {
      const all = [...r.product_images].sort((a, b) => a.sort_order - b.sort_order);
      const toImage = (i: (typeof all)[number]): ProductImage => ({ src: i.src, alt: i.alt, ...(i.storage_path ? { width: i.width, height: i.height } : {}) });
      const gallery = all.filter((i) => i.kind === "galeria").map(toImage);
      const catalogRow = all.find((i) => i.kind === "catalogo");
      const ambientRow = all.find((i) => i.kind === "ambiente");
      const catalogImage = catalogRow && toImage(catalogRow);
      const ambientImage = ambientRow && toImage(ambientRow);
      const images = gallery.length ? gallery : [catalogImage, ambientImage].filter((i): i is ProductImage => !!i);
      const categories = r.product_categories
        .map((pc) => catById.get(pc.category_id))
        .filter((c) => !!c)
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((c) => c.slug);
      // og:image por defecto: ambiente → catálogo → primera de galería.
      const ogImage = r.og_image ?? (ambientImage ?? catalogImage ?? gallery[0])?.src;
      return {
        slug: r.slug,
        name: r.name,
        categories,
        primaryCategory: r.primary_category_id === null ? null : (catById.get(r.primary_category_id)?.slug ?? null),
        shortDescription: r.short_description,
        ...(r.description ? { description: r.description } : {}),
        images,
        ...(catalogImage ? { catalogImage } : {}),
        ...(ambientImage ? { ambientImage } : {}),
        ...(r.status === "proximamente" || r.status === "descontinuado" ? { status: r.status } : {}),
        seo: {
          title: r.seo_title ?? defaultProductTitle(r.name),
          description: r.seo_description ?? plainText(r.short_description),
          canonical: `/producto/${r.slug}/`,
          ogType: "product",
          ...(ogImage ? { ogImage } : {}),
          ...(r.published_at ? { published: toMexicoIso(r.published_at) } : {}),
          modified: toMexicoIso(r.updated_at),
        },
      };
    });
}
