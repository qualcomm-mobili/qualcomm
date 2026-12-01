"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { defaultProductTitle, plainText } from "@/lib/catalog-data";
import { createClient } from "@supabase/supabase-js";
import { createServerSupabase } from "@/lib/supabase/server";
import { getSession } from "./auth";
import { authMessage, dbMessage, done, fail, type ActionResult } from "./errors";
import { MIN_PASSWORD_LENGTH, SLUG_PATTERN } from "./format";
import { STATUS_INFO, allowedStatuses, parsePrice, statusBlockReason } from "./status";
import { SUBCATEGORY_PARENTS, canDeleteCategory } from "./category-rules";
import { BUCKET, STORAGE_PATH, pathFromPublicUrl, publicPhotoUrl, shareImage } from "./photo-rules";
import { loadImages, type AdminImage } from "./data";
import { isProductStatus, isVisibleStatus, type ProductStatus } from "@/lib/product-status";
import { panelPath } from "@/lib/admin/paths";

/*
 * Server actions del panel. Cada una vuelve a comprobar sesión + admin (el proxy solo filtra la navegación y
 * una action se puede llamar directo por POST), y la base lo comprueba otra vez con RLS.
 * Tras cada guardado correcto se revalida todo el sitio: las fichas, /tienda/, las categorías y el sitemap
 * leen el catálogo completo, así que cualquier cambio puede tocar cualquiera de ellas.
 */

async function authorize() {
  const session = await getSession();
  if (!session.user) return { error: fail("Tu sesión expiró. Vuelve a iniciar sesión.") };
  if (!session.isAdmin) return { error: fail("Tu cuenta no tiene permiso para editar el catálogo.") };
  return { db: session.supabase };
}

const revalidateSite = () => revalidatePath("/", "layout");

const text = (form: FormData, key: string) => String(form.get(key) ?? "");
/** Los textarea mandan \r\n; en la base se guardan saltos \n. */
const multiline = (value: string) => value.replace(/\r\n?/g, "\n");
/** Vacío = usar el valor calculado (null en la base). */
const optional = (value: string, computed?: string) => {
  const v = value.trim();
  return !v || v === computed ? null : v;
};
const toId = (value: FormDataEntryValue | null) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// ---------------------------------------------------------------------------------------------------------
// Sesión
// ---------------------------------------------------------------------------------------------------------

export async function login(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const email = text(form, "email").trim();
  const password = text(form, "password");
  if (!email || !password) return fail("Escribe tu correo y tu contraseña.");

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return fail(authMessage(error));

  const { data: admin } = await supabase.from("admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (!admin) {
    await supabase.auth.signOut();
    return fail("Esta cuenta no tiene acceso al panel.");
  }
  // Solo destinos dentro del panel (evita redirecciones abiertas con ?next=).
  const next = text(form, "next");
  redirect(next.startsWith(panelPath()) && !next.startsWith(panelPath("login")) ? next : panelPath("productos/"));
}

export async function logout() {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect(panelPath("login/?aviso=salida"));
}

// ---------------------------------------------------------------------------------------------------------
// Productos
// ---------------------------------------------------------------------------------------------------------

const GONE = "Este producto ya no existe (quizá lo borró otra persona).";

/** Comprueba que el producto pueda pasar a `status` (mismas reglas que la base, con mensajes claros). */
function statusError(status: ProductStatus, publishedAt: string | null, hasPhotos: boolean): string | null {
  if (!allowedStatuses(publishedAt).includes(status)) {
    return status === "borrador"
      ? "Un producto que ya se publicó no puede volver a Borrador. Usa «Oculto» para retirarlo del sitio."
      : "Solo se puede ocultar un producto que ya se publicó; mientras tanto déjalo en Borrador.";
  }
  const blocked = statusBlockReason(status, hasPhotos);
  return blocked ? `No se puede poner en «${STATUS_INFO[status].label}»: ${blocked.toLowerCase()}` : null;
}

export type SaveResult = ActionResult & { images?: AdminImage[] };

