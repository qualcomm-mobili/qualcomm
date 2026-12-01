import { getSession } from "@/lib/admin/auth";
import { STORAGE_PATH, publicPhotoUrl, type Bucket } from "@/lib/admin/photo-rules";

/**
 * Borra del bucket fotos subidas en un formulario que no se guardaron (al quitarlas, reemplazarlas o salir sin
 * guardar; también por sendBeacon al cerrar la pestaña). Solo admins, solo rutas de la carpeta del producto o
 * categoría y solo archivos que la base NO use: nunca borra una foto guardada.
 */
export async function POST(request: Request) {
  const { supabase, isAdmin } = await getSession();
  if (!isAdmin) return Response.json({ error: "Sin permiso." }, { status: 403 });

  let body: { ownerId?: unknown; productId?: unknown; bucket?: unknown; paths?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Petición no válida." }, { status: 400 });
  }
  const bucket: Bucket = body.bucket === "categorias" ? "categorias" : "productos";
  const ownerId = Number(body.ownerId ?? body.productId);
  const pattern = Number.isInteger(ownerId) && ownerId > 0 ? STORAGE_PATH(ownerId) : null;
  const paths = Array.isArray(body.paths) ? body.paths.filter((p): p is string => typeof p === "string" && !!pattern?.test(p)) : [];
  if (!paths.length) return Response.json({ removed: [] });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  let used: Set<string>;
  if (bucket === "productos") {
    const { data, error } = await supabase.from("product_images").select("storage_path").in("storage_path", paths);
    if (error) return Response.json({ error: "No se pudo comprobar." }, { status: 500 });
    used = new Set(data.map((u) => u.storage_path ?? ""));
  } else {
    const srcs = paths.map((p) => publicPhotoUrl(url, p, "categorias"));
    const { data, error } = await supabase.from("categories").select("tile_image").in("tile_image", srcs);
    if (error) return Response.json({ error: "No se pudo comprobar." }, { status: 500 });
    used = new Set(data.map((c) => (c.tile_image ?? "").slice(`${url}/storage/v1/object/public/categorias/`.length)));
  }
  const orphans = paths.filter((p) => !used.has(p));
  if (orphans.length) await supabase.storage.from(bucket).remove(orphans);
  return Response.json({ removed: orphans });
}
