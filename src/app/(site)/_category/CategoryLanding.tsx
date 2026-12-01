import mobiliarioItaliano from "@/content/pages/mobiliario-italiano.json";
import mobiliarioNacional from "@/content/pages/mobiliario-nacional.json";
import recepciones from "@/content/pages/recepciones.json";
import sofas from "@/content/pages/sofas.json";
import softSeating from "@/content/pages/soft-seating.json";
import silleria from "@/content/pages/silleria.json";
import { buildMetadata, type PageSeo } from "@/lib/seo";
import { getCatalog } from "@/lib/catalog";
import { Section } from "@/components/Section";
import { RichText } from "@/components/RichText";
import { ProductGrid } from "@/components/ProductGrid";
import { CategoryTileGrid } from "@/components/CategoryTileGrid";
import { Img } from "@/components/Img";
import styles from "./category.module.css";
import { SeoExtras } from "@/components/SeoExtras";

type Block =
  | { type: "banner"; image: string }
  | { type: "heading"; title: string; spaceAfter?: boolean }
  | { type: "text"; text: string }
  /** Productos publicados de la categoría, en el orden de la tienda; onlyDirect: sin los de sus subcategorías. */
  | { type: "products"; category: string; onlyDirect?: boolean }
  | { type: "subcategories"; items: { category: string; label: string; image: string | null }[] };

type CategoryPage = { seo: PageSeo; title: string; intro: string; blocks: Block[] };

/** Páginas Elementor de las 6 categorías principales (el contenido de cada una vive en src/content/pages/). */
const PAGES = {
  "mobiliario-italiano": mobiliarioItaliano as CategoryPage,
  "mobiliario-nacional": mobiliarioNacional as CategoryPage,
  recepciones: recepciones as CategoryPage,
  sofas: sofas as CategoryPage,
  "soft-seating": softSeating as CategoryPage,
  silleria: silleria as CategoryPage,
} satisfies Record<string, CategoryPage>;

export type CategorySlug = keyof typeof PAGES;

export const categoryMetadata = (slug: CategorySlug) => buildMetadata(PAGES[slug].seo);

/**
 * Página de una categoría principal. Cada una tiene su carpeta estática (/silleria/, /sofas/…) en lugar de una ruta
 * dinámica [category]: con un segmento dinámico en la raíz, Next incluye en el HTML la lista de todas las carpetas
 * hermanas, y eso publicaría la ruta del panel.
 */
export async function CategoryLanding({ slug }: { slug: CategorySlug }) {
  const page = PAGES[slug];
  const { getCategory, productsInCategory } = await getCatalog();
  const blockProducts = (category: string, onlyDirect = false) =>
    productsInCategory(category).filter((p) => !onlyDirect || !p.categories.some((c) => getCategory(c)?.parent === category));
  return (
    <>
      <SeoExtras seo={page.seo} crumbs={[{ label: "Inicio", href: "/" }, { label: page.title }]} />
      <Section title={page.title} titleAs="h1">
        <RichText text={page.intro} />
        {page.blocks.map((block, i) => {
          const isLast = i === page.blocks.length - 1;
          switch (block.type) {
            case "banner":
              return (
                <div key={i} className={styles.banner}>
                  <Img src={block.image} fill sizes="(max-width: 1024px) 95vw, 1140px" />
                </div>
              );
            case "heading":
              return (
                <h2 key={i} className={`${styles.heading} ${block.spaceAfter ? styles.headingSpace : ""}`}>
                  {block.title}
                </h2>
              );
            case "text":
              return <RichText key={i} text={block.text} />;
            case "products":
              return <ProductGrid key={i} products={blockProducts(block.category, block.onlyDirect)} spaceAfter={!isLast} />;
            case "subcategories":
              return (
                <CategoryTileGrid
                  key={i}
                  items={block.items.map((it) => ({
                    label: it.label,
                    href: getCategory(it.category)?.href ?? "#",
                    image: it.image ?? "",
                  }))}
                />
              );
          }
        })}
      </Section>
    </>
  );
}
