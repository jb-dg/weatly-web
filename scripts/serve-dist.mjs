#!/usr/bin/env node
// Sert dist/client comme le fait public/.htaccess sur Apache (O2switch), pour
// npm run preview et les tests Playwright :
//   /chemin/ -> 301 /chemin ; /x/index.html -> 301 /x
//   page pré-rendue (<chemin>/index.html) ; fichier réel ; /assets/* absent -> 404 ;
//   tout le reste -> __spa-fallback.html (200).
// Pour tester avec le vrai Apache : README, section « Déploiement ».
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist/client");
const PORT = Number(process.env.PORT ?? 4173);
const HOST = process.env.HOST ?? "127.0.0.1";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

const isFile = (file) => {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
};

const send = (res, status, file) => {
  const type = TYPES[path.extname(file)] ?? "application/octet-stream";
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": file.includes(`${path.sep}assets${path.sep}`)
      ? "public, max-age=31536000, immutable"
      : "no-cache",
  });
  fs.createReadStream(file).pipe(res);
};

const redirect = (res, location) => {
  res.writeHead(301, { Location: location });
  res.end();
};

export const createServer = () =>
  http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    const search = url.search;

    if (pathname === "/index.html") return redirect(res, `/${search}`);
    if (pathname.endsWith("/index.html")) return redirect(res, `${pathname.slice(0, -"/index.html".length)}${search}`);
    if (pathname.length > 1 && pathname.endsWith("/")) return redirect(res, `${pathname.replace(/\/+$/, "")}${search}`);

    const target = path.join(ROOT, pathname);
    if (!target.startsWith(ROOT)) {
      res.writeHead(403).end();
      return;
    }

    const prerendered = path.join(target, "index.html");
    if (isFile(prerendered)) return send(res, 200, prerendered);
    if (isFile(target)) return send(res, 200, target);
    if (pathname.startsWith("/assets/")) {
      res.writeHead(404).end();
      return;
    }
    return send(res, 200, path.join(ROOT, "__spa-fallback.html"));
  });

const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  if (!fs.existsSync(path.join(ROOT, "__spa-fallback.html"))) {
    console.error("dist/client introuvable : lancer npm run build d'abord.");
    process.exit(1);
  }
  createServer().listen(PORT, HOST, () => {
    console.log(`weatly-web (dist/client) : http://${HOST}:${PORT}`);
  });
}
