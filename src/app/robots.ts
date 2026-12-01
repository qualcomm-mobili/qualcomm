import type { MetadataRoute } from "next";
import site from "@/content/site.json";

/** robots.txt: todo indexable salvo las rutas internas de Next y el panel (/admin/); apunta al sitemap nuevo. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/_next/", "/api/", "/admin/"] },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
