"use client";

import { startTransition, useActionState, useCallback, useState } from "react";
import { saveCategory } from "@/lib/admin/actions";
import type { ActionResult } from "@/lib/admin/errors";
import type { AdminCategory } from "@/lib/admin/data";
import { Button } from "../Button";
import { Field, control, describedBy } from "../Field";
import { Toast } from "../Toast";
import { useUnsavedChanges } from "./useUnsavedChanges";
import styles from "./admin.module.css";

/** Edición de una categoría (v1: nombre, descripción y SEO; sin crear ni borrar). */
export function CategoryForm({ category, usedIn }: { category: AdminCategory; usedIn: string }) {
  const initial = {
    name: category.name,
    description: category.description,
    seoTitle: category.seoTitle ?? "",
    seoDescription: category.seoDescription ?? "",
    seoOgDescription: category.seoOgDescription ?? "",
    seoOgImage: category.seoOgImage ?? "",
  };
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  // Lo que se envió: si sale bien, eso (y no lo que se haya tecleado después) pasa a ser "lo guardado".
  const [submitted, setSubmitted] = useState<typeof initial | null>(null);
  const [state, action, saving] = useActionState(saveCategory, null);
  const [toast, setToast] = useState<ActionResult | null>(null);
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  const leaveDialog = useUnsavedChanges(dirty && !saving);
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

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setSubmitted(values);
    startTransition(() => action(data));
      }}
    >
      <input type="hidden" name="id" value={category.id} />
      <section className={styles.card} aria-labelledby="sec-datos">
        <h2 id="sec-datos" className={styles.cardTitle}>
          Datos
        </h2>
        <p className={styles.muted}>{usedIn}</p>
        <Field label="Nombre" htmlFor="name" error={errors.name}>
          <input
            id="name"
            name="name"
            className={control}
            value={values.name}
            required
            aria-invalid={!!errors.name || undefined}
            aria-describedby={describedBy("name", { error: errors.name })}
            onChange={(e) => set("name", e.target.value)}
          />
        </Field>
        <Field label="Descripción" htmlFor="description" hint={category.hasArchive ? "Se muestra debajo del título en su página de categoría." : "Esta categoría no tiene página propia: la descripción no se muestra en el sitio por ahora."}>
          <textarea id="description" name="description" className={control} rows={5} value={values.description} onChange={(e) => set("description", e.target.value)} aria-describedby="description-hint" />
        </Field>
      </section>

      {category.hasArchive ? (
        <section className={styles.card} aria-labelledby="sec-seo">
          <h2 id="sec-seo" className={styles.cardTitle}>
            SEO de su página
          </h2>
          <Field label="Título SEO" htmlFor="seo_title" error={errors.seo_title} hint={`${values.seoTitle.length} caracteres (recomendado: hasta 60).`}>
            <input
              id="seo_title"
              name="seo_title"
              className={control}
              value={values.seoTitle}
              required
              aria-invalid={!!errors.seo_title || undefined}
              aria-describedby={describedBy("seo_title", { hint: true, error: errors.seo_title })}
              onChange={(e) => set("seoTitle", e.target.value)}
            />
          </Field>
          <Field label="Descripción SEO" htmlFor="seo_description" hint={`${values.seoDescription.length} caracteres (recomendado: hasta 160). Vacía = sin meta description.`}>
            <textarea id="seo_description" name="seo_description" className={`${control} ${styles.shortArea}`} value={values.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} aria-describedby="seo_description-hint" />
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
            <input id="seo_og_image" name="seo_og_image" className={control} value={values.seoOgImage} onChange={(e) => set("seoOgImage", e.target.value)} aria-describedby="seo_og_image-hint" />
          </Field>
        </section>
      ) : (
        <p className={styles.muted}>Esta categoría no tiene página de archivo propia, así que no tiene SEO que editar aquí.</p>
      )}

      <div className={styles.actionBar}>
        <div className={styles.actionBarInner}>
          <span className={styles.dirty} aria-live="polite">
            {saving ? "Guardando…" : dirty ? "Cambios sin guardar" : "Todo guardado"}
          </span>
          <a href={category.href} target="_blank" rel="noreferrer" className={styles.textLink}>
            Ver en el sitio ↗
          </a>
          <Button type="submit" pending={saving} pendingLabel="Guardando…" disabled={!dirty}>
            Guardar cambios
          </Button>
        </div>
      </div>
      {leaveDialog}
      <Toast message={toast?.message ?? null} tone={toast?.ok === false ? "error" : "success"} onClose={closeToast} />
    </form>
  );
}
