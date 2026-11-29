// Turns the originals in public/images/background-animation into small responsive files for the hero backdrop.
//   npm run images:hero
// Writes AVIF + WebP at 1x/2x tile widths to public/images/hero and the tile list to src/lib/hero-images.json
// (tiles are dimmed and desaturated, so 3x would add bytes but no visible detail).
// File names carry a hash of the original, so next.config.mjs can let browsers and CDNs cache them for a year.
// Tiles are shown dimmed (55% opacity, desaturated) behind the headline, so modest quality settings are invisible.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const sharp = require("sharp");

const root = path.resolve(__dirname, "..");
const sourceDir = path.join(root, "public/images/background-animation");
const outDir = path.join(root, "public/images/hero");
const manifest = path.join(root, "src/lib/hero-images.json");
const INPUT = /\.(jpe?g|jfif|png|webp|avif|tiff?)$/i;
// Tile proportions used by the hero CSS (data-shape) and the base tile width (CSS px) at 1x on a typical laptop.
const SHAPES = { square: 1, landscape: 9 / 5, wide: 49 / 25, portrait: 3 / 4 };
const BASE_WIDTH = 240;
// Images are shuffled once into a fixed random order, then dealt alternately to the top and bottom rows.
// The same seed always gives the same order; change it for a new arrangement.
const SEED = 2026;

// Seeded PRNG (mulberry32) and Fisher-Yates shuffle, so re-running the script never reshuffles by itself.
function shuffled(items, seed) {
  let state = seed >>> 0;
  const random = () => { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

const slug = (file) => path.parse(file).name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const shapeFor = (ratio) => (ratio >= 1.9 ? "wide" : ratio >= 1.3 ? "landscape" : ratio <= 0.85 ? "portrait" : "square");

async function main() {
  const files = shuffled(fs.readdirSync(sourceDir).filter((file) => INPUT.test(file)).sort((a, b) => a.localeCompare(b)), SEED);
  if (!files.length) throw new Error(`No images found in ${path.relative(root, sourceDir)}`);
  fs.mkdirSync(outDir, { recursive: true });
  for (const file of fs.readdirSync(outDir)) if (/\.(avif|webp)$/.test(file)) fs.rmSync(path.join(outDir, file));

  const tiles = [];
  let bytes = 0;
  for (const [index, file] of files.entries()) {
    const original = fs.readFileSync(path.join(sourceDir, file));
    const input = sharp(original).rotate();
    const { width, height } = await input.metadata();
    const shape = shapeFor(width / height);
    const ideal = [1, 2].map((scale) => Math.round(BASE_WIDTH * SHAPES[shape] * scale));
    const widths = [...new Set(ideal.map((w) => Math.min(w, width)))];
    const name = `${slug(file)}-${crypto.createHash("sha256").update(original).digest("hex").slice(0, 8)}`;
    for (const w of widths) {
      const resized = input.clone().resize({ width: w, height: Math.round(w / SHAPES[shape]), fit: "cover", position: "attention" });
      const avif = await resized.clone().avif({ quality: 50, effort: 6 }).toFile(path.join(outDir, `${name}-${w}.avif`));
      const webp = await resized.clone().webp({ quality: 68, effort: 6 }).toFile(path.join(outDir, `${name}-${w}.webp`));
      bytes += avif.size + webp.size;
    }
    const row = index % 2 ? "bottom" : "top";
    tiles.push({ name, shape, row, widths });
    console.log(`${file} (${width}x${height}) -> ${name} [${shape}, ${row}] ${widths.join("/")} px`);
  }
  fs.writeFileSync(manifest, `${JSON.stringify(tiles, null, 2)}\n`);
  console.log(`${tiles.length} tiles, ${(bytes / 1024).toFixed(0)} KB of AVIF + WebP written to ${path.relative(root, outDir)}`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
