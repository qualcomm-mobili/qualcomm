"use client";

import { startTransition, useActionState, useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { defaultCategoryTitle } from "@/lib/catalog-data";
import { deleteCategory, saveCategory } from "@/lib/admin/actions";
import type { ActionResult } from "@/lib/admin/errors";
import type { AdminCategory } from "@/lib/admin/data";
import { canDeleteCategory } from "@/lib/admin/category-rules";
import { slugify } from "@/lib/admin/format";
import { panelPath } from "@/lib/admin/paths";
import { Button } from "../Button";
import { ConfirmDialog } from "../Dialog";
import { Field, control, describedBy } from "../Field";
import { Toast } from "../Toast";
import { TypeToDeleteDialog } from "./DeleteProductDialog";
import { TileImageField } from "./TileImageField";
import { useUnsavedChanges } from "./useUnsavedChanges";
import styles from "./admin.module.css";

type Props = {
  /** null = subcategoría nueva. */
  category: AdminCategory | null;
  /** Principal de la categoría (edición) u opciones de principal (alta). */
  parent?: AdminCategory | null;
  parentOptions?: { id: number; name: string; slug: string }[];
  usedIn: string;
  notice?: string | null;
};

/** Alta y edición de categorías: mismo formato que productos (General + lateral; una columna en celular). */
export function CategoryForm({ category, parent, parentOptions = [], usedIn, notice }: Props) {
  const router = useRouter();
  const isNew = !category;
  const isSub = isNew || category.parentId !== null;
  const initial = {
    name: category?.name ?? "",
    slug: category?.slug ?? "",
    parent: parentOptions.length === 1 ? String(parentOptions[0].id) : "",
    description: category?.description ?? "",
    seoTitle: category?.seoTitle ?? "",
    seoDescription: category?.seoDescription ?? "",
    seoOgDescription: category?.seoOgDescription ?? "",
    seoOgImage: category?.seoOgImage ?? "",
    tileImage: category?.tileImage ?? "",
  };
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [submitted, setSubmitted] = useState<typeof initial | null>(null);
  const [slugAuto, setSlugAuto] = useState(isNew);
  const [state, action, saving] = useActionState(saveCategory, null);
  const [toast, setToast] = useState<ActionResult | null>(notice ? { ok: true, message: notice } : null);
  const [deleting, setDeleting] = useState<"blocked" | "confirm" | null>(null);
  const discardTile = useRef<() => void>(() => {});
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  const leaveDialog = useUnsavedChanges(dirty && !saving, () => discardTile.current());
  const errors = state?.ok === false ? (state.fields ?? {}) : {};
  const closeToast = useCallback(() => setToast(null), []);

  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state) {
      setToast(state);
      if (state.ok && submitted) setSaved(submitted);
    }
  }

  const set = (key: keyof typeof initial, value: string) => setValues((v) => ({ ...v, [key]: value }));
  const parentSlug = isNew ? parentOptions.find((p) => String(p.id) === values.parent)?.slug : parent?.slug;
  const href = isNew ? `/categoria-producto/${parentSlug ?? "…"}/${values.slug || "…"}/` : category.href;
  const showSeo = isNew || category.hasArchive;

  return (
    <form
      className={styles.productForm}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setSubmitted(values);
        startTransition(() => action(data));
      }}
    >
      {category && <input type="hidden" name="id" value={category.id} />}
      {category && isSub && <input type="hidden" name="tile_image" value={values.tileImage} />}

      <div className={styles.formGrid}>
        <div className={styles.formMain}>
          <section className={styles.card} aria-labelledby="sec-general">
            <h2 id="sec-general" className={styles.cardTitle}>
              General
            </h2>
            <Field label="Nombre" htmlFor="name" error={errors.name}>
              <input
                id="name"
                name="name"
                className={control}
                value={values.name}
                required
                aria-invalid={!!errors.name || undefined}
                aria-describedby={describedBy("name", { error: errors.name })}
                onChange={(e) => {
                  const name = e.target.value;
                  setValues((v) => ({ ...v, name, slug: slugAuto ? slugify(name) : v.slug }));
                }}
              />
            </Field>
            <Field
              label="Slug (dirección web)"
              htmlFor="slug"
              error={errors.slug}
              hint={
                isNew ? (
                  <>
                    Su página quedará en <code>{href}</code>. Solo minúsculas, números y guiones. <strong>Después de crearla ya no se puede cambiar.</strong>
                  </>
                ) : (
                  <>
                    <strong>Bloqueado:</strong> cambiarlo rompería la dirección de su página (<code>{category.href}</code>) y los enlaces que ya existen
                    (Google, catálogos).
                  </>
                )
              }
            >
              <input
                id="slug"
                name="slug"
                className={control}
                value={values.slug}
                readOnly={!isNew}
                required
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-invalid={!!errors.slug || undefined}
                aria-describedby={describedBy("slug", { hint: true, error: errors.slug })}
                onChange={(e) => {
                  setSlugAuto(false);
                  set("slug", e.target.value.toLowerCase());
                }}
              />
            </Field>
            {isNew ? (
              <Field
                label="Categoría principal"
                htmlFor="parent"
                error={errors.parent}
                hint="Solo Sillería y Mobiliario Nacional: son las principales que muestran sus subcategorías en un mosaico."
              >
                <select
                  id="parent"
                  name="parent"
                  className={control}
                  value={values.parent}
                  required
                  aria-describedby={describedBy("parent", { hint: true, error: errors.parent })}
                  onChange={(e) => set("parent", e.target.value)}
                >
                  <option value="">Elige una…</option>
                  {parentOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              parent && (
                <Field label="Categoría principal" htmlFor="parent-name" hint="No se puede cambiar: cambiaría la dirección de su página.">
                  <input id="parent-name" className={control} value={parent.name} readOnly aria-describedby="parent-name-hint" />
                </Field>
              )
            )}
            <Field
              label="Descripción"
              htmlFor="description"
              hint={showSeo ? "Se muestra debajo del título en su página." : "Esta categoría no tiene página propia: la descripción no se muestra en el sitio."}
            >
              <textarea
                id="description"
                name="description"
                className={control}
                rows={5}
                value={values.description}
                onChange={(e) => set("description", e.target.value)}
                aria-describedby="description-hint"
              />
            </Field>
          </section>

          {showSeo && (
            <details className={styles.card}>
              <summary className={styles.summary}>SEO avanzado</summary>
              <p className={styles.muted}>Déjalos vacíos para usar el valor calculado (el texto gris). Solo escribe algo si quieres uno distinto.</p>
              <Field label="Título SEO" htmlFor="seo_title" hint={`${(values.seoTitle || defaultCategoryTitle(values.name || "Nombre")).length} caracteres (recomendado: hasta 60).`}>
                <input
                  id="seo_title"
                  name="seo_title"
                  className={control}
                  value={values.seoTitle}
                  placeholder={defaultCategoryTitle(values.name || "Nombre")}
                  onChange={(e) => set("seoTitle", e.target.value)}
                  aria-describedby="seo_title-hint"
                />
              </Field>
              <Field label="Descripción SEO" htmlFor="seo_description" hint={`${values.seoDescription.length} caracteres (recomendado: hasta 160). Vacía = sin meta description.`}>
                <textarea
                  id="seo_description"
                  name="seo_description"
                  className={`${control} ${styles.shortArea}`}
                  value={values.seoDescription}
                  onChange={(e) => set("seoDescription", e.target.value)}
                  aria-describedby="seo_description-hint"
                />
              </Field>
              <Field label="Descripción para redes (Open Graph)" htmlFor="seo_og_description" hint="Vacía = la misma descripción SEO.">
                <textarea
                  id="seo_og_description"
                  name="seo_og_description"
                  className={`${control} ${styles.shortArea}`}
                  value={values.seoOgDescription}
                  placeholder={values.seoDescription}
                  onChange={(e) => set("seoOgDescription", e.target.value)}
                  aria-describedby="seo_og_description-hint"
                />
              </Field>
              <Field label="Imagen para redes (Open Graph)" htmlFor="seo_og_image" hint="Ruta o URL. Vacía = sin imagen.">
                <input
                  id="seo_og_image"
                  name="seo_og_image"
                  className={control}
                  value={values.seoOgImage}
                  onChange={(e) => set("seoOgImage", e.target.value)}
                  aria-describedby="seo_og_image-hint"
                />
              </Field>
            </details>
          )}
        </div>

        <div className={styles.formAside}>
          <section className={styles.card} aria-labelledby="sec-donde">
            <h2 id="sec-donde" className={styles.cardTitle}>
              Dónde se ve
            </h2>
            <p className={styles.muted}>{usedIn}</p>
            {category && (
              <>
                <p className={styles.muted}>
                  {category.productCount === 1 ? "1 producto" : `${category.productCount} productos`} en esta categoría.
                </p>
                <a href={category.href} target="_blank" rel="noreferrer" className={styles.textLink}>
                  Ver en el sitio ↗
                </a>
              </>
            )}
          </section>
          {isSub && (
            <section className={styles.card} aria-labelledby="sec-mosaico">
              <h2 id="sec-mosaico" className={styles.cardTitle}>
                Imagen del mosaico
              </h2>
              <p className={styles.muted}>La foto con la que aparece en el mosaico de su página principal. Sin imagen, no aparece en el mosaico.</p>
              <TileImageField
                categoryId={category?.id ?? null}
                value={values.tileImage}
                onChange={(src) => set("tileImage", src)}
                registerDiscard={(fn) => (discardTile.current = fn)}
                savedToken={saved}
              />
              {errors.tile_image && <p className={styles.fieldError}>{errors.tile_image}</p>}
            </section>
          )}
        </div>
      </div>

      <div className={styles.actionBar}>
        <div className={styles.actionBarInner}>
          <span className={styles.dirty} aria-live="polite">
            {saving ? "Guardando…" : dirty ? "Cambios sin guardar" : category ? "Todo guardado" : ""}
          </span>
          {category && canDeleteCategory(category) && (
            <Button variant="ghost" className={styles.deleteButton} disabled={saving} onClick={() => setDeleting(category.productCount ? "blocked" : "confirm")}>
              Borrar
            </Button>
          )}
          <Button type="submit" pending={saving} pendingLabel="Guardando…" disabled={!isNew && !dirty}>
            {isNew ? "Crear subcategoría" : "Guardar cambios"}
          </Button>
        </div>
      </div>

      {category && (
        <>
          <ConfirmDialog
            open={deleting === "blocked"}
            title="Todavía tiene productos"
            confirmLabel="Entendido"
            onCancel={() => setDeleting(null)}
            onConfirm={() => setDeleting(null)}
          >
            <p>
              «{category.name}» tiene {category.productCount === 1 ? "1 producto" : `${category.productCount} productos`}. Muévelos a otra categoría (desde
              cada producto) antes de borrarla.
            </p>
          </ConfirmDialog>
          <TypeToDeleteDialog
            name={deleting === "confirm" ? category.name : null}
            onClose={() => setDeleting(null)}
            onDelete={() => deleteCategory(category.id)}
            onDone={(result) => {
              setToast(result);
              if (result.ok) {
                setSaved(values);
                router.push(panelPath("categorias/?aviso=borrada"));
              }
            }}
            warning={
              <p>
                <strong>Su página dejará de existir:</strong> <code>{category.href}</code> dará “página no encontrada” y sale del sitemap y del mosaico de su
                página principal.
              </p>
            }
          />
        </>
      )}
      {leaveDialog}
      <Toast message={toast?.message ?? null} tone={toast?.ok === false ? "error" : "success"} onClose={closeToast} />
    </form>
  );
}