/** Fotos que manda el formulario (JSON en el campo "images"), validadas. */
function parseImages(raw: string, productId: number | null): { images?: PayloadImage[]; error?: string } {
  let list: unknown;
  try {
    list = JSON.parse(raw || "[]");
  } catch {
    return { error: "Las fotos no llegaron bien. Recarga la página e inténtalo de nuevo." };
  }
  if (!Array.isArray(list)) return { error: "Las fotos no llegaron bien." };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const images: PayloadImage[] = [];
  for (const item of list as Record<string, unknown>[]) {
    const kind = item.kind;
    if (kind !== "catalogo" && kind !== "ambiente" && kind !== "galeria") return { error: "Tipo de foto no válido." };
    const alt = typeof item.alt === "string" ? item.alt.trim().slice(0, 300) : "";
    if (typeof item.id === "number") {
      images.push({ id: item.id, kind, alt });
      continue;
    }
    // Nueva: solo archivos recién subidos a la carpeta del producto, con su URL pública exacta.
    const path = typeof item.storagePath === "string" ? item.storagePath : "";
    const width = Number(item.width);
    const height = Number(item.height);
    if (!productId || !STORAGE_PATH(productId).test(path) || item.src !== publicPhotoUrl(url, path) || !(width > 0) || !(height > 0)) {
      return { error: "Una de las fotos nuevas no es válida. Quítala y vuelve a subirla." };
    }
    images.push({ id: null, kind, alt, src: publicPhotoUrl(url, path), storage_path: path, width: Math.round(width), height: Math.round(height) });
  }
  if (images.filter((i) => i.kind === "catalogo").length > 1 || images.filter((i) => i.kind === "ambiente").length > 1) {
    return { error: "Solo puede haber una foto de catálogo y una foto en ambiente." };
  }
  return { images };
}
type PayloadImage = { id: number | null; kind: string; alt: string; src?: string; storage_path?: string; width?: number; height?: number };

/**
 * Guarda el producto completo (datos + categorías + fotos y su orden) en UNA transacción: la función
 * public.save_product (security invoker: RLS aplica). Si algo falla no se guarda nada. Los archivos del bucket de
 * las fotos quitadas se borran después, cuando la transacción ya se confirmó.
 */
