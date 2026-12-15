import { RichText } from "@/components/RichText";
import { SeoExtras } from "@/components/SeoExtras";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { Heading } from "@/components/ui/Heading";
import page from "@/content/pages/aviso-de-privacidad.json";
import { buildMetadata, type PageSeo } from "@/lib/seo";
import styles from "./aviso.module.css";

export const metadata = buildMetadata(page.seo as PageSeo);

/** Texto legal con ancho de lectura. Un bloque que es solo **negritas** es un subtítulo. */
export default function AvisoDePrivacidadPage() {
  const crumbs = [{ label: "Inicio", href: "/" }, { label: page.title }];
  return (
    <>
      <SeoExtras seo={page.seo as PageSeo} crumbs={crumbs} />
      <Container size="narrow" className={styles.page}>
        <Breadcrumbs items={crumbs} />
        <Heading as="h1" size="h1" className={styles.title}>
          {page.title}
        </Heading>
        {page.blocks.map((text, i) => {
          const subtitle = text.match(/^\*\*([^*]+)\*\*$/)?.[1];
          return subtitle ? (
            <Heading key={i} size="h4" className={styles.subtitle}>
              {subtitle}
            </Heading>
          ) : (
            <RichText key={i} text={text} className={styles.text} />
          );
        })}
      </Container>
    </>
  );
}
