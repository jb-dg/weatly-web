import type { Config } from "@react-router/dev/config";

import { prerenderPaths } from "./src/seo/publicPages";

// Option B (docs/evaluation-nextjs.md) : aucun serveur d'exécution. Les pages
// publiques (FR et /en) sont rendues en HTML au build ; le reste (app
// connectée) est une SPA servie par __spa-fallback.html (voir public/.htaccess).
export default {
  appDirectory: "src",
  buildDirectory: "dist",
  ssr: false,
  prerender: [...prerenderPaths(), "/sitemap.xml", "/robots.txt"],
} satisfies Config;
