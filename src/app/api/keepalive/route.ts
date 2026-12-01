import { createPublicClient } from "@/lib/supabase/public";

/**
 * Mantiene activo el proyecto de Supabase (el plan Free lo pausa tras unos días sin uso). La llama el Vercel Cron
 * diario de vercel.json con `Authorization: Bearer <CRON_SECRET>`; sin ese secreto responde 401.
 * Consulta ligera con la llave pública (cuenta categorías). No devuelve nada más.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false }, { status: 401 });
  }
  const { error } = await createPublicClient().from("categories").select("id", { count: "exact", head: true });
  return Response.json({ ok: !error }, { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
