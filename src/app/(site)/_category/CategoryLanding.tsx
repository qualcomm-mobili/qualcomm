import mobiliarioItaliano from "@/content/pages/mobiliario-italiano.json";
import mobiliarioNacional from "@/content/pages/mobiliario-nacional.json";
import recepciones from "@/content/pages/recepciones.json";
import sofas from "@/content/pages/sofas.json";
import softSeating from "@/content/pages/soft-seating.json";
import silleria from "@/content/pages/silleria.json";
import { buildMetadata, type PageSeo } from "@/lib/seo";
import { getCatalog } from "@/lib/catalog";
import { SeoExtras } from "@/components/SeoExtras";
import { RichText } from "@/components/RichText";
import { CategoryGrid } from "@/components/ui/CategoryCard";
import { LinkButton } from "@/components/ui/LinkButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProductGrid } from "@/components/ui/ProductGrid";
import { Section } from "@/components/ui/Section";

type Block =
  | { type: "banner"; image: string }
  | { type: "heading"; title: string; spaceAfter?: boolean }
  | { type: "text"; text: string }
  /** Productos publicados de la categoría, en el orden de la tienda; onlyDirect: sin los de sus subcategorías. */
  | { type: "products"; category: string; onlyDirect?: boolean }
  /** Mosaico de subcategorías de `parent`, desde la base (orden, nombre, enlace e imagen de cada una). */
  | { type: "subcategories"; parent: string };

type CategoryPage = { seo: PageSeo; title: string; intro: string; blocks: Block[] };

/** Páginas de las 6 categorías principales (el contenido de cada una vive en src/content/pages/). */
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

type Group = { title?: string; text?: string; content: Exclude<Block, { type: "banner" | "heading" | "text" }>[] };

/** Agrupa los bloques del JSON en secciones: cada título abre una, con su texto y sus productos. */
function groupBlocks(blocks: Block[]): Group[] {
  const groups: Group[] = [];
  for (const block of blocks) {
    if (block.type === "banner") continue;
    if (block.type === "heading") groups.push({ title: block.title, content: [] });
    else {
      if (!groups.length) groups.push({ content: [] });
      const group = groups.at(-1)!;
      if (block.type === "text") group.text = group.text ? `${group.text}\n${block.text}` : block.text;
      else group.content.push(block);
    }
  }
  return groups;
}

/**
 * Página de una categoría principal. Cada una tiene su carpeta estática (/silleria/, /sofas/…) en lugar de una ruta
 * dinámica [category]: con un segmento dinámico en la raíz, Next incluye en el HTML la lista de todas las carpetas
 * hermanas, y eso publicaría la ruta del panel.
 */
export async function CategoryLanding({ slug }: { slug: CategorySlug }) {
  const page = PAGES[slug];
  const { getCategory, productsInCategory, subcategoryTiles } = await getCatalog();
  const blockProducts = (category: string, onlyDirect = false) =>
    productsInCategory(category).filter((p) => !onlyDirect || !p.categories.some((c) => getCategory(c)?.parent === category));
  const banner = page.blocks.find((b) => b.type === "banner");
  const hasTiles = page.blocks.some((b) => b.type === "subcategories");
  return (
    <>
      <SeoExtras seo={page.seo} crumbs={[{ label: "Inicio", href: "/" }, { label: page.title }]} />
      <PageHeader
        crumbs={[{ label: "Inicio", href: "/" }, { label: "Catálogo", href: "/catalogo/" }, { label: page.title }]}
        title={page.title}
        intro={page.intro}
        image={banner?.image}
      />
      {groupBlocks(page.blocks).map((group, i) => (
        <Section
          key={i}
          tone={i % 2 ? "alt" : "light"}
          spacing={i ? "default" : "tight"}
          title={group.title}
          intro={group.text && <RichText text={group.text} />}
          action={
            hasTiles && (
              <LinkButton href={`/tienda/?categoria=${slug}`} variant="text">
                Ver todos los productos
              </LinkButton>
            )
          }
        >
          {group.content.map((block, j) =>
            block.type === "products" ? (
              <ProductGrid key={j} products={blockProducts(block.category, block.onlyDirect)} />
            ) : (
              <CategoryGrid key={j} items={subcategoryTiles(block.parent)} />
            ),
          )}
        </Section>
      ))}
    </>
  );
}
