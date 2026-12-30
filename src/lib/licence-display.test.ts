import assert from "node:assert/strict";
import test from "node:test";
import { licenceFiles, licenceHighlights, licenceName, rightsSummary, termLabel, territoryLabel } from "./licence-display";
import { formatIndianMobile, normaliseIndianMobile } from "./phone";

const premium = { type: "PREMIUM", price: 1999, includesMp3: true, includesWav: true, termMonths: 60, territory: "WORLDWIDE", masterRecordingLimit: 1, streamingLimit: 100000, videoLimit: 1, youtubeMonetization: true, contentIdAllowed: false, producerPublishingPct: 50 };

test("licence names and files read naturally", () => {
  assert.equal(licenceName("PREMIUM"), "Premium licence");
  assert.equal(licenceName("SOUND_PACK"), "Sound pack licence");
  assert.deepEqual(licenceFiles(premium), ["MP3", "WAV"]);
  assert.deepEqual(licenceFiles({ type: "SOUND_PACK", price: 599, includesWav: true }), ["Pack ZIP"]);
});

test("terms and territories never show raw enums", () => {
  assert.equal(termLabel(60), "5 years");
  assert.equal(termLabel(12), "1 year");
  assert.equal(termLabel(18), "18 months");
  assert.equal(termLabel(null), "Perpetual");
  assert.equal(territoryLabel("WORLDWIDE"), "Worldwide");
  assert.equal(territoryLabel("SOUTH_ASIA"), "South Asia");
});

test("highlights and rights summary use Indian number grouping and plain values", () => {
  assert.deepEqual(licenceHighlights(premium), ["1 release · 1,00,000 streams each", "1 music video", "Monetise on YouTube"]);
  assert.equal(licenceHighlights({ ...premium, type: "EXCLUSIVE", isExclusive: true })[1], "The beat is withdrawn from sale");
  const rows = Object.fromEntries(rightsSummary(premium));
  assert.equal(rows["Streams per release"], "1,00,000");
  assert.equal(rows["Content ID"], "Not allowed");
  assert.equal(rows["Producer publishing share"], "50%");
  assert.equal(Object.fromEntries(rightsSummary({ type: "SOUND_PACK", price: 599 }))["Producer publishing share"], "None");
});

test("mobile numbers: accepted formats and display grouping", () => {
  for (const input of ["98765 43210", "+91 98765 43210", "09876543210", "919876543210"]) assert.equal(normaliseIndianMobile(input), "9876543210", input);
  for (const input of ["12345 67890", "98765", ""]) assert.equal(normaliseIndianMobile(input), null, input);
  assert.equal(formatIndianMobile("9876543210"), "98765 43210");
});
