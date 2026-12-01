import "server-only";
import type { ProductStatus } from "@/lib/product-status";
import { shareImage, type PhotoKind } from "./photo-rules";
import type { getSession } from "./auth";

type Db = Awaited<ReturnType<typeof getSession>>["supabase"];

export type AdminCategory = {
  id: number;
  slug: string;
  name: string;
  parentId: number | null;
  href: string;
  description: string;
  hasArchive: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  seoOgDescription: string | null;
  seoOgImage: string | null;
  /** Imagen y orden en el mosaico de su principal (subcategorías). */
  tileImage: string | null;
  tileOrder: number;
  /** Productos que la tienen (en cualquier estado). */
  productCount: number;
};


/** Foto del panel. id = fila guardada (undefined = recién subida, aún sin guardar). */
export type AdminImage = { id?: number; src: string; alt: string; width: number; height: number; kind: PhotoKind; storagePath: string | null };

type ImageRow = { id?: number; src: string; alt: string; width: number; height: number; kind: string; storage_path?: string | null; sort_order: number };
const toAdminImage = (i: ImageRow): AdminImage => ({
  ...(i.id ? { id: i.id } : {}),
  src: i.src,
  alt: i.alt,
  width: i.width,
  height: i.height,
  kind: i.kind as PhotoKind,
  storagePath: i.storage_path ?? null,
});


export type AdminProductRow = {
  id: number;
  slug: string;
  name: string;
  status: ProductStatus;
  publishedAt: string | null;
  primaryCategoryId: number | null;
  categoryIds: number[];
  thumb: { src: string; alt: string; width: number; height: number } | null;
  photoCount: number;
};

export type AdminProduct = {
  id: number;
  slug: string;
  name: string;
  shortDescription: string;
  status: ProductStatus;
  price: number | null;
  publishedAt: string | null;
  updatedAt: string;
  primaryCategoryId: number | null;
  categoryIds: number[];
  seoTitle: string | null;
  seoDescription: string | null;
  ogImage: string | null;
  images: AdminImage[];
};

const must = <T>({ data, error }: { data: T | null; error: { message: string } | null }, what: string): T => {
  if (error || data === null) throw new Error(`No se pudo leer ${what}: ${error?.message ?? "sin datos"}`);
  return data;
};

export async function loadCategories(db: Db): Promise<AdminCategory[]> {
  const rows = must(
    await db
      .from("categories")
      .select("id, slug, name, parent_id, href, description, has_archive, seo_title, seo_description, seo_og_description, seo_og_image, tile_image, tile_order, product_categories(count)")
      .order("sort_order"),
    "las categorías",
  );
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    parentId: r.parent_id,
    href: r.href,
    description: r.description,
    hasArchive: r.has_archive,
    seoTitle: r.seo_title,
    seoDescription: r.seo_description,
    seoOgDescription: r.seo_og_description,
    seoOgImage: r.seo_og_image,
    tileImage: r.tile_image,
    tileOrder: r.tile_order,
    productCount: r.product_categories[0]?.count ?? 0,
  }));
}

/** Todos los productos (publicados y ocultos) en el orden de la tienda, con su primera imagen. */
export async function loadProductRows(db: Db): Promise<AdminProductRow[]> {
  const rows = must(
    await db
      .from("products")
      .select("id, slug, name, status, published_at, primary_category_id, product_categories(category_id), product_images(src, alt, width, height, sort_order, kind)")
      .order("sort_order")
      .order("id"),
    "los productos",
  );
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    status: r.status as ProductStatus,
    publishedAt: r.published_at,
    primaryCategoryId: r.primary_category_id,
    categoryIds: r.product_categories.map((c) => c.category_id),
    thumb: (() => {
      const t = shareImage(r.product_images);
      return t ? { src: t.src, alt: t.alt, width: t.width, height: t.height } : null;
    })(),
    photoCount: r.product_images.length,
  }));
}

/** Fotos guardadas de un producto, en orden (para devolverlas tras guardar). */
export async function loadImages(db: Db, productId: number): Promise<AdminImage[]> {
  const rows = must(
    await db.from("product_images").select("id, src, alt, width, height, sort_order, kind, storage_path").eq("product_id", productId).order("sort_order").order("id"),
    "las fotos",
  );
  return rows.map(toAdminImage);
}

export async function loadProduct(db: Db, id: number): Promise<AdminProduct | null> {
  const { data: r, error } = await db
    .from("products")
    .select(
      "id, slug, name, short_description, status, price, published_at, updated_at, primary_category_id, seo_title, seo_description, og_image, product_categories(category_id), product_images(id, src, alt, width, height, sort_order, kind, storage_path)",
    )
    .eq("id", id)
    .order("sort_order", { referencedTable: "product_images" })
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer el producto: ${error.message}`);
  if (!r) return null;
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    shortDescription: r.short_description,
    status: r.status as ProductStatus,
    price: r.price === null ? null : Number(r.price),
    publishedAt: r.published_at,
    updatedAt: r.updated_at,
    primaryCategoryId: r.primary_category_id,
    categoryIds: r.product_categories.map((c) => c.category_id),
    seoTitle: r.seo_title,
    seoDescription: r.seo_description,
    ogImage: r.og_image,
    images: r.product_images.map(toAdminImage),
  };
}

/** Las categorías de un producto siempre son una principal y, opcionalmente, una de sus subcategorías. */
export function splitCategories(categoryIds: number[], categories: AdminCategory[]) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const own = categoryIds.map((id) => byId.get(id)).filter((c): c is AdminCategory => !!c);
  return {
    main: own.find((c) => c.parentId === null) ?? null,
    sub: own.find((c) => c.parentId !== null) ?? null,
  };
}
