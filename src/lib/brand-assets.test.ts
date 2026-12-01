import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const TANGERINE = "#FF5E1F";
// Browser-tab icons keep the original, lighter tangerine: it reads more clearly at 16 and 32 px.
const FAVICON_TANGERINE = "#FF852E";

test("header, favicon and touch icon use the burning-bars master in the Soundfuel tangerine", () => {
  const master = readFileSync("public/images/soundfuel-mark.svg", "utf8");
  const flame = master.match(/ d="[^"]*(M125 196[^"]+)"/)?.[1];
  assert.ok(flame, "Master mark has the flame bar");
  assert.doesNotMatch(master, /<image|<filter|<linearGradient/);
  assert.ok(master.includes(`fill="${TANGERINE}"`), "Master mark is tangerine");
  const markPath = master.match(/ d="([^"]+)"/)?.[1];
  assert.ok(markPath && readFileSync("src/components/layout/Brand.tsx", "utf8").includes(markPath), "The header logo draws the master mark inline");
  const favicon = readFileSync("public/icons/soundfuel-favicon.svg", "utf8");
  assert.ok(favicon.includes(FAVICON_TANGERINE) && favicon.includes(flame), "Favicon keeps the original flame in tangerine");
  // Crisp at 16 and 32 px: every bar edge lands on an even unit of the 32-unit grid.
  for (const [, x, y, width, height] of favicon.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"/g)) {
    for (const value of [x, y, width, height]) assert.equal(Number(value) % 2, 0, "Favicon bars sit on whole pixels at 16 px");
  }
  assert.ok(readFileSync("public/icons/soundfuel-apple-touch.svg", "utf8").includes(TANGERINE));
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  for (const asset of ["soundfuel-favicon.svg", "soundfuel-32.png", "soundfuel-16.png", "/favicon.ico", "soundfuel-apple-touch.png"]) assert.ok(layout.includes(asset), `Layout links ${asset}`);
});

test("browser and mobile icon rasters have the expected dimensions", () => {
  for (const [file, size] of [["public/icons/soundfuel-16.png", 16], ["public/icons/soundfuel-32.png", 32], ["public/icons/soundfuel-48.png", 48], ["public/icons/soundfuel-apple-touch.png", 180]] as const) {
    const png = readFileSync(file);
    assert.equal(png.subarray(1, 4).toString(), "PNG");
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
  const ico = readFileSync("public/favicon.ico");
  assert.equal(ico.readUInt16LE(2), 1, "favicon.ico is an icon file");
  assert.deepEqual([0, 1, 2].map((index) => ico.readUInt8(6 + index * 16)), [16, 32, 48]);
});
