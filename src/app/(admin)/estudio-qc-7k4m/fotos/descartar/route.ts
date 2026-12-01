import { getSession } from "@/lib/admin/auth";
import { BUCKET, STORAGE_PATH } from "@/lib/admin/photo-rules";

/**
 * Borra del bucket fotos subidas en el formulario que no se guardaron (al quitarlas, reemplazarlas o salir sin
 * guardar; también por sendBeacon al cerrar la pestaña). Solo admins, solo rutas de la carpeta del producto y solo
 * archivos que NO estén en product_images: nunca borra una foto guardada.
 */
export async function POST(request: Request) {
  const { supabase, isAdmin } = await getSession();
  if (!isAdmin) return Response.json({ error: "Sin permiso." }, { status: 403 });

  let body: { productId?: unknown; paths?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Petición no válida." }, { status: 400 });
  }
  const productId = Number(body.productId);
  const pattern = Number.isInteger(productId) && productId > 0 ? STORAGE_PATH(productId) : null;
  const paths = Array.isArray(body.paths) ? body.paths.filter((p): p is string => typeof p === "string" && !!pattern?.test(p)) : [];
  if (!paths.length) return Response.json({ removed: [] });

  const { data: used, error } = await supabase.from("product_images").select("storage_path").in("storage_path", paths);
  if (error) return Response.json({ error: "No se pudo comprobar." }, { status: 500 });
  const keep = new Set(used.map((u) => u.storage_path));
  const orphans = paths.filter((p) => !keep.has(p));
  if (orphans.length) await supabase.storage.from(BUCKET).remove(orphans);
  return Response.json({ removed: orphans });
}
