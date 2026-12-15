import { Img } from "@/components/Img";
import { RichText } from "@/components/RichText";
import { SeoExtras } from "@/components/SeoExtras";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { FeatureGrid } from "@/components/ui/Feature";
import { Heading } from "@/components/ui/Heading";
import { Section } from "@/components/ui/Section";
import home from "@/content/pages/home.json";
import page from "@/content/pages/qualcomm.json";
import { buildMetadata, type PageSeo } from "@/lib/seo";
import styles from "./qualcomm.module.css";

export const metadata = buildMetadata(page.seo as PageSeo);

/** Nosotros: historia, cita, valores y fotos. */
export default function QualcommPage() {
  const [first, second, third, fourth] = page.images;
  const photo = (src: string, className: string, preload = false) => (
    <div className={`${styles.photo} ${className}`}>
      <Img src={src} fill sizes="(max-width: 767px) 90vw, (max-width: 1408px) 45vw, 620px" preload={preload} />
    </div>
  );
  return (
    <>
      <SeoExtras seo={page.seo as PageSeo} crumbs={[{ label: "Inicio", href: "/" }, { label: page.title }]} />
      <Container className={styles.page}>
        <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Nosotros" }]} />
        <Heading as="h1" size="display" className={styles.title}>
          {page.title}
        </Heading>
        <div className={styles.story}>
          {photo(first, styles.tall, true)}
          <div className={styles.text}>
            {page.intro.map((t) => (
              <RichText key={t} text={t} />
            ))}
          </div>
        </div>
      </Container>

      <Section tone="inverse">
        <blockquote className={styles.quote}>{page.quote}</blockquote>
      </Section>

      <Section>
        <div className={`${styles.story} ${styles.flip}`}>
          <div className={styles.text}>
            {page.body.map((t) => (
              <RichText key={t} text={t} />
            ))}
          </div>
          {photo(second, styles.tall)}
        </div>
        <div className={styles.pair}>
          {photo(third, styles.wide)}
          {photo(fourth, styles.wide)}
        </div>
      </Section>

      <Section tone="alt" title="Lo que *nos* distingue">
        <FeatureGrid items={home.reasons.items} />
      </Section>
    </>
  );
}
