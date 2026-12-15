import { SeoExtras } from "@/components/SeoExtras";
import { ContactInfo } from "@/components/ui/ContactInfo";
import { LeadForm } from "@/components/ui/LeadForm";
import { MapEmbed } from "@/components/ui/MapEmbed";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { SplitSection } from "@/components/ui/SplitSection";
import page from "@/content/pages/contacto.json";
import showroom from "@/content/pages/showroom.json";
import { getCatalog } from "@/lib/catalog";
import { buildMetadata, type PageSeo } from "@/lib/seo";

export const metadata = buildMetadata(page.seo as PageSeo);

/** Formulario general. Con ?producto=slug (desde "¡Me interesa!") llega prellenado con el producto. */
export default async function ContactoPage() {
  const { listedProducts } = await getCatalog();
  const crumbs = [{ label: "Inicio", href: "/" }, { label: page.title }];
  return (
    <>
      <SeoExtras seo={page.seo as PageSeo} crumbs={crumbs} />
      <PageHeader crumbs={crumbs} title={page.title} intro={page.intro} />
      <SplitSection tone="alt" title="Escríbenos" aside={<ContactInfo />}>
        <LeadForm variant="contacto" products={Object.fromEntries(listedProducts.map((p) => [p.slug, p.name]))} />
      </SplitSection>
      <Section title="Dónde estamos">
        <MapEmbed {...showroom.map} />
      </Section>
    </>
  );
}
