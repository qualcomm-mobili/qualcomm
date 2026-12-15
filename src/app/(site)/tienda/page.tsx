import { SeoExtras } from "@/components/SeoExtras";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProductCard } from "@/components/ui/ProductCard";
import { ProductFilter } from "@/components/ui/ProductFilter";
import { Section } from "@/components/ui/Section";
import page from "@/content/pages/tienda.json";
import { getCatalog } from "@/lib/catalog";
import { buildMetadata, type PageSeo } from "@/lib/seo";

export const metadata = buildMetadata(page.seo as PageSeo);

/** Todos los productos en una sola página, con filtro por categoría en el navegador (?categoria=slug). */
export default async function TiendaPage() {
  const { listedProducts, categories } = await getCatalog();
  const used = new Set(listedProducts.flatMap((p) => p.categories));
  const crumbs = [{ label: "Inicio", href: "/" }, { label: page.title }];
  return (
    <>
      <SeoExtras seo={page.seo as PageSeo} crumbs={crumbs} pageType="CollectionPage" />
      <PageHeader crumbs={crumbs} title="Todos *los* productos" />
      <Section spacing="tight">
        <ProductFilter
          categories={categories.filter((c) => used.has(c.slug)).map(({ slug, name, parent }) => ({ slug, name, parent }))}
          items={listedProducts.map((p) => ({ slug: p.slug, categories: p.categories, card: <ProductCard product={p} /> }))}
        />
      </Section>
    </>
  );
}
