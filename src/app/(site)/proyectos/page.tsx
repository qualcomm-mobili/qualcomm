import { SeoExtras } from "@/components/SeoExtras";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProjectGrid } from "@/components/ui/ProjectGrid";
import { Section } from "@/components/ui/Section";
import page from "@/content/pages/proyectos.json";
import { buildMetadata, type PageSeo } from "@/lib/seo";

export const metadata = buildMetadata(page.seo as PageSeo);

/** Cada proyecto es una galería: se ve la primera foto y el resto se abre en el visor. */
export default function ProyectosPage() {
  const crumbs = [{ label: "Inicio", href: "/" }, { label: page.title }];
  return (
    <>
      <SeoExtras seo={page.seo as PageSeo} crumbs={crumbs} />
      <PageHeader crumbs={crumbs} title={page.title} intro={page.intro} />
      <Section spacing="tight">
        <ProjectGrid projects={page.projects} />
      </Section>
    </>
  );
}
