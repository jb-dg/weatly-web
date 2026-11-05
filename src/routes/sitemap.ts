import { buildSitemap } from "@/seo/sitemap";

// Route de ressource, pré-rendue au build en dist/client/sitemap.xml.
export function loader() {
  return new Response(buildSitemap(), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