export async function saveProduct(_prev: SaveResult | null, form: FormData): Promise<SaveResult> {
  const auth = await authorize();
  if (auth.error) return auth.error;
  const { db } = auth;

  const id = toId(form.get("id"));
  const name = text(form, "name").trim();
  const slug = text(form, "slug").trim();
  const shortDescription = multiline(text(form, "short_description")).trim();
  const mainId = toId(form.get("main_category"));
  const subId = toId(form.get("sub_category"));
  const price = parsePrice(text(form, "price"));
  const statusInput = text(form, "status");

  // ---- Validación ----
  const fields: Record<string, string> = {};
  if (!name) fields.name = "Escribe el nombre del producto.";
  if (!slug) fields.slug = "Escribe el slug.";
  else if (!SLUG_PATTERN.test(slug)) fields.slug = "Solo minúsculas, números y guiones (sin espacios ni acentos).";
  if (Number.isNaN(price)) fields.price = "Escribe el precio en pesos, por ejemplo 12,500.00 (o déjalo vacío).";
  if (id && !isProductStatus(statusInput)) fields.status = "Elige un estado.";

  const { data: cats, error: catsError } = await db.from("categories").select("id, parent_id");
  if (catsError) return fail(dbMessage(catsError));
  const main = cats.find((c) => c.id === mainId && c.parent_id === null);
  const sub = subId ? cats.find((c) => c.id === subId) : null;
  if (!main) fields.main_category = "Elige la categoría principal.";
  else if (subId && sub?.parent_id !== main.id) fields.sub_category = "La subcategoría no pertenece a la categoría principal elegida.";

  const parsed = parseImages(text(form, "images"), id);
  if (parsed.error) fields.images = parsed.error;
  if (Object.keys(fields).length) return fail(fields.images && Object.keys(fields).length === 1 ? fields.images : "Revisa los campos marcados.", fields);
  const images = parsed.images!;

  // Reglas de estado (la base las vuelve a aplicar; aquí con mensajes claros).
  let status: ProductStatus = "borrador";
  if (id) {
    status = statusInput as ProductStatus;
    const { data: current, error: readError } = await db.from("products").select("slug, status, published_at").eq("id", id).maybeSingle();
    if (readError) return fail(dbMessage(readError));
    if (!current) return fail(GONE);
    if (current.published_at && slug !== current.slug) {
      return fail("Revisa los campos marcados.", { slug: "Ya se publicó: su slug no se puede cambiar." });
    }
    if (status !== current.status && !allowedStatuses(current.published_at).includes(status)) {
      const problem = statusError(status, current.published_at, true)!;
      return fail(problem, { status: problem });
    }
    if (isVisibleStatus(status) && !images.length) {
      const problem = `«${STATUS_INFO[status].label}» se ve en el sitio y necesita al menos una foto.`;
      return fail(problem, { status: problem });
    }
  }

  const categoryIds = sub ? [main!.id, sub.id] : [main!.id];
  const ogDefault = shareImage(images.map((i, n) => ({ ...i, sort_order: n })));
  const ogDefaultSrc = ogDefault ? (ogDefault.src ?? (await srcOf(db, ogDefault.id))) : undefined;
  const payload = {
    id,
    product: {
      name,
      slug,
      short_description: shortDescription,
      primary_category_id: sub?.id ?? main!.id,
      price,
      seo_title: optional(text(form, "seo_title"), defaultProductTitle(name)),
      seo_description: optional(text(form, "seo_description"), plainText(shortDescription)),
      og_image: optional(text(form, "og_image"), ogDefaultSrc),
      status,
    },
    category_ids: categoryIds,
    images,
  };

  const { data, error } = await db.rpc("save_product", { payload });
  if (error) return fail(dbMessage(error), error.code === "23505" ? { slug: "Ya existe un producto con este slug." } : undefined);
  const result = data as { id: number; removed: string[] };

  // Archivos de fotos quitadas: se borran ya confirmada la transacción. Si falla, queda un archivo huérfano (inofensivo).
  if (result.removed.length) await db.storage.from(BUCKET).remove(result.removed);

  revalidateSite();
  if (!id) redirect(panelPath(`productos/${result.id}/?aviso=creado`));
  return {
    ...done(isVisibleStatus(status) ? "Cambios guardados. Ya se ven en el sitio." : "Cambios guardados. El producto no se ve en el sitio."),
    images: await loadImages(db, result.id),
  };
}

async function srcOf(db: Awaited<ReturnType<typeof getSession>>["supabase"], imageId: number | null | undefined) {
  if (!imageId) return undefined;
  const { data } = await db.from("product_images").select("src").eq("id", imageId).maybeSingle();
  return data?.src;
}

/** Cambio de estado al instante (selector de la lista). */
export async function setStatus(id: number, status: ProductStatus): Promise<ActionResult> {
  const auth = await authorize();
  if (auth.error) return auth.error;
  const { db } = auth;
  if (!isProductStatus(status)) return fail("Estado no válido.");
  const { data: current, error: readError } = await db.from("products").select("name, status, published_at, product_images(id)").eq("id", id).maybeSingle();
  if (readError) return fail(dbMessage(readError));
  if (!current) return fail(GONE);
  if (current.status === status) return done(`«${current.name}» ya estaba en «${STATUS_INFO[status].label}».`);
  const problem = statusError(status, current.published_at, current.product_images.length > 0);
  if (problem) return fail(problem);

  const { data, error } = await db.from("products").update({ status }).eq("id", id).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail(GONE);
  revalidateSite();
  return done(`«${current.name}» ahora está en «${STATUS_INFO[status].label}».`);
}

/** Borra desde cualquier estado (el panel pide doble confirmación). Categorías e imágenes se van en cascada; sus archivos del bucket también se borran. */
export async function deleteProduct(id: number): Promise<ActionResult> {
  const auth = await authorize();
  if (auth.error) return auth.error;
  const { db } = auth;
  const { data, error } = await db.from("products").delete().eq("id", id).select("name");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail(GONE);
  // Archivos del bucket del producto (fotos guardadas y subidas sin guardar). Las de /wp-content/ nunca se borran.
  const { data: files } = await db.storage.from(BUCKET).list(String(id), { limit: 1000 });
  if (files?.length) await db.storage.from(BUCKET).remove(files.map((f) => `${id}/${f.name}`));
  revalidateSite();
  return done(`«${data[0].name}» se borró.`);
}

