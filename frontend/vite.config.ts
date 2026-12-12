import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, loadEnv, type ConfigEnv, type Plugin } from "vite";

/** Only for the real browser build, not the build-time prerender (scripts/prerender.mjs). */
const clientBuild = (_: unknown, env: ConfigEnv) => env.command === "build" && !env.isSsrBuild;

/** Production-only Content-Security-Policy (the dev server needs inline scripts for hot reload). */
function securityPolicy(apiUrl: string): Plugin {
  const api = new URL(apiUrl).origin;
  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'", // charts and progress bars set inline sizes
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self' ${api}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
  return {
    name: "smartspend-security-policy",
    apply: clientBuild,
    transformIndexHtml: (html) =>
      html.replace(
        "<head>",
        `<head>\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />\n    <meta name="referrer" content="no-referrer" />`,
      ),
  };
}

const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/**
 * Search and sharing tags for the public website. Only when VITE_SITE_URL is set (the GitHub Pages build),
 * because link previews and search engines need absolute addresses. Also writes robots.txt and sitemap.xml.
 */
function seo(siteUrl: string, googleVerification: string): Plugin {
  const site = siteUrl.replace(/\/?$/, "/");
  const title = "SmartSpend AI: Free Expense Tracker and Budget Planner";
  const description =
    "Track expenses by typing a sentence, set monthly budgets with alerts, and ask questions about your own spending. Free on the web and Android.";
  const image = `${site}og-image.png`;
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: "SmartSpend AI", url: site },
      {
        "@type": "SoftwareApplication",
        name: "SmartSpend AI",
        url: site,
        description,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web, Android",
        image,
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      },
    ],
  }).replace(/</g, "\\u003c");
  const tags = [
    `<link rel="canonical" href="${site}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="SmartSpend AI" />`,
    `<meta property="og:locale" content="en_IN" />`,
    `<meta property="og:url" content="${site}" />`,
    `<meta property="og:title" content="${escapeAttr(title)}" />`,
    `<meta property="og:description" content="${escapeAttr(description)}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="SmartSpend AI: understand your money, control your spending" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    googleVerification ? `<meta name="google-site-verification" content="${escapeAttr(googleVerification)}" />` : "",
    `<script type="application/ld+json">${jsonLd}</script>`,
  ].filter(Boolean);
  return {
    name: "smartspend-seo",
    apply: clientBuild,
    transformIndexHtml: (html) =>
      html
        .replace(/<title>.*<\/title>/, `<title>${title}</title>`)
        .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escapeAttr(description)}" />`)
        .replace("</head>", `    ${tags.join("\n    ")}\n  </head>`),
    closeBundle() {
      const out = resolve(process.cwd(), "dist");
      writeFileSync(resolve(out, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`);
      writeFileSync(
        resolve(out, "sitemap.xml"),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          `  <url><loc>${site}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n</urlset>\n`,
      );
    },
  };
}

/**
 * GitHub Pages serves 404.html for unknown paths, so a copy of index.html makes deep links work.
 * The copy is marked noindex and loses the canonical link: only the landing page should appear in search results.
 */
function spaFallback(): Plugin {
  return {
    name: "smartspend-spa-fallback",
    apply: clientBuild,
    closeBundle() {
      const out = resolve(process.cwd(), "dist");
      copyFileSync(resolve(out, "index.html"), resolve(out, "404.html"));
      const page = readFileSync(resolve(out, "404.html"), "utf8")
        .replace(/\s*<link rel="canonical"[^>]*>/, "")
        .replace(/\s*<script type="application\/ld\+json">.*?<\/script>/s, "")
        .replace("</head>", `  <meta name="robots" content="noindex" />\n  </head>`);
      writeFileSync(resolve(out, "404.html"), page);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const siteUrl = mode === "mobile" ? "" : env.VITE_SITE_URL || "";
  return {
    base: env.VITE_BASE || "/",
    plugins: [
      react(),
      tailwindcss(),
      securityPolicy(env.VITE_API_URL || "http://localhost:8000"),
      siteUrl ? seo(siteUrl, env.VITE_GOOGLE_SITE_VERIFICATION || "") : null,
      spaFallback(),
    ],
    server: { port: 5173, strictPort: true },
    preview: { port: 4173 },
  };
});
