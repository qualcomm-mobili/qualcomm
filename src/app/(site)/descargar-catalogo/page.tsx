import { SeoExtras } from "@/components/SeoExtras";
import { Heading } from "@/components/ui/Heading";
import { LeadForm } from "@/components/ui/LeadForm";
import { LinkButton } from "@/components/ui/LinkButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { SplitSection } from "@/components/ui/SplitSection";
import page from "@/content/pages/descargar-catalogo.json";
import { buildMetadata, type PageSeo } from "@/lib/seo";

export const metadata = buildMetadata(page.seo as PageSeo);

/** Registra la solicitud del catálogo (todavía no hay un PDF de catálogo en el repo) y enlaza el muestrario. */
export default function DescargarCatalogoPage() {
  const { swatches } = page;
  const crumbs = [{ label: "Inicio", href: "/" }, { label: page.title }];
  return (
    <>
      <SeoExtras seo={page.seo as PageSeo} crumbs={crumbs} />
      <PageHeader crumbs={crumbs} title={page.title} intro={page.intro} />
      <SplitSection
        tone="alt"
        title="Solicita *el* catálogo"
        aside={
          <>
            <Heading as="h3" size="h4">
              {swatches.title}
            </Heading>
            <p>{swatches.text}</p>
            <LinkButton href={swatches.link.href} variant="text" external>
              {swatches.link.label}
            </LinkButton>
          </>
        }
      >
        <LeadForm variant="catalogo" />
      </SplitSection>
    </>
  );
}
