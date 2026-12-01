import { CategoryLanding, categoryMetadata } from "../_category/CategoryLanding";

export const metadata = categoryMetadata("recepciones");

export default function RecepcionesPage() {
  return <CategoryLanding slug="recepciones" />;
}