// ---------------------------------------------------------------------------------------------------------
// Categorías. Las principales no se crean ni se borran (van en el rediseño). Subcategorías nuevas: solo bajo
// Sillería y Mobiliario Nacional, que son las principales con mosaico.
// ---------------------------------------------------------------------------------------------------------

export async function saveCategory(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const auth = await authorize();
  if (auth.error) return auth.error;
  const { db } = auth;

  const id = toId(form.get("id"));
  const name = text(form, "name").trim();
  const description = multiline(text(form, "description")).trim();
  const seo = {
    seo_title: optional(text(form, "seo_title")),
    seo_description: optional(text(form, "seo_description")),
    seo_og_description: optional(text(form, "seo_og_description")),
    seo_og_image: optional(text(form, "seo_og_image")),
  };
  const fields: Record<string, string> = {};
  if (!name) fields.name = "Escribe el nombre de la categoría.";

  // ---- Alta de subcategoría ----
  if (!id) {
    const slug = text(form, "slug").trim();
    const parentId = toId(form.get("parent"));
    if (!slug) fields.slug = "Escribe el slug.";
    else if (!SLUG_PATTERN.test(slug)) fields.slug = "Solo minúsculas, números y guiones (sin espacios ni acentos).";
    const { data: parents, error: pError } = await db.from("categories").select("id, slug").in("slug", SUBCATEGORY_PARENTS);
    if (pError) return fail(dbMessage(pError));
    const parent = parents.find((p) => p.id === parentId);
    if (!parent) fields.parent = "Elige Sillería o Mobiliario Nacional.";
    if (Object.keys(fields).length) return fail("Revisa los campos marcados.", fields);

    // Al final de todas (sitemap) y al final del mosaico de su principal.
    const { data: last } = await db.from("categories").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const { data: lastTile } = await db
      .from("categories")
      .select("tile_order")
      .eq("parent_id", parent!.id)
      .order("tile_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { data: created, error } = await db
      .from("categories")
      .insert({
        slug,
        name,
        parent_id: parent!.id,
        href: `/categoria-producto/${parent!.slug}/${slug}/`,
        description,
        has_archive: true,
        layout: "elementor",
        ...seo,
        sort_order: (last?.sort_order ?? 0) + 1,
        tile_order: (lastTile?.tile_order ?? -1) + 1,
      })
      .select("id")
      .single();
    if (error) {
      const taken = error.code === "23505";
      return fail(taken ? "Ya existe una categoría con ese slug." : dbMessage(error), taken ? { slug: "Ya existe una categoría con este slug." } : undefined);
    }
    revalidateSite();
    redirect(panelPath(`categorias/${created.id}/?aviso=creada`));
  }

  // ---- Edición ----
  const { data: current, error: readError } = await db.from("categories").select("parent_id, has_archive, tile_image").eq("id", id).maybeSingle();
  if (readError) return fail(dbMessage(readError));
  if (!current) return fail("Esta categoría ya no existe.");
  if (Object.keys(fields).length) return fail("Revisa los campos marcados.", fields);

  // Imagen del mosaico (solo subcategorías): igual, vacía (quitar) o una recién subida a categorias/{id}/.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  let tileImage = current.tile_image;
  if (current.parent_id !== null && form.has("tile_image")) {
    const value = text(form, "tile_image").trim();
    const path = pathFromPublicUrl(url, value, "categorias");
    if (!value) tileImage = null;
    else if (value === current.tile_image) tileImage = value;
    else if (path && STORAGE_PATH(id).test(path)) tileImage = value;
    else return fail("La imagen del mosaico no es válida. Vuelve a subirla.", { tile_image: "Vuelve a subir la imagen." });
  }

  const { data, error } = await db
    .from("categories")
    .update({ name, description, ...(current.has_archive ? seo : {}), tile_image: tileImage })
    .eq("id", id)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail("No se pudo guardar: la categoría no existe o no tienes permiso.");

  // La imagen anterior del bucket ya no se usa: se borra (las de /wp-content/ nunca se borran).
  const oldPath = current.tile_image && current.tile_image !== tileImage ? pathFromPublicUrl(url, current.tile_image, "categorias") : null;
  if (oldPath) await db.storage.from("categorias").remove([oldPath]);

  revalidateSite();
  return done("Cambios guardados. Ya se ven en el sitio.");
}

/** Borra una subcategoría sin productos. Su página pasa a 404 y sale del sitemap y del mosaico. */
export async function deleteCategory(id: number): Promise<ActionResult> {
  const auth = await authorize();
  if (auth.error) return auth.error;
  const { db } = auth;
  const { data: cat, error: readError } = await db.from("categories").select("name, slug, parent_id, product_categories(count)").eq("id", id).maybeSingle();
  if (readError) return fail(dbMessage(readError));
  if (!cat) return fail("Esta categoría ya no existe.");
  if (!canDeleteCategory({ parentId: cat.parent_id, slug: cat.slug })) return fail("Las categorías principales no se pueden borrar.");
  const count = cat.product_categories[0]?.count ?? 0;
  if (count) return fail(`«${cat.name}» tiene ${count} ${count === 1 ? "producto" : "productos"}. Muévelos a otra categoría antes de borrarla.`);

  const { data, error } = await db.from("categories").delete().eq("id", id).select("id");
  if (error) return fail(error.code === "23503" ? "Todavía tiene productos o subcategorías asignados." : dbMessage(error));
  if (!data.length) return fail("No se pudo borrar: la categoría cambió mientras tanto. Recarga la página.");
  const { data: files } = await db.storage.from("categorias").list(String(id), { limit: 1000 });
  if (files?.length) await db.storage.from("categorias").remove(files.map((f) => `${id}/${f.name}`));
  revalidateSite();
  return done(`«${cat.name}» se borró.`);
}

// ---------------------------------------------------------------------------------------------------------
// Sitio y cuenta
// ---------------------------------------------------------------------------------------------------------

/** "Actualizar sitio": vuelve a generar todo el sitio (para cambios hechos fuera del panel, p. ej. en Supabase). */
export async function refreshSite(): Promise<ActionResult> {
  const auth = await authorize();
  if (auth.error) return auth.error;
  revalidateSite();
  return done("Sitio actualizado. Los cambios ya se ven (puede tardar unos segundos en cada página).");
}

/** Cambiar la propia contraseña: comprueba la actual y guarda la nueva (sin correos). */
export async function changePassword(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const session = await getSession();
  if (!session.user?.email) return fail("Tu sesión expiró. Vuelve a iniciar sesión.");
  if (!session.isAdmin) return fail("Tu cuenta no tiene acceso al panel.");

  const current = text(form, "current");
  const next = text(form, "new");
  const repeat = text(form, "repeat");
  const fields: Record<string, string> = {};
  if (!current) fields.current = "Escribe tu contraseña actual.";
  if (next.length < MIN_PASSWORD_LENGTH) fields.new = `La nueva contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  else if (next === current) fields.new = "La nueva contraseña debe ser distinta de la actual.";
  if (!fields.new && repeat !== next) fields.repeat = "No coincide con la nueva contraseña.";
  if (Object.keys(fields).length) return fail("Revisa los campos marcados.", fields);

  // La actual se comprueba con un cliente aparte (sin cookies) para no tocar la sesión del panel.
  const check = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: wrong } = await check.auth.signInWithPassword({ email: session.user.email, password: current });
  if (wrong) {
    if (wrong.status === 429) return fail("Demasiados intentos. Espera unos minutos y vuelve a intentarlo.");
    return fail("Revisa los campos marcados.", { current: "La contraseña actual no es correcta." });
  }
  await check.auth.signOut({ scope: "local" });

  const { error } = await session.supabase.auth.updateUser({ password: next });
  if (error) {
    if (error.code === "same_password") return fail("Revisa los campos marcados.", { new: "La nueva contraseña debe ser distinta de la actual." });
    if (error.code === "weak_password") return fail("Revisa los campos marcados.", { new: "Esa contraseña es demasiado débil o aparece en filtraciones conocidas. Elige otra." });
    return fail("No se pudo cambiar la contraseña. Inténtalo de nuevo.");
  }
  return done("Contraseña actualizada. Úsala la próxima vez que entres.");
}
