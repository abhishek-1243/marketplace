// Brand artwork used by the homepage (and the /ui-preview sandbox), in one place.
//
// To replace artwork:
//   1. Put the new image in /public (for example /public/images/covers/my-cover.jpg).
//      JPG, PNG, WebP, AVIF and SVG all work. Use at least 800×800 px; images are cropped to fill.
//   2. Change the `src` of the matching entry below (paths start at /public, so drop the "public" part).
//   3. The images floating behind the hero come from /public/images/background-animation. After adding or removing
//      files there, run `npm run images:hero`: it writes small AVIF/WebP copies to /public/images/hero and the
//      tile list (shape, row, sizes) to src/lib/hero-images.json, which `heroBackground` reads.
// Listings always show their own cover art; these images are only used for the hero, section art and as a
// fallback when a listing has no cover.

import heroImages from "./hero-images.json";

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

/** "More ways to find your sound" artwork. Kept out of `covers` so it is never used as a listing fallback. */
export const sectionArt = {
  spotlight: { src: "/images/ways/instrument-spotlight.webp", label: "Tabla on a dark background" },
  charts: { src: "/images/ways/charts.svg", label: "Vinyl record in an orange sleeve" },
  creators: { src: "/images/ways/for-creators.webp", label: "Studio condenser microphone in warm light" },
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
type HeroShape = "landscape" | "portrait" | "square" | "wide";
const tileAspect: Record<HeroShape, number> = { square: 1, landscape: 9 / 5, wide: 49 / 25, portrait: 3 / 4 };
/** Optional CDN origin for static images (for example https://cdn.soundfuel.in); empty serves them from this app. */
const mediaBase = (process.env.NEXT_PUBLIC_STATIC_CDN_URL ?? "").replace(/\/$/, "");
const srcSet = (name: string, widths: number[], format: "avif" | "webp") => widths.map((w) => `${mediaBase}/images/hero/${name}-${w}.${format} ${w}w`).join(", ");

/** Tile heights follow the hero CSS: clamp(7.5rem, 13vw, 21rem). `sizes` lets the browser pick the smallest file. */
export const heroBackground: { src: string; avif: string; webp: string; sizes: string; shape: HeroShape; row: "top" | "bottom" }[] =
  (heroImages as { name: string; shape: HeroShape; row: "top" | "bottom"; widths: number[] }[]).map(({ name, shape, row, widths }) => {
    const a = tileAspect[shape];
    return {
      src: `${mediaBase}/images/hero/${name}-${widths[Math.min(1, widths.length - 1)]}.webp`,
      avif: srcSet(name, widths, "avif"),
      webp: srcSet(name, widths, "webp"),
      sizes: `(max-width: 923px) ${Math.round(120 * a)}px, (min-width: 2585px) ${Math.round(336 * a)}px, ${+(13 * a).toFixed(2)}vw`,
      shape,
      row,
    };
  });
