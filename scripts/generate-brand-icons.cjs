// Render the SVG icon masters into the browser and mobile rasters. No raster tracing.
//   node scripts/generate-brand-icons.cjs
// public/icons/soundfuel-favicon.svg  -> soundfuel-16/32/48.png and public/favicon.ico (PNG-encoded entries)
// public/icons/soundfuel-apple-touch.svg -> soundfuel-apple-touch.png (180 px, opaque)
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const root = path.resolve(__dirname, "..");
const icons = path.join(root, "public/icons");
const render = (svg, size) => sharp(fs.readFileSync(path.join(icons, svg)), { density: 72 * Math.ceil(size / 32) * 4 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

/** An .ico container holding PNG images, which every current browser reads. */
function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, index) => {
    const entry = 6 + index * 16;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
}

async function main() {
  const favicons = [];
  for (const size of [16, 32, 48]) {
    const png = await render("soundfuel-favicon.svg", size);
    fs.writeFileSync(path.join(icons, `soundfuel-${size}.png`), png);
    favicons.push({ size, png });
  }
  fs.writeFileSync(path.join(root, "public/favicon.ico"), ico(favicons));
  fs.writeFileSync(path.join(icons, "soundfuel-apple-touch.png"), await render("soundfuel-apple-touch.svg", 180));
  console.log("Generated 16/32/48 px favicons, favicon.ico and the 180 px Apple touch icon.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
