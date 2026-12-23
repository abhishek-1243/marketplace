import type { Metadata } from "next";

// Shared search and link-preview metadata (see the Soundfuel SEO plan, sections 4–6).
// Pure functions: no server-only imports, so the rules are unit-tested.

export const SITE_NAME = "Soundfuel";
// Apple Music / YouTube Music style: "Page - Brand" ("Explore - YouTube Music", "Ö.2 - Album by Fcukers - Apple Music").
export const BRAND_SUFFIX = ` - ${SITE_NAME}`;
export const TITLE_MAX = 60;
export const DESCRIPTION_MIN = 120;
export const DESCRIPTION_MAX = 160;
export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;
export const DEFAULT_OG_IMAGE = "/og/soundfuel.png";
export const DEFAULT_OG_ALT = "Soundfuel: Indian hip-hop beats and original instrument sample packs";

/** The public origin, from APP_URL, without a trailing slash. */
export function siteUrl() {
  const raw = process.env.APP_URL?.trim() || "https://soundfuel.in";
  try { return new URL(raw).origin; } catch { return "https://soundfuel.in"; }
}

export const absoluteUrl = (path = "/") => (/^https?:\/\//i.test(path) ? path : `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`);

const squash = (text: string) => text.replace(/\s+/g, " ").trim();

/** "₹1,499" without decimals, for descriptions. */
export const formatInr = (amount: number) => `₹${Math.round(amount).toLocaleString("en-IN")}`;

/** Shortens at a word boundary (never mid-word), ending with "…" when text was cut. */
export function clampText(text: string, max: number) {
  const clean = squash(text);
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const boundary = cut.lastIndexOf(" ");
  return `${(boundary > max * 0.6 ? cut.slice(0, boundary) : cut).replace(/[\s,;:–—-]+$/, "")}…`;
}

/**
 * Joins sentences into a description of at most 160 characters. Optional sentences are added, in order, only while
 * they fit, until the description reaches 120 characters.
 */
export function buildDescription(required: (string | null | undefined | false)[], optional: (string | null | undefined | false)[] = []) {
  const sentence = (part: string) => { const text = squash(part); return /[.!?…]$/.test(text) ? text : `${text}.`; };
  let description = required.filter((part): part is string => Boolean(part && squash(part))).map(sentence).join(" ");
  for (const part of optional) {
    if (!part || !squash(part) || description.length >= DESCRIPTION_MIN) continue;
    const next = description ? `${description} ${sentence(part)}` : sentence(part);
    if (next.length <= DESCRIPTION_MAX) description = next;
  }
  return clampText(description, DESCRIPTION_MAX);
}

/**
 * The final <title>. The brand is added once, only when it is not already in the title and fits within 60
 * characters. Callers always get an absolute title, so the layout template can never add the brand a second time.
 */
export function composeTitle(title: string) {
  const clean = squash(title);
  if (new RegExp(`\\b${SITE_NAME}\\b`, "i").test(clean)) return clampText(clean, TITLE_MAX);
  if (clean.length + BRAND_SUFFIX.length <= TITLE_MAX) return `${clean}${BRAND_SUFFIX}`;
  return clampText(clean, TITLE_MAX);
}

/** Title for link previews: the page's own title without the brand suffix (og:site_name carries the brand). */
export const socialTitle = (title: string) => clampText(squash(title).replace(new RegExp(`\\s*[|·–-]\\s*${SITE_NAME}$`, "i"), ""), 90);

export type PageSeo = {
  title: string;
  description: string;
  /** Canonical path, e.g. "/beats". Omit for pages that must not be indexed. */
  path?: string;
  image?: { url: string; alt: string; width?: number; height?: number };
  noindex?: boolean;
  type?: "website" | "article" | "profile" | "music.song";
};

/** Complete metadata for a page: title, description, canonical URL, robots, Open Graph and X card. */
export function pageMetadata({ title, description, path, image, noindex = false, type = "website" }: PageSeo): Metadata {
  const fullTitle = composeTitle(title);
  const desc = clampText(description, DESCRIPTION_MAX);
  const url = path ? absoluteUrl(path) : undefined;
  const ogImage = { url: absoluteUrl(image?.url ?? DEFAULT_OG_IMAGE), width: image?.width ?? OG_IMAGE_SIZE.width, height: image?.height ?? OG_IMAGE_SIZE.height, alt: clampText(image?.alt ?? DEFAULT_OG_ALT, 125) };
  return {
    title: { absolute: fullTitle },
    description: desc,
    ...(url ? { alternates: { canonical: url } } : {}),
    robots: noindex ? { index: false, follow: true } : { index: true, follow: true },
    // Previews keep the full title ("Beats - Soundfuel"), as Apple Music does; a bare "Beats" would say nothing.
    openGraph: { type: type === "music.song" ? "music.song" : type, siteName: SITE_NAME, locale: "en_IN", ...(url ? { url } : {}), title: fullTitle, description: desc, images: [ogImage] },
    twitter: { card: "summary_large_image", title: fullTitle, description: desc, images: [{ url: ogImage.url, alt: ogImage.alt }] },
  };
}

/** Escapes JSON-LD for a <script> element so user text cannot close the tag. */
export const jsonLdString = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
