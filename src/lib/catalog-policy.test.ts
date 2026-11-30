import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { publicationIssue, scoreReadiness } from "./catalog-policy";
import { listingSchema, uploadSchema } from "./upload-schema";

const listing = {
  kind: "BEAT", mood: "Dark", coverArt: "https://media.example.com/cover.webp", title: "Dhol at Dusk", genre: "Punjabi", region: "Punjab", instruments: "Dhol and synth",
  description: "Original dhol recordings and spacious synth textures, arranged for a vocal-led independent release.",
  bpm: 100, musicalKey: "Dm", tags: ["dhol", "punjabi", "warm"], basicPrice: 999, premiumPrice: 2999, exclusivePrice: 25000,
  aiDisclosure: "NONE", sampleDisclosure: "NO_SAMPLES", rightsWarranty: true,
  assets: [{ type: "PREVIEW", objectKey: "beats/preview/producer/demo.mp3" }, { type: "MP3", objectKey: "beats/mp3/producer/master.mp3" }],
};

test("publication never bypasses producer, rights or AI restrictions", () => {
  const valid = { status: "PUBLISHED", producerStatus: "APPROVED", rightsStatus: "DECLARED", aiDisclosure: "NONE" };
  assert.equal(publicationIssue(valid), null);
  for (const change of [{ producerStatus: "SUSPENDED" }, { producerStatus: "APPLIED" }, { rightsStatus: "REVIEW_REQUIRED" }, { rightsStatus: "RESTRICTED" }, { aiDisclosure: "GENERATED" }]) assert.ok(publicationIssue({ ...valid, ...change }));
  assert.equal(publicationIssue({ ...valid, status: "UNPUBLISHED", rightsStatus: "RESTRICTED" }), null);
});

