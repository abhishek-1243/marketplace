import assert from "node:assert/strict";
import test from "node:test";
import { footerSocialLinks, officialProfileUrls } from "./social-links";

const raw = " https://x.com/soundfuel_in , https://www.youtube.com/@soundfuel,https://www.reddit.com/r/soundfuel,https://www.instagram.com/soundfuel.in,https://www.facebook.com/soundfuel.in ";

test("footer icons follow a fixed order and only include supported networks", () => {
  assert.deepEqual(footerSocialLinks(raw), [
    { id: "instagram", label: "Instagram", url: "https://www.instagram.com/soundfuel.in" },
    { id: "facebook", label: "Facebook", url: "https://www.facebook.com/soundfuel.in" },
    { id: "reddit", label: "Reddit", url: "https://www.reddit.com/r/soundfuel" },
    { id: "x", label: "X", url: "https://x.com/soundfuel_in" },
  ]);
});

test("missing accounts are simply left out; old twitter.com and m.facebook.com links still count", () => {
  assert.deepEqual(footerSocialLinks(undefined), []);
  assert.deepEqual(footerSocialLinks(""), []);
  assert.deepEqual(footerSocialLinks("https://twitter.com/soundfuel,https://m.facebook.com/soundfuel").map((link) => link.id), ["facebook", "x"]);
});

test("unsafe or look-alike URLs are ignored", () => {
  const links = footerSocialLinks("http://instagram.com/soundfuel,javascript:alert(1),https://instagram.com.evil.example/x,https://notx.com/a,https://x.com/soundfuel");
  assert.deepEqual(links.map((link) => link.url), ["https://x.com/soundfuel"]);
});

test("structured data keeps every valid https profile, including networks without a footer icon", () => {
  assert.equal(officialProfileUrls(raw).length, 5);
  assert.deepEqual(officialProfileUrls("not a url, https://ok.example/a"), ["https://ok.example/a"]);
});
