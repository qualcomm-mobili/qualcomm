import { SeoExtras } from "@/components/SeoExtras";
import { LinkCards } from "@/components/ui/LinkCards";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import page from "@/content/pages/gracias-por-contactarnos.json";
import { buildMetadata, type PageSeo } from "@/lib/seo";

export const metadata = buildMetadata(page.seo as PageSeo);

export default function GraciasPage() {
  const crumbs = [{ label: "Inicio", href: "/" }, { label: "Gracias por contactarnos" }];
  return (
    <>
      <SeoExtras seo={page.seo as PageSeo} crumbs={crumbs} />
      <PageHeader crumbs={crumbs} title={page.title} intro={page.text} />
      <Section tone="alt" title={page.next.title}>
        <LinkCards items={page.next.items} />
      </Section>
    </>
  );
}
