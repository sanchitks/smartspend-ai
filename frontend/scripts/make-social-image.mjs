// Draws public/og-image.png (the picture shown when the website link is shared, 1200×630)
// and public/apple-touch-icon.png (home-screen icon on iPhone). Run: node scripts/make-social-image.mjs
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require(require.resolve("sharp", { paths: [require.resolve("@capacitor/assets")] }));

const BRAND = "#0e6b58";
const FONT = "Segoe UI, IBM Plex Sans, Helvetica, Arial, sans-serif";
const S_PATH =
  "M9 20.5c1.6 1.6 3.9 2.5 6.6 2.5 3.6 0 6.4-1.8 6.4-4.6 0-2.6-2-3.6-5.6-4.3-2.6-.5-3.6-1-3.6-2.1 0-1.1 1.2-1.9 3-1.9 1.7 0 3 .6 4 1.6";

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${BRAND}"/>
  <circle cx="1130" cy="-40" r="260" fill="#ffffff" fill-opacity="0.05"/>
  <circle cx="1040" cy="700" r="220" fill="#ffffff" fill-opacity="0.05"/>
  <g transform="translate(72 64)">
    <rect width="64" height="64" rx="16" fill="#ffffff"/>
    <g transform="scale(2)"><path d="${S_PATH}" fill="none" stroke="${BRAND}" stroke-width="2.6" stroke-linecap="round"/></g>
    <text x="84" y="44" font-family="${FONT}" font-size="34" font-weight="600" fill="#ffffff">SmartSpend <tspan fill="#a8dcc9">AI</tspan></text>
  </g>
  <text font-family="${FONT}" font-weight="700" font-size="54" fill="#ffffff" letter-spacing="-1">
    <tspan x="72" y="258">Understand your money.</tspan>
    <tspan x="72" y="330">Control your spending.</tspan>
  </text>
  <text x="72" y="400" font-family="${FONT}" font-size="28" fill="#cfe6de">Free expense tracker and budget planner</text>
  <g font-family="${FONT}" font-size="22" font-weight="600" fill="${BRAND}">
    <rect x="72" y="470" width="150" height="48" rx="24" fill="#ffffff"/>
    <text x="147" y="502" text-anchor="middle">Budgets</text>
    <rect x="236" y="470" width="150" height="48" rx="24" fill="#ffffff"/>
    <text x="311" y="502" text-anchor="middle">Alerts</text>
    <rect x="400" y="470" width="190" height="48" rx="24" fill="#ffffff"/>
    <text x="495" y="502" text-anchor="middle">AI assistant</text>
  </g>
  <text x="72" y="572" font-family="${FONT}" font-size="22" fill="#a8dcc9">Web and Android</text>
  <g transform="translate(780 150)" font-family="${FONT}">
    <rect x="30" y="0" width="320" height="64" rx="22" fill="#0a5747"/>
    <text x="190" y="40" text-anchor="middle" font-size="20" fill="#ffffff">Spent on transport this month?</text>
    <rect x="0" y="92" width="350" height="230" rx="24" fill="#ffffff"/>
    <text x="32" y="140" font-size="20" fill="#5b6b66">Spent on Transportation</text>
    <text x="32" y="200" font-size="54" font-weight="700" fill="#14211d">₹2,340</text>
    <rect x="32" y="226" width="286" height="12" rx="6" fill="#e2f0eb"/>
    <rect x="32" y="226" width="212" height="12" rx="6" fill="${BRAND}"/>
    <text x="32" y="284" font-size="18" fill="#5b6b66">74% of budget · 14 transactions</text>
  </g>
</svg>`;

const touch = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${BRAND}"/>
  <g transform="translate(4 4) scale(0.75)"><path d="${S_PATH}" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></g></svg>`;

await sharp(Buffer.from(og)).png({ compressionLevel: 9 }).toFile("public/og-image.png");
await sharp(Buffer.from(touch), { density: 600 }).resize(180, 180).png().toFile("public/apple-touch-icon.png");
console.log("Wrote public/og-image.png and public/apple-touch-icon.png");
