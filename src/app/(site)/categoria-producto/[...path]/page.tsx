import { notFound } from "next/navigation";
import { SeoExtras } from "@/components/SeoExtras";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProductGrid } from "@/components/ui/ProductGrid";
import { Section } from "@/components/ui/Section";
import { getCatalog } from "@/lib/catalog";
import { buildMetadata } from "@/lib/seo";

/**
 * Archivos de categoría con página propia: las subcategorías de Sillería y Mobiliario nacional y /sin-categorizar/.
 * Las categorías principales redirigen a sus páginas (/silleria/, …) desde next.config.ts.
 * Se generan en el build; una ruta que no corresponde a ninguna responde 404 (notFound()).
 */
export const dynamicParams = true;
export const generateStaticParams = async () => {
  const { archiveCategories, archivePath } = await getCatalog();
  return archiveCategories().map((c) => ({ path: archivePath(c).split("/").filter(Boolean).slice(1) }));
};

const findCategory = async (path: string[]) => {
  const { archiveCategories, archivePath } = await getCatalog();
  const href = `/categoria-producto/${path.join("/")}/`;
  return archiveCategories().find((c) => archivePath(c) === href);
};

export async function generateMetadata({ params }: PageProps<"/categoria-producto/[...path]">) {
  const cat = await findCategory((await params).path);
  return cat?.seo ? buildMetadata(cat.seo) : {};
}

export default async function CategoryArchivePage({ params }: PageProps<"/categoria-producto/[...path]">) {
  const cat = await findCategory((await params).path);
  if (!cat) notFound();
  const { archivePath, categoryChain, productsInCategory } = await getCatalog();
  const parents = categoryChain(cat.slug).slice(0, -1);
  // El JSON-LD conserva las rutas /categoria-producto/… de siempre; los enlaces visibles van directo a la página.
  const crumbs = (href: (c: (typeof parents)[number]) => string) => [
    { label: "Inicio", href: "/" },
    ...parents.map((c) => ({ label: c.name, href: href(c) })),
    { label: cat.name },
  ];

  return (
    <>
      {cat.seo && <SeoExtras seo={cat.seo} crumbs={crumbs(archivePath)} pageType="CollectionPage" />}
      <PageHeader crumbs={crumbs((c) => c.href)} title={cat.name} intro={cat.description} />
      <Section spacing="tight">
        <ProductGrid products={productsInCategory(cat.slug)} />
      </Section>
    </>
  );
}
