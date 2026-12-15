import { getCatalog } from "@/lib/catalog";

/** Nombres y enlaces públicos de las categorías, para el buscador del 404. Estático: se revalida con cada guardado del panel. */
export const dynamic = "force-static";

export async function GET() {
  const { categories } = await getCatalog();
  return Response.json(categories.filter((c) => c.slug !== "sin-categorizar").map((c) => ({ label: c.name, href: c.href })));
}
