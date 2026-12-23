import assert from "node:assert/strict";
import test from "node:test";
import { absoluteUrl, buildDescription, clampText, composeTitle, jsonLdString, pageMetadata, socialTitle } from "./seo";
import { LEGAL_SEO, legalCanonicalPath, STATIC_PAGES } from "./seo-pages";
import { LEGAL_DOCUMENTS } from "./legal-documents";
import { AI_TRAINING_CRAWLERS, DISALLOWED_PATHS, STATIC_SITEMAP_PATHS } from "./seo-crawl";

test("titles follow the Apple Music / YouTube Music pattern with the brand exactly once", () => {
  assert.equal(composeTitle("Beats"), "Beats - Soundfuel");
  assert.equal(composeTitle("Sell on Soundfuel"), "Sell on Soundfuel", "No second brand when the title already names Soundfuel");
  assert.equal(composeTitle("Soundfuel - Indian Beats & Sample Packs"), "Soundfuel - Indian Beats & Sample Packs");
  assert.equal(composeTitle("Monsoon Drill - Beat by Rhea Beats"), "Monsoon Drill - Beat by Rhea Beats - Soundfuel");
  const long = composeTitle("Midnight Monsoon Drill Extended Mix - Beat by Producer With A Long Name");
  assert.ok(long.length <= 60, long);
  assert.doesNotMatch(long, /Soundfuel/, "A long listing title drops the brand rather than exceeding 60 characters");
  for (const title of ["Beats", "Privacy Policy", "A".repeat(80)]) assert.ok(composeTitle(title).length <= 60);
});

test("metadata titles are absolute, so the layout template can never add a second brand", () => {
  const meta = pageMetadata({ title: "Beats", description: "x".repeat(130), path: "/beats" });
  assert.deepEqual(meta.title, { absolute: "Beats - Soundfuel" });
  assert.equal((meta.openGraph as { title: string }).title, "Beats - Soundfuel", "Previews keep the full title, as Apple Music does");
  assert.equal((meta.twitter as { title: string }).title, "Beats - Soundfuel");
  assert.equal(socialTitle("Refund Policy - Soundfuel"), "Refund Policy");
});

test("descriptions are 120–160 characters, cut at word boundaries, and built from real facts", () => {
  const description = buildDescription(["Drill beat by Rhea", "92 BPM, A minor"], ["Dark bansuri melody over sliding 808s and tight hi-hats for late-night verses", "Listen to the full preview and compare all licence tiers on Soundfuel today", "Listen and compare licences on Soundfuel", "Never added because the description is already long enough"]);
  assert.ok(description.length >= 120 && description.length <= 160, `${description.length}: ${description}`);
  assert.doesNotMatch(description, /Never added/);
  const clamped = clampText(`${"word ".repeat(60)}end`, 160);
  assert.ok(clamped.length <= 160 && clamped.endsWith("…") && !/wor…$/.test(clamped));
  assert.equal(clampText("  short   text ", 160), "short text");
});

test("canonical, robots, Open Graph and X card are complete and absolute", () => {
  process.env.APP_URL = "https://soundfuel.in/";
  const meta = pageMetadata({ title: "Pricing", description: "d".repeat(140), path: "/pricing" });
  assert.equal(meta.alternates?.canonical, "https://soundfuel.in/pricing");
  const og = meta.openGraph as { url: string; siteName: string; locale: string; images: { url: string; width: number; height: number; alt: string }[] };
  assert.equal(og.url, "https://soundfuel.in/pricing", "og:url equals the canonical");
  assert.equal(og.siteName, "Soundfuel");
  assert.equal(og.locale, "en_IN");
  assert.deepEqual(og.images[0], { url: "https://soundfuel.in/og/soundfuel.png", width: 1200, height: 630, alt: "Soundfuel: Indian hip-hop beats and original instrument sample packs" });
  assert.equal((meta.twitter as { card: string }).card, "summary_large_image");
  assert.deepEqual(pageMetadata({ title: "Sign in", description: "d", noindex: true }).robots, { index: false, follow: true });
  assert.equal(absoluteUrl("https://cdn.example/x.jpg"), "https://cdn.example/x.jpg");
});

test("JSON-LD cannot break out of its script element", () => {
  assert.doesNotMatch(jsonLdString({ name: "</script><script>alert(1)</script>" }), /<\/script>/);
});

test("every fixed page and legal document meets the title and description limits, with no preview wording", () => {
  const pages = [...Object.entries(STATIC_PAGES), ...Object.entries(LEGAL_SEO)];
  for (const [name, { title, description }] of pages) {
    const full = composeTitle(title);
    assert.ok(full.length <= 45, `${name} title is short (${full.length}): ${full}`);
    assert.equal(full.match(/Soundfuel/g)?.length ?? 0, 1, `${name} title names the brand exactly once: ${full}`);
    assert.match(full, /^(Soundfuel - .+|.+ - Soundfuel|.+ on Soundfuel)$/, `${name} follows "Page - Soundfuel": ${full}`);
    assert.doesNotMatch(full, /\|/, `${name} uses the hyphen separator`);
    assert.ok(description.length >= 120 && description.length <= 160, `${name} description ${description.length}`);
    assert.ok(!description.toLowerCase().startsWith(title.toLowerCase()), `${name} description does not restate the title`);
    assert.doesNotMatch(`${title} ${description}`, /\bpreview\b|coming soon|opening later/i, `${name} has no preview-only wording`);
  }
  assert.equal(new Set(pages.map(([, page]) => page.description)).size, pages.length, "descriptions are unique");
  for (const doc of LEGAL_DOCUMENTS) assert.ok(LEGAL_SEO[doc.slug], `${doc.slug} has search metadata`);
  assert.equal(legalCanonicalPath("terms"), "/terms");
  assert.equal(legalCanonicalPath("grievances"), "/legal/grievances");
});
test("crawl policy: AI search crawlers allowed, training crawlers blocked, private areas excluded", () => {
  for (const searchBot of ["Googlebot", "Bingbot", "OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "ChatGPT-User", "Claude-User"]) {
    assert.ok(!AI_TRAINING_CRAWLERS.includes(searchBot), `${searchBot} must stay allowed`);
  }
  for (const trainer of ["GPTBot", "ClaudeBot", "Google-Extended", "CCBot"]) assert.ok(AI_TRAINING_CRAWLERS.includes(trainer));
  for (const path of ["/api/", "/admin", "/dashboard", "/checkout", "/library", "/ui-preview"]) assert.ok(DISALLOWED_PATHS.includes(path));
  assert.ok(!DISALLOWED_PATHS.some((path) => ["/login", "/register", "/og"].some((open) => path.startsWith(open))), "noindex pages and preview images stay crawlable");
  for (const path of STATIC_SITEMAP_PATHS) assert.ok(!DISALLOWED_PATHS.some((blocked) => path.startsWith(blocked)), `${path} is not both in the sitemap and blocked`);
});