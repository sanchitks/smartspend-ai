// Runs after `vite build`: puts the landing page's HTML inside <div id="root"> in dist/index.html.
// 404.html (the deep-link fallback for GitHub Pages) is left empty so other pages never flash the landing page.
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { build } from "vite";

const outDir = resolve("node_modules/.prerender");
await build({
  logLevel: "warn",
  build: { ssr: "src/prerender.tsx", outDir, emptyOutDir: true, copyPublicDir: false },
});
const { renderLanding } = await import(pathToFileURL(resolve(outDir, "prerender.js")).href);
const html = renderLanding();
rmSync(outDir, { recursive: true, force: true });

const file = resolve("dist/index.html");
const page = readFileSync(file, "utf8");
if (!page.includes('<div id="root"></div>')) throw new Error("dist/index.html has no empty #root to fill");
writeFileSync(file, page.replace('<div id="root"></div>', `<div id="root">${html}</div>`));
console.log(`Prerendered the landing page into dist/index.html (${html.length} characters).`);
