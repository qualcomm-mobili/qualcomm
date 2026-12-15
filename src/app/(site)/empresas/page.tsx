import { SeoExtras } from "@/components/SeoExtras";
import { CategoryGrid } from "@/components/ui/CategoryCard";
import { Container } from "@/components/ui/Container";
import { Faq } from "@/components/ui/Faq";
import { StatList } from "@/components/ui/Feature";
import { Hero } from "@/components/ui/Hero";
import { LeadForm } from "@/components/ui/LeadForm";
import { LinkButton } from "@/components/ui/LinkButton";
import { MediaPair } from "@/components/ui/MediaPair";
import { ProjectGrid } from "@/components/ui/ProjectGrid";
import { Section } from "@/components/ui/Section";
import { SplitSection } from "@/components/ui/SplitSection";
import { Steps } from "@/components/ui/Steps";
import page from "@/content/pages/empresas.json";
import { featuredProjects } from "@/lib/projects";
import { buildMetadata, type PageSeo } from "@/lib/seo";
import styles from "./empresas.module.css";

const seo = page.seo as PageSeo;
export const metadata = buildMetadata(seo);

/** Página de venta para compras corporativas. */
export default function EmpresasPage() {
  const { hero, stats, spaces, process, compare, projects, faq, form, service } = page;
  const crumbs = [{ label: "Inicio", href: "/" }, { label: page.title }];
  return (
    <>
      <SeoExtras seo={seo} crumbs={crumbs} service={{ ...service, description: seo.description }} />
      <Hero variant="split" crumbs={crumbs} title={hero.title} text={hero.text} image={hero.image} imageAlt={hero.imageAlt}>
        <LinkButton href="#cotizar" size="lg">
          {hero.cta}
        </LinkButton>
        <LinkButton href={hero.secondary.href} size="lg" variant="secondary">
          {hero.secondary.label}
        </LinkButton>
      </Hero>

      <section className={styles.proof} aria-label="Por qué Qualcomm">
        <Container>
          <StatList items={stats} />
        </Container>
      </section>

      <Section title={spaces.title}>
        <CategoryGrid items={spaces.items} />
      </Section>

      <Section tone="inverse" title={process.title}>
        <Steps items={process.items} />
      </Section>

      <Section title={compare.title} intro={<p>{compare.intro}</p>}>
        <MediaPair items={compare.items} />
      </Section>

      <Section
        id="proyectos"
        tone="alt"
        title={projects.title}
        action={
          <LinkButton href={projects.action.href} variant="text">
            {projects.action.label}
          </LinkButton>
        }
      >
        <ProjectGrid projects={featuredProjects(projects.featured)} columns={3} />
      </Section>

      <SplitSection title={faq.title}>
        <Faq items={faq.items} />
      </SplitSection>

      <SplitSection id="cotizar" tone="alt" title={form.title} aside={<p>{form.intro}</p>}>
        <LeadForm variant="empresarial" />
      </SplitSection>
    </>
  );
}
