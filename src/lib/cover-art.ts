// Brand artwork used by the homepage (and the /ui-preview sandbox), in one place.
//
// To replace artwork:
//   1. Put the new image in /public (for example /public/images/covers/my-cover.jpg).
//      JPG, PNG, WebP, AVIF and SVG all work. Use at least 800×800 px; images are cropped to fill.
//   2. Change the `src` of the matching entry below (paths start at /public, so drop the "public" part).
//   3. To change which covers float behind the hero, or their shape and order, edit `heroBackground`.
// Listings always show their own cover art; these images are only used for the hero, section art and as a
// fallback when a listing has no cover.

export const covers = {
  monsoon: { src: "/images/soundfuel-editorial-hero.webp", label: "Percussion under warm studio light" },
  city: { src: "/images/beat-cover.jpg", label: "Vinyl record cover" },
  studio: { src: "/images/soundfuel-creator-studio.webp", label: "Producer studio" },
  tabla: { src: "/images/soundfuel-tabla-studio.webp", label: "Tabla in a home studio" },
  vinyl: { src: "/images/covers/vinyl-plum.svg", label: "Abstract vinyl grooves" },
  waveform: { src: "/images/covers/waveform-teal.svg", label: "Abstract waveform" },
  sunset: { src: "/images/covers/sunset-stripes.svg", label: "Abstract striped sunset" },
  halftone: { src: "/images/covers/halftone-cyan.svg", label: "Abstract halftone dots" },
  earth: { src: "/images/covers/tabla-earth.svg", label: "Abstract drum head" },
  equalizer: { src: "/images/covers/equalizer-cobalt.svg", label: "Abstract equaliser blocks" },
  mandala: { src: "/images/covers/mandala-saffron.svg", label: "Abstract mandala" },
  contour: { src: "/images/covers/contour-forest.svg", label: "Abstract contour lines" },
} as const;

export type CoverId = keyof typeof covers;
export const coverIds = Object.keys(covers) as CoverId[];

/** A stable brand cover for listings without their own artwork (same listing → same image). */
export function fallbackCover(key: string) {
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return covers[coverIds[hash % coverIds.length]].src;
}

/**
 * Tiles drifting behind the landing headline. Each `row` ("top" or "bottom") is its own seamless loop, so any
 * number of tiles works; give each row at least four. `shape` sets the proportions (landscape 9:5, wide ~2:1,
 * square, portrait 3:4); tile height scales with the screen width.
 */
export const heroBackground: { cover: CoverId; shape: "landscape" | "portrait" | "square" | "wide"; row: "top" | "bottom" }[] = [
  { cover: "studio", shape: "landscape", row: "top" },
  { cover: "sunset", shape: "portrait", row: "bottom" },
  { cover: "halftone", shape: "portrait", row: "top" },
  { cover: "monsoon", shape: "wide", row: "bottom" },
  { cover: "equalizer", shape: "wide", row: "top" },
  { cover: "tabla", shape: "landscape", row: "bottom" },
  { cover: "vinyl", shape: "landscape", row: "top" },
  { cover: "mandala", shape: "portrait", row: "bottom" },
  { cover: "city", shape: "square", row: "top" },
  { cover: "contour", shape: "landscape", row: "bottom" },
  { cover: "waveform", shape: "portrait", row: "top" },
  { cover: "earth", shape: "square", row: "bottom" },
];
