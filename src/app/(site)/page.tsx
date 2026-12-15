import { SeoExtras } from "@/components/SeoExtras";
import { Banner } from "@/components/ui/Banner";
import { CategoryGrid } from "@/components/ui/CategoryCard";
import { FeatureGrid } from "@/components/ui/Feature";
import { Hero } from "@/components/ui/Hero";
import { LinkButton } from "@/components/ui/LinkButton";
import { MediaPair } from "@/components/ui/MediaPair";
import { ProjectGrid } from "@/components/ui/ProjectGrid";
import { Section } from "@/components/ui/Section";
import home from "@/content/pages/home.json";
import site from "@/content/site.json";
import { featuredProjects } from "@/lib/projects";
import { buildMetadata, type PageSeo } from "@/lib/seo";

export const metadata = buildMetadata(home.seo as PageSeo);

export default function HomePage() {
  const { hero, categories, reasons, compare, projects, business, closing } = home;
  return (
    <>
      <SeoExtras seo={home.seo as PageSeo} crumbs={[{ label: "Inicio" }]} />
      <Hero title={hero.title} text={hero.text} image={hero.image}>
        <LinkButton href={hero.primary.href} size="lg">
          {hero.primary.label}
        </LinkButton>
        <LinkButton href={hero.secondary.href} size="lg" variant="secondary">
          {hero.secondary.label}
        </LinkButton>
      </Hero>

      <Section
        title={categories.title}
        intro={<p>{categories.intro}</p>}
        action={
          <LinkButton href={categories.action.href} variant="text">
            {categories.action.label}
          </LinkButton>
        }
      >
        <CategoryGrid items={site.navigation.catalog.categories} />
      </Section>

      <Section tone="alt" title={reasons.title}>
        <FeatureGrid items={reasons.items} />
      </Section>

      <Section title={compare.title} intro={<p>{compare.intro}</p>}>
        <MediaPair items={compare.items} />
      </Section>

      <Section
        tone="alt"
        title={projects.title}
        action={
          <LinkButton href={projects.action.href} variant="text">
            {projects.action.label}
          </LinkButton>
        }
      >
        <ProjectGrid projects={featuredProjects(projects.featured)} />
      </Section>

      <Banner title={business.title} text={business.text} image={business.image}>
        <LinkButton href={business.link.href} size="lg">
          {business.link.label}
        </LinkButton>
      </Banner>

      <Section
        title={closing.title}
        intro={<p>{closing.text}</p>}
        action={
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)" }}>
            <LinkButton href={closing.primary.href} size="lg">
              {closing.primary.label}
            </LinkButton>
            <LinkButton href={closing.secondary.href} size="lg" variant="secondary">
              {closing.secondary.label}
            </LinkButton>
          </div>
        }
      />
    </>
  );
}
