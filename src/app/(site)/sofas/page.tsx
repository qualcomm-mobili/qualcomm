import { CategoryLanding, categoryMetadata } from "../_category/CategoryLanding";

export const metadata = categoryMetadata("sofas");

export default function SofasPage() {
  return <CategoryLanding slug="sofas" />;
}
