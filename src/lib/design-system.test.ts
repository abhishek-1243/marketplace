import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const css = readFileSync("src/app/globals.css", "utf8");
function token(name: string) {
  const value = css.match(new RegExp(`--${name}: ([0-9 ]+);`));
  assert.ok(value, `Missing color token ${name}`);
  return value[1].trim().split(" ").map(Number);
}
function luminance(rgb: number[]) {
  const linear = rgb.map((channel) => { const value = channel / 255; return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4; });
  return linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722;
}
const ratio = (a: string, b: string) => { const values = [luminance(token(a)), luminance(token(b))].sort((x, y) => y - x); return (values[0] + .05) / (values[1] + .05); };

test("core text and primary action colors meet normal-text contrast", () => {
  for (const [foreground, background] of [["foreground", "canvas"], ["secondary", "panel"], ["muted", "field"], ["accent-light", "panel"], ["ink", "cream"], ["slate", "cream"], ["ink", "warm-white"], ["slate", "warm-white"], ["accent-ink", "warm-white"]]) {
    assert.ok(ratio(foreground, background) >= 4.5, `${foreground} on ${background} needs 4.5:1 contrast`);
  }
  for (const state of ["accent", "accent-hover", "accent-pressed"]) assert.ok(ratio("on-accent", state) >= 4.5, `Dark labels on ${state} need 4.5:1 contrast`);
});

test("shared controls retain predictable size, feedback and loading semantics", () => {
  assert.match(css, /--control-size: 2\.75rem/);
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\)/);
  assert.match(css, /button\[aria-busy="true"\] \{ cursor: progress/);
  assert.match(css, /input\[type="range"\].*height: var\(--control-size\)/);
  assert.match(css, /\.soundfuel-input:focus.*outline: 2px solid rgb\(var\(--accent-light\)\)/);
  const player = readFileSync("src/components/layout/AudioPlayer.tsx", "utf8");
  assert.match(player, /className="player-play"/);
  assert.match(player, /disabled=\{queueIndex <= 0\}/);
  assert.match(player, /disabled=\{queueIndex >= queue.length - 1\}/);
  const save = readFileSync("src/components/beats/SaveSoundButton.tsx", "utf8");
  assert.match(save, /aria-busy=\{busy\}/);
  assert.match(save, /busy \? "Saving…"/);
});
test("accessibility preferences and immediate interaction feedback stay supported", () => {
  for (const preference of ["prefers-reduced-motion", "prefers-reduced-transparency", "prefers-contrast"]) assert.ok(css.includes(preference));
  assert.match(css, /:focus-visible/);
  assert.match(css, /button:not\(:disabled\):active/);
  assert.doesNotMatch(css, /fonts\.googleapis\.com/);
});
test("touch screens get press feedback and full-size targets instead of sticky hover states", () => {
  assert.match(readFileSync("tailwind.config.ts", "utf8"), /hoverOnlyWhenSupported: true/);
  const chrome = readFileSync("src/components/layout/chrome.module.css", "utf8");
  // Every :hover rule in the shared chrome lives inside a fine-pointer media query.
  const outside = chrome.replace(/@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\n\}/g, "");
  assert.doesNotMatch(outside, /:hover/, "Header and footer hover styles are pointer-only");
  assert.match(chrome, /\.searchGo::after \{[^}]*inset: -\.25rem/, "The 36 px search button has a 44 px hit area");
  assert.match(css, /@media \(hover: none\), \(pointer: coarse\)/, "Touch gets an instant pressed fill");
  assert.match(readFileSync("src/components/home/home.module.css", "utf8"), /overscroll-behavior-x: contain/, "Swiping a rail never triggers browser navigation");
});
test("marketplace views share the accent palette", () => {
  function inspect(directory: string) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) inspect(path);
      else if (path.endsWith(".tsx")) assert.doesNotMatch(readFileSync(path, "utf8"), /\b(?:bg|text|ring|border|accent)-amber-\d|#a8452c/i, `${path} uses a retired accent`);
    }
  }
  inspect("src/app"); inspect("src/components");
});

