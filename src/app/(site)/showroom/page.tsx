import { SeoExtras } from "@/components/SeoExtras";
import { ContactInfo } from "@/components/ui/ContactInfo";
import { LinkButton } from "@/components/ui/LinkButton";
import { MapEmbed } from "@/components/ui/MapEmbed";
import { PageHeader } from "@/components/ui/PageHeader";
import { Section } from "@/components/ui/Section";
import { SplitSection } from "@/components/ui/SplitSection";
import page from "@/content/pages/showroom.json";
import { buildMetadata, type PageSeo } from "@/lib/seo";
import styles from "./showroom.module.css";

export const metadata = buildMetadata(page.seo as PageSeo);

export default function ShowroomPage() {
  const crumbs = [{ label: "Inicio", href: "/" }, { label: page.title }];
  return (
    <>
      <SeoExtras seo={page.seo as PageSeo} crumbs={crumbs} />
      <PageHeader crumbs={crumbs} title={page.title} intro={page.intro}>
        <address className={styles.address}>
          {page.address.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </address>
      </PageHeader>
      <Section spacing="tight">
        <MapEmbed {...page.map} />
      </Section>
      <SplitSection
        tone="alt"
        title={page.visit.title}
        aside={
          <>
            <p>{page.visit.text}</p>
            <LinkButton href={page.visit.link.href} size="lg">
              {page.visit.link.label}
            </LinkButton>
          </>
        }
      >
        <ContactInfo address={false} />
      </SplitSection>
    </>
  );
}
