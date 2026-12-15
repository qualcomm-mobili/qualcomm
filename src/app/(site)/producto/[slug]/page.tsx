import { notFound } from "next/navigation";
import { RichText } from "@/components/RichText";
import { SeoExtras } from "@/components/SeoExtras";
import { Badge } from "@/components/ui/Badge";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { Heading } from "@/components/ui/Heading";
import { LinkButton } from "@/components/ui/LinkButton";
import { ProductGallery } from "@/components/ui/ProductGallery";
import { ProductGrid } from "@/components/ui/ProductGrid";
import { Section } from "@/components/ui/Section";
import { getCatalog } from "@/lib/catalog";
import { allImages } from "@/lib/catalog-data";
import { contactHref, whatsappHref, whatsappMessage } from "@/lib/contact";
import { withSize } from "@/lib/media";
import { PUBLIC_STATUS_LABEL } from "@/lib/product-status";
import { buildMetadata } from "@/lib/seo";
import styles from "./product.module.css";

/**
 * Fichas publicadas generadas en el build; las que se publiquen después se generan en la primera visita
 * (y se revalidan cuando el panel guarda). Slug inexistente o despublicado: notFound() → 404 real.
 */
export const dynamicParams = true;
export const generateStaticParams = async () => (await getCatalog()).products.map((p) => ({ slug: p.slug }));

export async function generateMetadata({ params }: PageProps<"/producto/[slug]">) {
  const product = (await getCatalog()).getProduct((await params).slug);
  return product ? buildMetadata(product.seo) : {};
}

export default async function ProductPage({ params }: PageProps<"/producto/[slug]">) {
  const { getProduct, categoryChain, archivePath, relatedProducts } = await getCatalog();
  const product = getProduct((await params).slug);
  if (!product) notFound();

  const chain = categoryChain(product.primaryCategory);
  // El JSON-LD conserva las rutas /categoria-producto/… de siempre; los enlaces visibles van directo a la página.
  const crumbs = (href: (c: (typeof chain)[number]) => string) => [
    { label: "Inicio", href: "/" },
    ...chain.map((c) => ({ label: c.name, href: href(c) })),
    { label: product.name },
  ];
  const category = chain.at(-1);
  const related = relatedProducts(product);
  const available = !product.status;
  const whatsapp = whatsappHref(whatsappMessage({ product: product.name }));

  return (
    <>
      <SeoExtras
        seo={product.seo}
        crumbs={crumbs(archivePath)}
        pageType="ItemPage"
        product={{
          name: product.name,
          description: product.shortDescription.replace(/\*\*/g, ""),
          category: chain[0]?.name,
          images: allImages(product).map((i) => i.src),
        }}
      />
      <Container className={styles.page}>
        <Breadcrumbs items={crumbs((c) => c.href)} />
        <div className={styles.grid}>
          <ProductGallery images={product.images.map(withSize)} name={product.name} />
          <div className={styles.info}>
            {product.status && <Badge>{PUBLIC_STATUS_LABEL[product.status]}</Badge>}
            <Heading as="h1" size="h2">
              {product.name}
            </Heading>
            {category && <p className={styles.category}>{category.name}</p>}
            {product.shortDescription && <RichText text={product.shortDescription} />}
            {product.description && <RichText text={product.description} />}
            <div className={styles.actions}>
              {/* Próximamente y descontinuado: sin "¡Me interesa!". */}
              {available && (
                <LinkButton href={contactHref(product.slug)} size="lg">
                  ¡Me interesa!
                </LinkButton>
              )}
              {available && whatsapp && (
                <LinkButton href={whatsapp} size="lg" variant="secondary" external data-whatsapp>
                  Cotizar por WhatsApp
                </LinkButton>
              )}
              <LinkButton href={category?.href ?? "/tienda/"} size="lg" variant="secondary">
                Regresar
              </LinkButton>
            </div>
            <div className={styles.business}>
              <p>¿Amueblas una oficina completa?</p>
              <LinkButton href="/empresas/" variant="text">
                Soluciones para empresas
              </LinkButton>
            </div>
          </div>
        </div>
      </Container>

      {related.length > 0 && (
        <Section tone="alt" title="Productos *que* te pueden interesar">
          <ProductGrid products={related} />
        </Section>
      )}
    </>
  );
}
