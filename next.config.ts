import type { NextConfig } from "next";

// Categorías principales: WordPress redirige su archivo WooCommerce a la página propia.
const mainCategories = ["silleria", "sofas", "soft-seating", "recepciones", "mobiliario-nacional", "mobiliario-italiano"];

const nextConfig: NextConfig = {
  // Mismas rutas que el WordPress original: /qualcomm/, /producto/{slug}/, etc.
  trailingSlash: true,
  // Sin cacheComponents: el sitio es 100% estático y así `dynamicParams = false` devuelve 404 reales
  // en rutas dinámicas no generadas (con cacheComponents se servía la carcasa con estado 200).
  // 404 propio para rutas que no existen (src/app/global-not-found.tsx), sin cargarlo en el panel.
  experimental: { globalNotFound: true },
  images: {
    qualities: [75],
    // Fotos subidas desde el panel (buckets públicos de Supabase: productos y mosaicos de categorías).
    remotePatterns: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? ["productos", "categorias"].map((b) => new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${b}/**`))
      : [],
  },
  // Medios con nombre estable (las rutas de WordPress no cambian de contenido): caché inmutable de 1 año.
  async headers() {
    const immutable = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
    return [
      { source: "/wp-content/uploads/:path*", headers: immutable },
      { source: "/descargas/:path*", headers: immutable },
    ];
  },
  // 301 como WordPress (Next usaría 308 con `permanent: true`).
  async redirects() {
    return [
      { source: "/home/", destination: "/", statusCode: 301 },
      ...mainCategories.map((slug) => ({
        source: `/categoria-producto/${slug}/`,
        destination: `/${slug}/`,
        statusCode: 301 as const,
      })),
      // Subcategorías italianas sin archivo propio en el original: también van a la página principal.
      { source: "/categoria-producto/mobiliario-italiano/:sub(larus|lithos)/", destination: "/mobiliario-italiano/", statusCode: 301 },
      // Sitemaps de WordPress / Rank Math → sitemap de Next.
      ...["/wp-sitemap.xml", "/sitemap_index.xml", "/page-sitemap.xml", "/product-sitemap1.xml", "/product-sitemap2.xml"].map((source) => ({
        source,
        destination: "/sitemap.xml",
        statusCode: 301 as const,
      })),
    ];
  },
};

export default nextConfig;
