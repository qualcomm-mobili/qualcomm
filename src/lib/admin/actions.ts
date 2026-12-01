"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { defaultProductTitle, plainText } from "@/lib/catalog-data";
import { createServerSupabase } from "@/lib/supabase/server";
import { getSession } from "./auth";
import { authMessage, dbMessage, done, fail, type ActionResult } from "./errors";
import { SLUG_PATTERN } from "./format";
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

const NO_PHOTO = "Para publicarlo necesita al menos una foto (las fotos se agregan en la Fase D del panel).";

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

  // ---- Validación ----
  const fields: Record<string, string> = {};
  if (!name) fields.name = "Escribe el nombre del producto.";
  if (!slug) fields.slug = "Escribe el slug.";
  else if (!SLUG_PATTERN.test(slug)) fields.slug = "Solo minúsculas, números y guiones (sin espacios ni acentos).";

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
    seo_title: optional(text(form, "seo_title"), defaultProductTitle(name)),
    seo_description: optional(text(form, "seo_description"), plainText(shortDescription)),
  };

  // ---- Alta: nace oculto y al final de la tienda ----
  if (!id) {
    const { data: last } = await db.from("products").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const { data: created, error } = await db
      .from("products")
      .insert({ ...row, og_image: optional(text(form, "og_image")), published: false, sort_order: (last?.sort_order ?? -1) + 1 })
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
  const { data: current, error: readError } = await db
    .from("products")
    .select("slug, published_at, product_categories(category_id), product_images(src)")
    .eq("id", id)
    .maybeSingle();
  if (readError) return fail(dbMessage(readError));
  if (!current) return fail("Este producto ya no existe (quizá lo borró otra persona).");
  if (current.published_at && slug !== current.slug) {
    return fail("Revisa los campos marcados.", { slug: "Ya se publicó: su slug no se puede cambiar." });
  }
  const published = form.get("published") === "on";
  if (published && !current.product_images.length) return fail(NO_PHOTO, { published: NO_PHOTO });

  const ogImage = optional(text(form, "og_image"), current.product_images[0]?.src);
  const { data: updated, error } = await db
    .from("products")
    .update({ ...row, og_image: ogImage, published })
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
  return done(published ? "Cambios guardados. Ya se ven en el sitio." : "Cambios guardados. El producto sigue oculto.");
}

export async function setPublished(id: number, published: boolean): Promise<ActionResult> {
  const auth = await authorize();
  if (auth.error) return auth.error;
  const { db } = auth;
  if (published) {
    const { count, error } = await db.from("product_images").select("id", { count: "exact", head: true }).eq("product_id", id);
    if (error) return fail(dbMessage(error));
    if (!count) return fail(NO_PHOTO);
  }
  const { data, error } = await db.from("products").update({ published }).eq("id", id).select("name");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail("Este producto ya no existe (quizá lo borró otra persona).");
  revalidateSite();
  return done(published ? `«${data[0].name}» publicado.` : `«${data[0].name}» oculto: ya no aparece en el sitio.`);
}

export type MoveTo = "up" | "down" | "top" | "bottom";

/**
 * Cambia el orden global (el de /tienda/ y de cada categoría). Subir/bajar intercambia con el vecino;
 * inicio/final lo pone antes del primero o después del último. Cambiar el orden no cuenta como modificación.
 */
export async function moveProduct(id: number, to: MoveTo): Promise<ActionResult> {
  const auth = await authorize();
  if (auth.error) return auth.error;
  const { db } = auth;
  const { data: rows, error } = await db.from("products").select("id, sort_order").order("sort_order").order("id");
  if (error) return fail(dbMessage(error));
  const i = rows.findIndex((r) => r.id === id);
  if (i < 0) return fail("Este producto ya no existe (quizá lo borró otra persona).");

  const updates: { id: number; sort_order: number }[] = [];
  if (to === "top" && i > 0) updates.push({ id, sort_order: rows[0].sort_order - 1 });
  if (to === "bottom" && i < rows.length - 1) updates.push({ id, sort_order: rows.at(-1)!.sort_order + 1 });
  if (to === "up" || to === "down") {
    const other = rows[to === "up" ? i - 1 : i + 1];
    if (other) {
      // Con órdenes repetidos el intercambio no movería nada: se separan por uno.
      const [a, b] = other.sort_order === rows[i].sort_order ? (to === "up" ? [other.sort_order - 1, other.sort_order] : [other.sort_order + 1, other.sort_order]) : [other.sort_order, rows[i].sort_order];
      updates.push({ id, sort_order: a }, { id: other.id, sort_order: b });
    }
  }
  if (!updates.length) return done("Ya estaba en esa posición.");
  for (const u of updates) {
    const { error: upError } = await db.from("products").update({ sort_order: u.sort_order }).eq("id", u.id);
    if (upError) return fail(dbMessage(upError));
  }
  revalidateSite();
  return done("Orden actualizado.");
}

export async function deleteProduct(id: number): Promise<ActionResult> {
  const auth = await authorize();
  if (auth.error) return auth.error;
  const { db } = auth;
  const { data: current, error: readError } = await db.from("products").select("name, published").eq("id", id).maybeSingle();
  if (readError) return fail(dbMessage(readError));
  if (!current) return fail("Este producto ya no existe (quizá lo borró otra persona).");
  if (current.published) return fail("Primero ocúltalo: solo se pueden borrar productos ocultos.");
  // Sus categorías e imágenes se borran en cascada.
  const { data, error } = await db.from("products").delete().eq("id", id).eq("published", false).select("id");
  if (error) return fail(dbMessage(error));
  if (!data.length) return fail("No se pudo borrar: el producto cambió mientras tanto. Recarga la página.");
  revalidateSite();
  return done(`«${current.name}» se borró.`);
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
