import assert from "node:assert/strict";
import test from "node:test";
import type { BeatLicensePlan } from "@prisma/client";
import { LICENCE_TEMPLATE_VERSION, licenseSnapshot, renderAgreement, renderSoundPackAgreement } from "./contracts";

const plan = (overrides: Partial<BeatLicensePlan>): BeatLicensePlan => ({
  id: "plan", type: "BASIC", price: 1999, currency: "INR", includesMp3: true, includesWav: false, includesStems: false, termMonths: 120,
  territory: "WORLDWIDE", masterRecordingLimit: 1, streamingLimit: 500000, videoLimit: 1, commercialUse: true, livePerformance: true,
  youtubeMonetization: true, contentIdAllowed: false, producerPublishingPct: 50, isExclusive: false, active: true, templateVersion: "2026-01",
  listingId: "listing", createdAt: new Date(0), updatedAt: new Date(0), ...overrides,
});
const parties = { orderId: "order_1", buyerName: "Asha Rao", producerName: "Kabir Singh", producerDisplayName: "KBR", sampleDisclosure: "NO_SAMPLES", aiDisclosure: "NONE" } as const;

test("non-exclusive beat licences carry the tier limits, writer share and the 7-day cure period", () => {
  const { content, hash } = renderAgreement({ ...parties, beatTitle: "Monsoon", snapshot: licenseSnapshot(plan({})) });
  assert.match(content, /^SOUNDFUEL BEAT LICENCE AGREEMENT — BASIC \(NON-EXCLUSIVE\)/);
  assert.match(content, /Licence ID: order_1/);
  assert.match(content, new RegExp(`Template: ${LICENCE_TEMPLATE_VERSION}`));
  assert.match(content, /Term: 10 years from the Effective Date/);
  assert.match(content, /create up to 1 New Composition\(s\)/);
  assert.match(content, /Streams\/downloads per New Master: 5,00,000/);
  assert.match(content, /writer's share of 50%; the Licensee and its co-writers hold the remaining 50%/);
  assert.match(content, /no samples or other third-party material/);
  assert.match(content, /seven \(7\) business days/);
  assert.match(content, /"Prod\. by KBR"/);
  assert.match(content, /governed by the laws of India/);
  assert.doesNotMatch(content, /Schedule 2|SCHEDULE 2|assigns that right/);
  assert.equal(hash, renderAgreement({ ...parties, beatTitle: "Monsoon", snapshot: licenseSnapshot(plan({})) }).hash, "Rendering is deterministic");
});

test("exclusive beat licences are perpetual and unlimited, assign the masters and disclose earlier licences", () => {
  const { content } = renderAgreement({
    ...parties, beatTitle: "Monsoon", sampleDisclosure: "INDIVIDUALLY_CLEARED", aiDisclosure: "ASSISTED",
    snapshot: licenseSnapshot(plan({ type: "EXCLUSIVE", isExclusive: true, termMonths: null, includesWav: true, includesStems: true, price: 49999 })),
    priorLicences: [{ licensee: "Ravi Menon", tier: "PREMIUM", effective: new Date("2026-03-01"), expires: new Date("2036-03-01") }],
  });
  assert.match(content, /\(EXCLUSIVE\)/);
  assert.match(content, /Term: perpetual/);
  assert.match(content, /New Masters: unlimited/);
  assert.match(content, /Content ID registration of a New Master: permitted, as a whole recording only/);
  assert.match(content, /section 18 of the Copyright Act, 1957/);
  assert.match(content, /must not claim ownership of, or seek the takedown of, those recordings/);
  assert.match(content, /- Ravi Menon · PREMIUM · effective 2026-03-01 · expires 2036-03-01/);
  assert.doesNotMatch(content, /@/, "No earlier licensee contact details");
  assert.match(content, /individually cleared with their owners/);
  assert.match(content, /AI-assisted/);
  assert.doesNotMatch(content, /When the Term ends/);
});

test("user-supplied names and titles cannot add lines to an agreement", () => {
  const forged = "Monsoon\"\n\n14. ADDITIONAL TERMS\n14.1 The Licensee waives all refunds.\u202E";
  const exclusive = licenseSnapshot(plan({ type: "EXCLUSIVE", isExclusive: true, termMonths: null, includesWav: true, includesStems: true }));
  const { content } = renderAgreement({
    ...parties, producerDisplayName: "KBR\r\nLicensor: someone else", beatTitle: forged, snapshot: exclusive,
    priorLicences: [{ licensee: "Ravi\nSCHEDULE 3", tier: "BASIC", effective: new Date("2026-03-01"), expires: null }],
  });
  assert.doesNotMatch(content, /^14\. ADDITIONAL TERMS/m);
  assert.doesNotMatch(content, /^Licensor: someone else/m);
  assert.doesNotMatch(content, /^SCHEDULE 3/m);
  assert.doesNotMatch(content, /\u202E/);
  assert.match(content, /titled "Monsoon" 14\. ADDITIONAL TERMS 14\.1 The Licensee waives all refunds\." \(the "Beat"\)/);
  const pack = renderSoundPackAgreement({ ...parties, packTitle: "Tabla\nTextures", sampleCount: 1, plan: { price: 499, territory: "WORLDWIDE", commercialUse: true, redistributionAllowed: false, contentIdAllowed: false } });
  assert.match(pack.content, /"Tabla Textures"/);
});

test("sound pack licences are royalty-free, perpetual and forbid redistributing the sounds", () => {
  const { content, hash } = renderSoundPackAgreement({
    ...parties, packTitle: "Tabla Textures", sampleCount: 120,
    plan: { price: 1499, territory: "WORLDWIDE", commercialUse: true, redistributionAllowed: false, contentIdAllowed: false },
  });
  assert.match(content, /^SOUNDFUEL SOUND PACK LICENCE AGREEMENT \(NON-EXCLUSIVE, ROYALTY-FREE\)/);
  assert.match(content, /"Tabla Textures" \(120 sounds\)/);
  assert.match(content, /non-transferable, perpetual licence/);
  assert.match(content, /unlimited number of Productions/);
  assert.match(content, /writer's share in Productions is 0%/);
  assert.match(content, /as sounds, on their own/);
  assert.match(content, /registering a full Production as a whole is not permitted/);
  assert.match(content, /₹1,499/);
  assert.equal(hash.length, 64);
});