test("every page shares the /ui-preview palette: #151414 canvas and the #FF5E1F orange", () => {
  const landing = css.match(/\.landing-page \{([^}]+)\}/)?.[1] || "";
  assert.ok(landing);
  assert.doesNotMatch(landing, /--(?:canvas|panel|foreground|accent):|color-scheme:\s*light/);
  assert.match(landing, /background: rgb\(var\(--canvas\)\)/);
  assert.deepEqual(token("canvas"), [21, 20, 20]);
  assert.deepEqual(token("panel"), [25, 24, 23]);
  assert.deepEqual(token("raised"), [42, 41, 39]);
  assert.deepEqual(token("foreground"), [240, 227, 222]);
  assert.deepEqual(token("accent"), [255, 94, 31]);
  assert.deepEqual(token("accent-hover"), [255, 112, 56]);
  assert.deepEqual(token("accent-pressed"), [255, 72, 1]);
  assert.deepEqual(token("on-accent"), [0, 0, 0]);
  assert.deepEqual(token("cream"), [255, 245, 237]);
  assert.deepEqual(token("warm-white"), [255, 251, 245]);
  const theme = readFileSync("tailwind.config.ts", "utf8");
  assert.doesNotMatch(theme, /#(?:d6eaff|a9d3ff|49a3ff|0063c7|0055ad)/i);
  for (const sheet of ["src/components/home/home.module.css", "src/components/layout/chrome.module.css"]) assert.doesNotMatch(readFileSync(sheet, "utf8"), /#[0-9a-f]{3,8}\b/i, `${sheet} takes its colours from the shared tokens`);
  assert.match(css, /\.soundfuel-button-secondary \{\s*@apply[^;]*bg-transparent[^;]*text-foreground/, "Secondary buttons use the preview's quiet outline");
  assert.doesNotMatch(css, /\.soundfuel-button(?:-secondary)? \{\s*@apply[^;]*font-bold/, "Button labels use weight 500");
  assert.match(readFileSync("src/components/layout/chrome.module.css", "utf8"), /\.footer \{ --ink: 0 0 0; --slate: 0 0 0;/, "Footer text is pure black");
  assert.match(readFileSync("src/app/page.tsx", "utf8"), /<LandingPage/);
});

test("the home layout matches the preview and the shared chrome is on every page", () => {
  const landing = readFileSync("src/components/home/LandingPage.tsx", "utf8");
  for (const section of ["Trending sounds", "New on Soundfuel", "Why artists start with Soundfuel", "More ways to find your sound", "Collections to get you started", "FAQs", "Your next track starts here"]) assert.ok(landing.includes(section), `Missing section ${section}`);
  assert.match(landing, /<HeroBackdrop \/>/);
  assert.doesNotMatch(landing, /Loved by artists|sample quote|fictional/i, "No fictional testimonials on the live homepage");
  assert.match(landing, /href="\/apply"/);
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.match(layout, /<Navbar \/>/);
  assert.match(layout, /<Footer \/>/);
  const navbar = readFileSync("src/components/layout/Navbar.tsx", "utf8");
  for (const label of ["Beats", "Sound packs", "Sign in", "Sell your sound", "Sign out"]) assert.ok(navbar.includes(label), `Header is missing ${label}`);
  const footer = readFileSync("src/components/layout/Footer.tsx", "utf8");
  for (const href of ["/contact", "/terms", "/privacy", "/refund-policy", "/copyright"]) assert.ok(footer.includes(href));
});

test("the redesign uses a licensed local font without external font requests", () => {
  assert.match(css, /@font-face/);
  assert.match(css, /url\("\/fonts\/Sora-Variable\.woff2"\) format\("woff2"\)/);
  const font = readFileSync("public/fonts/Sora-Variable.woff2");
  assert.equal(font.subarray(0, 4).toString(), "wOF2", "The font ships as WOFF2");
  assert.ok(font.length > 10000 && font.length < 60000, "The subset font stays small");
  assert.match(readFileSync("src/app/layout.tsx", "utf8"), /rel="preload" href="\/fonts\/Sora-Variable\.woff2" as="font" type="font\/woff2" crossOrigin="anonymous"/);
  assert.match(css, /font-size-adjust: from-font/, "Fallback text is scaled to Sora's x-height while the font loads");
  assert.match(readFileSync("public/fonts/Sora-OFL.txt", "utf8"), /SIL OPEN FONT LICENSE/);
  const landing = readFileSync("src/components/home/LandingPage.tsx", "utf8");
  assert.doesNotMatch(landing, /landing-eyebrow|uppercase|tracking-\[/);
});

test("home sections come from live marketplace data and share the site-wide player", () => {
  const home = readFileSync("src/app/page.tsx", "utf8");
  assert.match(home, /where: marketplaceWhere, select: catalogSelect, orderBy: trendingOrder, take: 8/, "Trending is ranked by signed-in listens");
  assert.doesNotMatch(home, /plays: "desc"/, "No home ranking uses guest-inflatable play counts");
  assert.match(readFileSync("src/lib/catalog.ts", "utf8"), /trendingOrder[^=]*= \[\{ memberPlays: "desc" \}/);
  assert.match(home, /groupBy\(\{ by: \["kind", "genre"\], where: marketplaceWhere/, "Category counts are real");
  assert.doesNotMatch(home, /samples|1,240\+|demo/i, "No sample data on the live homepage");
  const rail = readFileSync("src/components/home/TrackRail.tsx", "utf8");
  assert.match(rail, /useAudioPlayer/);
  assert.match(rail, /setQueue\(playable.map\(toTrack\)/);
  assert.match(rail, /currentTrack\?\.listingId === item.id\) \{ toggle\(\)/);
  assert.match(rail, /disabled=\{!item.previewUrl\}/);
  assert.doesNotMatch(rail, /<audio|autoPlay|setInterval/);
  assert.match(readFileSync("src/components/home/LandingPage.tsx", "utf8"), /role="status"/, "An empty catalog shows a status message instead of blank rails");
  assert.match(readFileSync("src/components/home/home.module.css", "utf8"), /prefers-reduced-motion: reduce\) \{ \.track \{ animation: none; \}/);
});

test("section headings share one size per context", () => {
  const scale = (sheet: string, name: string) => readFileSync(sheet, "utf8").match(new RegExp(`\\.${name} \\{ font-size: ([^;]+);`))?.[1];
  for (const [page, sheet] of [["src/components/home/LandingPage.tsx", "src/components/home/home.module.css"], ["src/app/ui-preview/PreviewCatalog.tsx", "src/app/ui-preview/preview.module.css"]].filter(([page]) => existsSync(page))) {
    const headings = [...readFileSync(page, "utf8").matchAll(/<h2 id="(?!sheet-)[\w-]+" className=\{styles\.(\w+)\}/g)].map((match) => match[1]);
    assert.ok(headings.length >= 6, `${page} has its section headings`);
    assert.deepEqual([...new Set(headings)], ["h2"], `${page} sizes every section heading the same`);
    assert.equal(scale(sheet, "h2"), "clamp(2rem, 3.4vw, 3rem)", `${sheet} section headings use the 48px scale`);
  }
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? files(join(dir, entry.name)) : entry.name.endsWith(".tsx") ? [join(dir, entry.name)] : []);
  for (const path of [...files("src/app"), ...files("src/components")]) {
    for (const [, classes] of readFileSync(path, "utf8").matchAll(/<h2 [^>]*className="([^"]*)"/g)) {
      if (/\btext-(base|lg|xl|2xl)\b/.test(classes)) assert.fail(`${path} sizes a section heading with "${classes}"; use section-title`);
    }
  }
});

test("browse links land on the catalog section they name", () => {
  const nav = readFileSync("src/components/layout/Navbar.tsx", "utf8");
  assert.match(nav, /`\$\{base\}\?sort=popular#all-results`/, "Most played opens the sorted all-results list");
  assert.match(nav, /label: "Featured beats", href: "\/beats#featured"/);
  assert.doesNotMatch(nav, /\?sort=popular`|\?sort=newest`/, "No sorted link stops at the top of the browse page");
  assert.match(readFileSync("src/components/layout/Footer.tsx", "utf8"), /\["Most played", "\/beats\?sort=popular#all-results"\]/);
  assert.match(readFileSync("src/components/home/LandingPage.tsx", "utf8"), /href: "\/beats\?sort=popular#all-results"/);
  const view = readFileSync("src/components/beats/CatalogView.tsx", "utf8");
  assert.match(view, /const ALL = "all-results"/);
  assert.match(view, /<section id=\{browse\.selects\.id\}/, "The Selects rail is the #featured anchor");
  assert.match(readFileSync("src/components/beats/CatalogPage.tsx", "utf8"), /id: "featured", eyebrow: "Soundfuel Selects"/);
  // The global scroll-padding clears the 68 px header; a section scroll-margin on top of it left a 104 px gap above the target.
  assert.match(readFileSync("src/app/globals.css", "utf8"), /html \{ scroll-padding-top: 5\.25rem; \}/);
  assert.doesNotMatch(readFileSync("src/components/beats/catalog.module.css", "utf8"), /scroll-margin/, "Catalog anchors must not add a second header offset");
});

test("home rails page with the same back and forward arrows", () => {
  const landing = readFileSync("src/components/home/LandingPage.tsx", "utf8");
  for (const rail of ["trending-rail", "new-rail", "collections-rail"]) assert.match(landing, new RegExp(`RailArrows target="${rail}"`), rail);
  assert.match(landing, /<CollectionsRail id="collections-rail"/);
});

test("on phones the upload page ends with artwork, checklist, then Publish", () => {
  const page = readFileSync("src/app/dashboard/upload/page.tsx", "utf8");
  const order = ["className={styles.editor}", "<aside className={styles.sidebar}", "className={styles.publishArea}", "type=\"submit\""].map((marker) => page.indexOf(marker));
  assert.ok(order.every((index, i) => index > 0 && (i === 0 || index > order[i - 1])), "DOM order: editor, sidebar, publish");
  const css = readFileSync("src/app/dashboard/upload/upload.module.css", "utf8");
  assert.match(css, /@media \(max-width: 800px\) \{[^\n]*\.editor, \.sidebar, \.publishArea \{ grid-column: auto; grid-row: auto; \}/, "Phones follow DOM order");
  assert.match(css, /\.sidebar \{ grid-column: 2; grid-row: 1 \/ span 2; \}/, "Desktop keeps the sidebar beside the editor and publish bar");
});

test("catalog pages follow the browse structure and let results lead when filtering", () => {
  const view = readFileSync("src/components/beats/CatalogView.tsx", "utf8");
  assert.doesNotMatch(view, /role="search"|<form|<input/, "The header search is the page's only search box");
  const order = ['aria-labelledby="creating-title"', 'aria-labelledby="selects-title"', 'aria-labelledby="all-title"'].map((marker) => view.indexOf(marker));
  assert.ok(order.every((index, i) => index > 0 && (i === 0 || index > order[i - 1])), "Genres, Selects, then all results");
  assert.match(view, /\{browse && browse\.genres\.length > 0 &&/, "Editorial sections render only while browsing");
  assert.match(view, /\{browse\?\.selects &&/);
  const bar = readFileSync("src/components/beats/CatalogFilterBar.tsx", "utf8");
  for (const name of ["genre", "bpm", "key", "mood", "price", "sort"]) assert.match(bar, new RegExp(`"${name}"`), `${name} filter`);
  const catalogCss = readFileSync("src/components/beats/catalog.module.css", "utf8");
  assert.doesNotMatch(catalogCss.replace(/@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\n\}/g, ""), /:hover/, "Catalog hover styles are pointer-only");
  const card = readFileSync("src/components/beats/BeatCard.tsx", "utf8");
  assert.doesNotMatch(card, /Details<|catalog-card-footer|catalog-meta/, "Cards drop the duplicate Details link and footer rule");
  assert.match(card, /setQueue\(/, "Playing from a list queues the list for the player");
  const pointerOnly = css.match(/@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\n\}/g)?.join("\n") ?? "";
  assert.match(pointerOnly, /\.card-play \{ opacity: 0;/, "Card play buttons appear on hover where hover exists (YouTube Music)");
  assert.doesNotMatch(css.replace(/@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\n\}/g, ""), /\.card-play \{[^}]*opacity: 0/, "Touch screens always show the play button");
  assert.match(css, /\.card-play::after \{[^}]*inset: -\.25rem/, "The 40 px play button keeps a 48 px hit area");
  for (const path of ["src/components/beats/BeatCard.tsx", "src/components/home/TrackRail.tsx"]) assert.match(readFileSync(path, "utf8"), /className="card-play"[^\n]*?><PlayPauseIcon playing=\{playing\} \/>/, `${path} uses the shared play/pause button`);
  assert.doesNotMatch(view, /className=\{styles\.title\}|styles\.tagline/, "No oversized page title above the discovery sections");
  const player = readFileSync("src/components/layout/AudioPlayer.tsx", "utf8");
  assert.match(player, /popoverTarget="player-queue"/, "The player opens an Up next queue");
  assert.match(player, /aria-label="Playback position"/);
  assert.match(player, /data-expanded=\{expanded\}/, "Phones get a mini player that expands into full controls");
  assert.match(player, /volumeControllable && <label className=\{styles\.volume\}>/, "Volume appears only where the browser can set it (not iOS)");
  assert.doesNotMatch(readFileSync("src/components/beats/catalog.module.css", "utf8"), /\.filterBar \{[^}]*background/, "Filters sit directly on the page");
});
