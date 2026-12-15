import { SeoExtras } from "@/components/SeoExtras";
import { CategoryGrid } from "@/components/ui/CategoryCard";
import { LinkCards } from "@/components/ui/LinkCards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import page from "@/content/pages/catalogo.json";
import site from "@/content/site.json";
import { buildMetadata, type PageSeo } from "@/lib/seo";

export const metadata = buildMetadata(page.seo as PageSeo);

export default function CatalogoPage() {
  const crumbs = [{ label: "Inicio", href: "/" }, { label: page.title }];
  return (
    <>
      <SeoExtras seo={page.seo as PageSeo} crumbs={crumbs} />
      <PageHeader crumbs={crumbs} title={page.title} intro={page.intro} />
      <Section spacing="tight">
        <CategoryGrid items={site.navigation.catalog.categories} />
      </Section>
      <Section tone="alt" title="Más formas *de* explorar">
        <LinkCards items={page.more} />
      </Section>
    </>
  );
}