test("approved producers publish straight to the marketplace; the score only ranks", () => {
  const create = readFileSync("src/app/api/listings/route.ts", "utf8");
  assert.match(create, /status: "PUBLISHED", rightsStatus: "DECLARED",\s+discoveryTier: "MARKETPLACE"/);
  assert.match(create, /producerStatus !== "APPROVED"/, "Producer approval is still required to upload");
  const catalog = readFileSync("src/lib/catalog.ts", "utf8");
  assert.doesNotMatch(catalog, /reviewedAt|qualityScore: \{ gte/, "Marketplace visibility must not wait for review or a score floor");
  assert.match(catalog, /\{ discoveryTier: "desc" \}, \{ qualityScore: "desc" \}/, "Recommended order ranks by internal score");
  const edit = readFileSync("src/app/api/listings/[listingId]/route.ts", "utf8");
  assert.doesNotMatch(edit, /discoveryTier: "STOREFRONT"|reviewedAt: null/, "Producer edits must not remove a listing from the marketplace");
});

test("readiness measures completeness without plays or sales bias", () => {
  const input = { kind: "BEAT" as const, tags: [], assetTypes: ["PREVIEW", "MP3"] };
  assert.equal(scoreReadiness(input).score, 25);
  assert.ok(scoreReadiness(input).suggestions.length > 0);
  assert.equal(scoreReadiness({ ...listing, kind: "BEAT", coverArt: "https://media.example.com/cover.webp", assetTypes: ["PREVIEW", "MP3", "WAV"] }).score, 100);
});

test("sound packs cannot reuse a beat package or redistribute licensed samples", () => {
  assert.equal(listingSchema.safeParse(listing).success, true);
  assert.equal(listingSchema.safeParse({ ...listing, kind: "SOUND_PACK", sampleCount: 50 }).success, false);
  const pack = { ...listing, bpm: undefined, musicalKey: undefined, premiumPrice: undefined, exclusivePrice: undefined, kind: "SOUND_PACK", sampleCount: 50, assets: [{ type: "PREVIEW", objectKey: "beats/preview/producer/demo.mp3" }, { type: "PACK", objectKey: "beats/pack/producer/sounds.zip" }] };
  assert.equal(listingSchema.safeParse(pack).success, true);
  assert.equal(listingSchema.safeParse({ ...pack, exclusivePrice: 25000 }).success, false);
  assert.equal(listingSchema.safeParse({ ...listing, sampleCount: 50 }).success, false);
  assert.equal(listingSchema.safeParse({ ...pack, sampleDisclosure: "ROYALTY_FREE_OR_LICENSED", rightsEvidence: "Sample library licence for song production" }).success, false);
});

test("uploads reject generated work, false declarations and duplicate slots", () => {
  for (const change of [{ aiDisclosure: "GENERATED" }, { rightsWarranty: false }, { sampleDisclosure: "INDIVIDUALLY_CLEARED" }, { assets: [listing.assets[0], listing.assets[0]] }, { basicPrice: 5000 }]) assert.equal(listingSchema.safeParse({ ...listing, ...change }).success, false);
});

test("file limits and upload slot types are enforced server-side", () => {
  const input = { fileName: "demo.mp3", assetType: "PREVIEW", contentType: "audio/mpeg", sizeBytes: 1024 };
  assert.equal(uploadSchema.safeParse(input).success, true);
  assert.equal(uploadSchema.safeParse({ ...input, contentType: "application/zip" }).success, false);
  assert.equal(uploadSchema.safeParse({ ...input, sizeBytes: 21 * 1024 * 1024 }).success, false);
  assert.equal(uploadSchema.safeParse({ ...input, assetType: "PACK", contentType: "application/zip", sizeBytes: 501 * 1024 * 1024 }).success, false);
});

const minimalBeat = {
  title: "Night Drive", genre: "Trap", basicPrice: 999, mood: "Dark", bpm: 140, musicalKey: "Cm",
  tags: ["dark"], instruments: "Synth", coverArt: "https://media.example.com/cover.webp",
  aiDisclosure: "NONE", sampleDisclosure: "NO_SAMPLES", rightsWarranty: true,
  assets: listing.assets,
};

test("beats and packs publish without a description, region or unused licence prices", () => {
  const beat = listingSchema.parse(minimalBeat);
  assert.equal(beat.description, "");
  assert.equal(beat.region, "");
  assert.equal(beat.instruments, "Synth");
  assert.equal(beat.bpm, 140);
  assert.equal(beat.premiumPrice, undefined);
  assert.equal(beat.exclusivePrice, undefined);
  assert.equal(listingSchema.safeParse({ ...minimalBeat, description: "Short description", region: "" }).success, true);
  const pack = { ...minimalBeat, bpm: undefined, musicalKey: undefined, kind: "SOUND_PACK", sampleCount: 12, assets: [listing.assets[0], { type: "PACK", objectKey: "beats/pack/producer/kit.zip" }] };
  assert.equal(listingSchema.safeParse(pack).success, true);
  assert.equal(listingSchema.safeParse({ ...pack, sampleCount: undefined }).success, false);
});

test("minimal uploads still require identity, core files, price and truthful rights declarations", () => {
  for (const field of ["title", "genre", "basicPrice", "rightsWarranty", "aiDisclosure", "sampleDisclosure", "coverArt", "bpm", "musicalKey", "mood", "tags", "instruments"]) {
    assert.equal(listingSchema.safeParse({ ...minimalBeat, [field]: undefined }).success, false, field);
  }
  for (const assets of [[], [listing.assets[0]], [listing.assets[1]]]) assert.equal(listingSchema.safeParse({ ...minimalBeat, assets }).success, false);
  assert.equal(listingSchema.safeParse({ ...minimalBeat, rightsWarranty: false }).success, false);
  assert.equal(listingSchema.safeParse({ ...minimalBeat, aiDisclosure: "GENERATED" }).success, false);
  assert.equal(listingSchema.safeParse({ ...minimalBeat, sampleDisclosure: "ROYALTY_FREE_OR_LICENSED" }).success, false);
  assert.equal(listingSchema.safeParse({ ...minimalBeat, sampleDisclosure: "ROYALTY_FREE_OR_LICENSED", rightsEvidence: "Royalty-free loop from my licensed sample library." }).success, true);
  assert.equal(listingSchema.safeParse({ ...minimalBeat, description: "x".repeat(2001) }).success, false);
});

test("additional beat tiers require prices only when their files are supplied", () => {
  const withWav = { ...minimalBeat, assets: [...listing.assets, { type: "WAV", objectKey: "beats/wav/producer/master.wav" }] };
  assert.equal(listingSchema.safeParse(withWav).success, false);
  assert.equal(listingSchema.safeParse({ ...withWav, premiumPrice: 2999 }).success, true);
  const withStems = { ...withWav, premiumPrice: 2999, assets: [...withWav.assets, { type: "STEMS", objectKey: "beats/stems/producer/stems.zip" }] };
  assert.equal(listingSchema.safeParse(withStems).success, false);
  assert.equal(listingSchema.safeParse({ ...withStems, exclusivePrice: 25000 }).success, true);
  assert.equal(listingSchema.safeParse({ ...withStems, exclusivePrice: 999 }).success, false);
});

test("required discovery fields cannot be blank or whitespace", () => {
  for (const field of ["mood", "musicalKey", "instruments"]) {
    assert.equal(listingSchema.safeParse({ ...minimalBeat, [field]: "   " }).success, false, field);
  }
  for (const tags of [[], ["   "]]) assert.equal(listingSchema.safeParse({ ...minimalBeat, tags }).success, false);
  assert.equal(listingSchema.safeParse({ ...minimalBeat, coverArt: "" }).success, false);
});
