import { getCatalog } from "@/lib/catalog";

/** Nombre de cada producto disponible por slug, para prellenar los formularios. Estático: se revalida con cada guardado del panel. */
export const dynamic = "force-static";

export async function GET() {
  const { listedProducts } = await getCatalog();
  return Response.json(Object.fromEntries(listedProducts.map((p) => [p.slug, p.name])));
}
