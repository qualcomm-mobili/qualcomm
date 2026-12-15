import site from "@/content/site.json";
import { CategorySearch } from "./CategorySearch";
import { LinkButton } from "./LinkButton";
import { PageHeader } from "./PageHeader";
import { Section } from "./Section";

/** Contenido de la página 404: buscador de categorías y enlaces útiles. */
export function NotFoundContent() {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Inicio", href: "/" }, { label: "Página no encontrada" }]}
        title="Página *no* encontrada"
        intro="Es posible que el enlace haya cambiado o que el producto ya no esté disponible."
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)" }}>
          <LinkButton href="/catalogo/">Ver catálogo</LinkButton>
          <LinkButton href="/?contacto" variant="secondary">
            Contacto
          </LinkButton>
        </div>
      </PageHeader>
      <Section tone="alt" title="Busca *una* categoría">
        <CategorySearch initial={site.navigation.catalog.categories.map(({ label, href }) => ({ label, href }))} />
      </Section>
    </>
  );
}
