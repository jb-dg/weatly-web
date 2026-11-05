import { buildRobots } from "@/seo/sitemap";

// Route de ressource, pré-rendue au build en dist/client/robots.txt.
export function loader() {
  return new Response(buildRobots(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
