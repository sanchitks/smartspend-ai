// Draws the source images for the Android/iOS app icons and splash screens from the SmartSpend "S" mark
// (the same shape as public/favicon.svg). `npm run mobile:icons` then turns them into every size each platform needs.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sharp = require(require.resolve("sharp", { paths: [require.resolve("@capacitor/assets")] }));

const BRAND = "#0e6b58";
const S_MARK =
  '<path d="M9 20.5c1.6 1.6 3.9 2.5 6.6 2.5 3.6 0 6.4-1.8 6.4-4.6 0-2.6-2-3.6-5.6-4.3-2.6-.5-3.6-1-3.6-2.1 0-1.1 1.2-1.9 3-1.9 1.7 0 3 .6 4 1.6" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>';

/** The mark sits in a 32-unit box; a larger viewBox around it leaves more empty space. */
function svg(viewBox, background) {
  const bg = background ? `<rect x="-100" y="-100" width="300" height="300" fill="${background}"/>` : "";
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${bg}${S_MARK}</svg>`);
}

async function png(file, size, viewBox, background) {
  await sharp(svg(viewBox, background), { density: 1200 }).resize(size, size).png().toFile(`assets/${file}`);
}

mkdirSync("assets", { recursive: true });
// iOS and legacy Android: full-bleed square (iOS rounds the corners itself and refuses transparency).
await png("icon-only.png", 1024, "0 0 32 32", BRAND);
// Android adaptive icon: only the middle two-thirds is always visible, so the mark is drawn smaller.
await png("icon-foreground.png", 1024, "-4 -4 40 40", null);
await png("icon-background.png", 1024, "0 0 32 32", BRAND);
// Splash screens: the mark small in the middle of a large brand-coloured square.
await png("splash.png", 2732, "-56 -56 144 144", BRAND);
await png("splash-dark.png", 2732, "-56 -56 144 144", BRAND);
console.log("Wrote app icon and splash sources to assets/");
