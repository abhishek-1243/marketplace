import assert from "node:assert/strict";
import test from "node:test";
import { composeTitle } from "./seo";
import { listingDescription, listingTitle, producerDescription } from "./seo-listing";
import { breadcrumbList, listingStructuredData, organization, producerProfile } from "./structured-data";

const beat = { kind: "BEAT" as const, title: "Monsoon Drill", genre: "Desi Hip-Hop", mood: "Dark", producer: "Rhea Beats", bpm: 92, musicalKey: "A minor", instruments: "Bansuri, 808", description: "A dark drill beat with bansuri over sliding 808s. Made in Pune.", lowestPrice: 1499, purchasable: false };

test("listing titles fit 60 characters with the brand added at most once", () => {
  const cases = [
    beat,
    { ...beat, title: "An Extremely Long Beat Title That Keeps Going Past Limits", producer: "Producer With A Long Stage Name" },
    { ...beat, kind: "SOUND_PACK" as const, title: "Tabla Grooves Vol. 1", genre: "Indian Classical" },
    { ...beat, title: "Soundfuel Anthem" },
  ];
  for (const input of cases) {
    const full = composeTitle(listingTitle(input));
    assert.ok(full.length <= 60, `${full.length}: ${full}`);
    assert.ok((full.match(/Soundfuel/g)?.length ?? 0) <= 1, full);
  }
  assert.equal(composeTitle(listingTitle(beat)), "Monsoon Drill - Beat by Rhea Beats - Soundfuel", "Like \"Ö.2 - Album by Fcukers - Apple Music\"");
  assert.equal(composeTitle(listingTitle({ ...beat, kind: "SOUND_PACK", title: "Tabla Grooves" })), "Tabla Grooves - Sound Pack by Rhea Beats - Soundfuel");
});

test("listing and producer descriptions are 120–160 characters, factual, with no preview-only wording", () => {
  const variants = [
    beat,
    { ...beat, description: null, instruments: null, mood: null, bpm: null, musicalKey: null },
    { ...beat, description: "x ".repeat(300) },
    { ...beat, purchasable: true },
    { ...beat, kind: "SOUND_PACK" as const, sampleCount: 120, instruments: "Tabla, dholak", description: "One-shots and loops recorded live." },
  ];
  for (const input of variants) {
    const description = listingDescription(input);
    assert.ok(description.length >= 120 && description.length <= 160, `${description.length}: ${description}`);
    assert.doesNotMatch(description, /\bpreview\b|coming soon/i);
  }
  assert.match(listingDescription({ ...beat, purchasable: true }), /Licences from ₹1,499/);
  assert.doesNotMatch(listingDescription(beat), /₹/, "No price claim while purchases are closed");
  for (const input of [{ name: "Rhea Beats", bio: "Drill and boom bap producer from Pune.", beats: 12, packs: 2 }, { name: "R", bio: null, beats: 0, packs: 0 }]) {
    const description = producerDescription(input);
    assert.ok(description.length >= 120 && description.length <= 160, `${description.length}: ${description}`);
  }
});

test("structured data offers a price only when the licence can be bought", () => {
  process.env.APP_URL = "https://soundfuel.in";
  const facts = { id: "l1", kind: "BEAT" as const, title: "Monsoon Drill", path: "/beats/l1", description: "d", genre: "Desi Hip-Hop", image: "/images/beat-cover.jpg", producer: { name: "Rhea Beats", path: "/rhea" }, prices: [1499, 4999, 29999], purchasable: false };
  const closed = listingStructuredData(facts) as Record<string, unknown>;
  assert.equal(closed["@type"], "MusicRecording");
  assert.equal("offers" in closed, false);
  assert.equal(closed.image, "https://soundfuel.in/images/beat-cover.jpg");
  const live = listingStructuredData({ ...facts, purchasable: true }) as { "@type": string; offers: { lowPrice: number; highPrice: number; priceCurrency: string } };
  assert.equal(live["@type"], "Product");
  assert.deepEqual([live.offers.lowPrice, live.offers.highPrice, live.offers.priceCurrency], [1499, 29999, "INR"]);
  assert.doesNotMatch(JSON.stringify(live), /aggregateRating|review/i, "No ratings without real reviews");
  assert.equal(breadcrumbList([{ name: "Home", path: "/" }, { name: "Beats", path: "/beats" }]).itemListElement[1].item, "https://soundfuel.in/beats");
  assert.equal(organization({ description: "x" }).url, "https://soundfuel.in/");
  assert.equal(producerProfile({ name: "Rhea", path: "/rhea", sameAs: [] }).mainEntity.url, "https://soundfuel.in/rhea");
});
