"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { defaultProductTitle, plainText } from "@/lib/catalog-data";
import { createServerSupabase } from "@/lib/supabase/server";
import { getSession } from "./auth";
import { authMessage, dbMessage, done, fail, type ActionResult } from "./errors";
import { SLUG_PATTERN } from "./format";
import { STATUS_INFO, allowedStatuses, parsePrice, statusBlockReason } from "./status";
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

export async function saveProduct(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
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
  if (Object.keys(fields).length) return fail("Revisa los campos marcados.", fields);

  // Regla del catálogo: categorías = principal (+ subcategoría); la principal "de la ficha" es la más específica.
  const categoryIds = sub ? [main!.id, sub.id] : [main!.id];
  const row = {
    name,
    slug,
    short_description: shortDescription,
    primary_category_id: sub?.id ?? main!.id,
    price,
    seo_title: optional(text(form, "seo_title"), defaultProductTitle(name)),
    seo_description: optional(text(form, "seo_description"), plainText(shortDescription)),
  };

  // ---- Alta: nace en Borrador y al inicio de la tienda ----
  if (!id) {
    const { data: first } = await db.from("products").select("sort_order").order("sort_order").limit(1).maybeSingle();
    const { data: created, error } = await db
      .from("products")
      .insert({ ...row, og_image: optional(text(form, "og_image")), status: "borrador", sort_order: (first?.sort_order ?? 1) - 1 })
      .select("id")
      .single();
    if (error) return fail(dbMessage(error), error.code === "23505" ? { slug: "Ya existe un producto con este slug." } : undefined);
    const { error: relError } = await db.from("product_categories").insert(categoryIds.map((category_id) => ({ product_id: created.id, category_id })));
    if (relError) {
      await db.from("products").delete().eq("id", created.id);
      return fail(dbMessage(relError));
    }
    revalidateSite();
    redirect(panelPath(`productos/${created.id}/?aviso=creado`));
  }

  // ---- Edición ----
  const status = statusInput as ProductStatus;
  const { data: current, error: readError } = await db
    .from("products")
    .select("slug, status, published_at, product_categories(category_id), product_images(src)")
    .eq("id", id)
    .maybeSingle();
  if (readError) return fail(dbMessage(readError));
  if (!current) return fail(GONE);
  if (current.published_at && slug !== current.slug) {
    return fail("Revisa los campos marcados.", { slug: "Ya se publicó: su slug no se puede cambiar." });
  }
  if (status !== current.status) {
    const problem = statusError(status, current.published_at, current.product_images.length > 0);
    if (problem) return fail(problem, { status: problem });
  }

  const ogImage = optional(text(form, "og_image"), current.product_images[0]?.src);
  const { data: updated, error } = await db
    .from("products")
    .update({ ...row, og_image: ogImage, status })
    .eq("id", id)
    .select("id");
  if (error) return fail(dbMessage(error), error.code === "23505" ? { slug: "Ya existe un producto con este slug." } : undefined);
  if (!updated.length) return fail("No se pudo guardar: el producto no existe o no tienes permiso.");

  const before = current.product_categories.map((c) => c.category_id).sort();
  if (before.join() !== [...categoryIds].sort().join()) {
    const { error: delError } = await db.from("product_categories").delete().eq("product_id", id);
    const { error: insError } = delError
      ? { error: delError }
      : await db.from("product_categories").insert(categoryIds.map((category_id) => ({ product_id: id, category_id })));
    if (insError) return fail(dbMessage(insError));
    // Cambiar solo las categorías no toca la fila del producto: se marca la fecha de modificación a mano.
    await db.from("products").update({ updated_at: new Date().toISOString() }).eq("id", id);
  }

  revalidateSite();
  return done(isVisibleStatus(status) ? "Cambios guardados. Ya se ven en el sitio." : "Cambios guardados. El producto no se ve en el sitio.");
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

/** Borra desde cualquier estado (el panel pide doble confirmación). Categorías e imágenes se van en cascada. */
export async function deleteProduct(id: number): Promise<ActionResult> {
  const auth = await authorize();
  if (auth.error) return auth.error;
  const { db } = auth;
  const { data, error } = await db.from("products").delete().eq("id", id).select("name");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail(GONE);
  revalidateSite();
  return done(`«${data[0].name}» se borró.`);
}

// ---------------------------------------------------------------------------------------------------------
// Categorías (v1: solo nombre, descripción y SEO; sin crear ni borrar)
// ---------------------------------------------------------------------------------------------------------

export async function saveCategory(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const auth = await authorize();
  if (auth.error) return auth.error;
  const { db } = auth;

  const id = toId(form.get("id"));
  if (!id) return fail("Falta la categoría.");
  const { data: current, error: readError } = await db.from("categories").select("has_archive").eq("id", id).maybeSingle();
  if (readError) return fail(dbMessage(readError));
  if (!current) return fail("Esta categoría ya no existe.");

  const name = text(form, "name").trim();
  const fields: Record<string, string> = {};
  if (!name) fields.name = "Escribe el nombre de la categoría.";
  const seo = current.has_archive
    ? {
        seo_title: text(form, "seo_title").trim(),
        seo_description: optional(text(form, "seo_description")),
        seo_og_description: optional(text(form, "seo_og_description")),
        seo_og_image: optional(text(form, "seo_og_image")),
      }
    : {};
  if (current.has_archive && !seo.seo_title) fields.seo_title = "Escribe el título SEO (es el <title> de su página).";
  if (Object.keys(fields).length) return fail("Revisa los campos marcados.", fields);

  const { data, error } = await db
    .from("categories")
    .update({ name, description: multiline(text(form, "description")).trim(), ...seo })
    .eq("id", id)
    .select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail("No se pudo guardar: la categoría no existe o no tienes permiso.");
  revalidateSite();
  return done("Cambios guardados. Ya se ven en el sitio.");
}
