"use client";

import Image from "next/image";
import { startTransition, useActionState, useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { defaultProductTitle, plainText } from "@/lib/catalog-data";
import { saveProduct } from "@/lib/admin/actions";
import type { ActionResult } from "@/lib/admin/errors";
import type { AdminCategory, AdminProduct } from "@/lib/admin/data";
import { slugify } from "@/lib/admin/format";
import { Button } from "../Button";
import { Field, control, describedBy } from "../Field";
import { Toast } from "../Toast";
import { RichPreview } from "./RichPreview";
import { DeleteProductDialog } from "./DeleteProductDialog";
import { StatusSelect } from "./StatusSelect";
import { STATUS_ORDER, allowedStatuses, formatPrice, parsePrice, statusBlockReason } from "@/lib/admin/status";
import { isVisibleStatus, type ProductStatus } from "@/lib/product-status";
import { useUnsavedChanges } from "./useUnsavedChanges";
import styles from "./admin.module.css";
import { panelPath } from "@/lib/admin/paths";

type Props = {
  product: AdminProduct | null;
  categories: AdminCategory[];
  /** Principal y subcategoría actuales (calculadas en el servidor). */
  mainId: number | null;
  subId: number | null;
  notice?: string | null;
};

type Values = {
  name: string;
  slug: string;
  main: string;
  sub: string;
  short: string;
  status: ProductStatus;
  price: string;
  seoTitle: string;
  seoDescription: string;
  ogImage: string;
};

const SEO_TITLE_MAX = 60;
const SEO_DESC_MAX = 160;

export function ProductForm({ product, categories, mainId, subId, notice }: Props) {
  const router = useRouter();
  const initial: Values = {
    name: product?.name ?? "",
    slug: product?.slug ?? "",
    main: mainId ? String(mainId) : "",
    sub: subId ? String(subId) : "",
    short: product?.shortDescription ?? "",
    status: product?.status ?? "borrador",
    price: formatPrice(product?.price ?? null),
    seoTitle: product?.seoTitle ?? "",
    seoDescription: product?.seoDescription ?? "",
    ogImage: product?.ogImage ?? "",
  };
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(initial);
  // Lo que se envió: si sale bien, eso (y no lo que se haya tecleado después) pasa a ser "lo guardado".
  const [submitted, setSubmitted] = useState<Values | null>(null);
  // En un producto nuevo el slug sigue al nombre hasta que se edita a mano.
  const [slugAuto, setSlugAuto] = useState(!product);
  const [state, action, saving] = useActionState(saveProduct, null);
  const [toast, setToast] = useState<ActionResult | null>(notice ? { ok: true, message: notice } : null);
  const [deleting, setDeleting] = useState(false);

  const locked = !!product?.publishedAt;
  const hasPhotos = !!product?.images.length;
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  const leaveDialog = useUnsavedChanges(dirty && !saving);
  const errors = state?.ok === false ? (state.fields ?? {}) : {};
  const closeToast = useCallback(() => setToast(null), []);

  // Resultado de guardar: aviso y, si salió bien, lo guardado pasa a ser la referencia de "sin cambios".
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state) {
      setToast(state);
      if (state.ok && submitted) setSaved(submitted);
    }
  }

  // Si el estado cambia desde fuera (p. ej. otra pestaña) y se recarga la página, se refleja aquí.
  const serverStatus = product?.status ?? "borrador";
  const [lastStatus, setLastStatus] = useState(serverStatus);
  if (serverStatus !== lastStatus) {
    setLastStatus(serverStatus);
    setValues((v) => ({ ...v, status: serverStatus }));
    setSaved((v) => ({ ...v, status: serverStatus }));
  }
  const blocked = Object.fromEntries(STATUS_ORDER.map((st) => [st, statusBlockReason(st, hasPhotos)]).filter(([, why]) => why)) as Partial<
    Record<ProductStatus, string>
  >;

  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((v) => ({ ...v, [key]: value }));
  const mains = categories.filter((c) => c.parentId === null);
  const subs = categories.filter((c) => values.main && c.parentId === Number(values.main));

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setSubmitted(values);
    startTransition(() => action(data));
  };

  const seoTitlePlaceholder = defaultProductTitle(values.name || "Nombre");
  const seoDescPlaceholder = plainText(values.short) || "(la descripción corta, sin formato)";
  const ogPlaceholder = product?.images[0]?.src ?? "(la primera foto del producto)";

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {product && <input type="hidden" name="id" value={product.id} />}

      <section className={styles.card} aria-labelledby="sec-datos">
        <h2 id="sec-datos" className={styles.cardTitle}>
          Datos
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
              setValues((v) => ({ ...v, name, slug: slugAuto && !locked ? slugify(name) : v.slug }));
            }}
          />
        </Field>

        <Field
          label="Slug (dirección web)"
          htmlFor="slug"
          error={errors.slug}
          hint={
            locked ? (
              <>
                <strong>Bloqueado:</strong> este producto ya se publicó. Cambiar el slug rompería los enlaces que ya existen (Google, WhatsApp, catálogos).
              </>
            ) : (
              <>
                La ficha quedará en <code>/producto/{values.slug || "…"}/</code>. Solo minúsculas, números y guiones. Se puede cambiar mientras el producto nunca se haya publicado.
                {!slugAuto && values.name && slugify(values.name) !== values.slug && (
                  <>
                    {" "}
                    <button
                      type="button"
                      className={styles.inlineButton}
                      onClick={() => {
                        setSlugAuto(true);
                        set("slug", slugify(values.name));
                      }}
                    >
                      Generar desde el nombre
                    </button>
                  </>
                )}
              </>
            )
          }
        >
          <input
            id="slug"
            name="slug"
            className={control}
            value={values.slug}
            readOnly={locked}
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

        <div className={styles.twoCols}>
          <Field label="Categoría principal" htmlFor="main_category" error={errors.main_category}>
            <select
              id="main_category"
              name="main_category"
              className={control}
              value={values.main}
              required
              aria-invalid={!!errors.main_category || undefined}
              onChange={(e) => setValues((v) => ({ ...v, main: e.target.value, sub: "" }))}
            >
              <option value="">Elige una…</option>
              {mains.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Subcategoría"
            htmlFor="sub_category"
            error={errors.sub_category}
            hint={values.main && !subs.length ? "Esta categoría no tiene subcategorías." : "Opcional. Si eliges una, la ficha se ubica en ella (breadcrumb y productos relacionados)."}
          >
            <select
              id="sub_category"
              name="sub_category"
              className={control}
              value={values.sub}
              disabled={!subs.length}
              aria-describedby={describedBy("sub_category", { hint: true, error: errors.sub_category })}
              onChange={(e) => set("sub", e.target.value)}
            >
              <option value="">Ninguna</option>
              {subs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field
          label="Precio (MXN)"
          htmlFor="price"
          error={errors.price}
          hint="Opcional. Solo se ve en el panel: no se muestra en el sitio ni se puede leer con la llave pública."
        >
          <div className={styles.priceInput}>
            <span aria-hidden="true">$</span>
            <input
              id="price"
              name="price"
              className={control}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={values.price}
              aria-invalid={!!errors.price || undefined}
              aria-describedby={describedBy("price", { hint: true, error: errors.price })}
              onChange={(e) => set("price", e.target.value)}
              onBlur={() => {
                const n = parsePrice(values.price);
                if (n !== null && !Number.isNaN(n)) set("price", formatPrice(n));
              }}
            />
            <span aria-hidden="true">MXN</span>
          </div>
        </Field>
      </section>

      <section className={styles.card} aria-labelledby="sec-desc">
        <h2 id="sec-desc" className={styles.cardTitle}>
          Descripción corta
        </h2>
        <div className={styles.editorGrid}>
          <Field
            label="Texto"
            htmlFor="short_description"
            hint={
              <ul className={styles.formatHelp}>
                <li>
                  <code>**texto**</code> → <strong>negrita</strong>
                </li>
                <li>Enter → salto de línea</li>
                <li>
                  Línea que empieza con <code>- </code> (guion y espacio) → viñeta de lista
                </li>
              </ul>
            }
          >
            <textarea
              id="short_description"
              name="short_description"
              className={control}
              value={values.short}
              rows={10}
              aria-describedby="short_description-hint"
              onChange={(e) => set("short", e.target.value)}
            />
          </Field>
          <div className={styles.preview} aria-live="polite">
            <p className={styles.previewLabel}>Vista previa</p>
            <RichPreview text={values.short} />
          </div>
        </div>
      </section>

      <section className={styles.card} aria-labelledby="sec-fotos">
        <h2 id="sec-fotos" className={styles.cardTitle}>
          Fotos
        </h2>
        {hasPhotos ? (
          <ul className={styles.gallery}>
            {product!.images.map((im, i) => (
              <li key={im.src + i}>
                <Image src={im.src} alt={im.alt} width={im.width} height={im.height} sizes="(max-width: 600px) 30vw, 140px" />
                {i === 0 && <span className={styles.galleryTag}>Principal</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.muted}>Este producto aún no tiene fotos.</p>
        )}
        <p className={styles.muted}>Por ahora las fotos solo se muestran aquí; agregarlas y ordenarlas llega en la siguiente actualización del panel.</p>
      </section>

      <section className={styles.card} aria-labelledby="sec-estado">
        <h2 id="sec-estado" className={styles.cardTitle}>
          Estado
        </h2>
        {product ? (
          <>
            <div>
              <StatusSelect
                name="status"
                label="Estado del producto"
                value={values.status}
                options={allowedStatuses(product.publishedAt)}
                blocked={blocked}
                onChange={(st) => set("status", st)}
              />
            </div>
            <p className={styles.muted}>
              Pasa el mouse sobre cada opción (o toca ⓘ en el celular) para ver qué significa. El cambio se aplica al guardar.
              {!hasPhotos && " Para que se vea en el sitio necesita al menos una foto."}
            </p>
            {errors.status && <p className={styles.fieldError}>{errors.status}</p>}
          </>
        ) : (
          <p className={styles.muted}>
            Los productos nuevos se crean en <strong>Borrador</strong> (no se ven en el sitio) y al inicio de la tienda. Revísalo y cambia su estado cuando
            esté listo.
          </p>
        )}
      </section>

      <details className={styles.card}>
        <summary className={styles.summary}>SEO avanzado</summary>
        <p className={styles.muted}>Déjalos vacíos para usar el valor calculado (el texto gris). Solo escribe algo si quieres uno distinto.</p>
        <Field label="Título SEO" htmlFor="seo_title" hint={`${(values.seoTitle || seoTitlePlaceholder).length} caracteres (recomendado: hasta ${SEO_TITLE_MAX}).`}>
          <input id="seo_title" name="seo_title" className={control} value={values.seoTitle} placeholder={seoTitlePlaceholder} onChange={(e) => set("seoTitle", e.target.value)} aria-describedby="seo_title-hint" />
        </Field>
        <Field
          label="Descripción SEO"
          htmlFor="seo_description"
          hint={`${(values.seoDescription || plainText(values.short)).length} caracteres (recomendado: hasta ${SEO_DESC_MAX}).`}
        >
          <textarea
            id="seo_description"
            name="seo_description"
            className={`${control} ${styles.shortArea}`}
            value={values.seoDescription}
            placeholder={seoDescPlaceholder}
            onChange={(e) => set("seoDescription", e.target.value)}
            aria-describedby="seo_description-hint"
          />
        </Field>
        <Field label="Imagen para redes (Open Graph)" htmlFor="og_image" hint="Ruta o URL de la imagen que se ve al compartir el enlace.">
          <input id="og_image" name="og_image" className={control} value={values.ogImage} placeholder={ogPlaceholder} onChange={(e) => set("ogImage", e.target.value)} aria-describedby="og_image-hint" />
        </Field>
      </details>

      <div className={styles.actionBar}>
        <div className={styles.actionBarInner}>
          <span className={styles.dirty} aria-live="polite">
            {saving ? "Guardando…" : dirty ? "Cambios sin guardar" : product ? "Todo guardado" : ""}
          </span>
          {product && (
            <>
              {isVisibleStatus(product.status) && (
                <a href={`/producto/${product.slug}/`} target="_blank" rel="noreferrer" className={styles.textLink}>
                  Ver en el sitio ↗
                </a>
              )}
              <Button variant="ghost" className={styles.deleteButton} disabled={saving} onClick={() => setDeleting(true)}>
                Borrar
              </Button>
            </>
          )}
          <Button type="submit" pending={saving} pendingLabel="Guardando…" disabled={!!product && !dirty}>
            {product ? "Guardar cambios" : "Crear producto"}
          </Button>
        </div>
      </div>

      <DeleteProductDialog
        product={deleting && product ? { id: product.id, name: product.name, slug: product.slug, status: product.status } : null}
        onClose={() => setDeleting(false)}
        onDone={(result) => {
          setToast(result);
          if (result.ok) {
            setSaved(values); // ya no hay nada que avisar al salir
            router.push(panelPath("productos/?aviso=borrado"));
          }
        }}
      />
      {leaveDialog}
      <Toast message={toast?.message ?? null} tone={toast?.ok === false ? "error" : "success"} onClose={closeToast} />
    </form>
  );
}
