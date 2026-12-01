import assert from "node:assert/strict";
import test from "node:test";
import { getUploadErrors, type UploadForm } from "./upload-form";

const valid: UploadForm = {
  kind: "BEAT", title: "Night Drive", genre: "Trap", mood: "Dark", bpm: 140, musicalKey: "Cm",
  tags: "dark, melodic", instruments: "Synth and drums", sampleCount: "", description: "", region: "",
  aiDisclosure: "NONE", sampleDisclosure: "NO_SAMPLES", rightsEvidence: "", rightsWarranty: true,
  basicPrice: 999, premiumPrice: 2999, exclusivePrice: 25000,
};

test("empty submissions identify every missing field before starting an upload", () => {
  const errors = getUploadErrors({ ...valid, title: "", genre: "", mood: "", bpm: "", musicalKey: "", tags: "", instruments: "", rightsWarranty: false }, [], false);
  assert.deepEqual(Object.keys(errors).sort(), ["PREVIEW", "MP3", "title", "genre", "mood", "bpm", "musicalKey", "tags", "instruments", "coverArt", "rightsWarranty"].sort());
  assert.equal(errors.description, undefined);
  assert.equal(errors.region, undefined);
});

test("corrected fields and type-specific requirements immediately clear errors", () => {
  assert.deepEqual(getUploadErrors(valid, ["PREVIEW", "MP3"], true), {});
  const pack = { ...valid, kind: "SOUND_PACK", sampleCount: 12, bpm: "" as const, musicalKey: "" };
  assert.deepEqual(getUploadErrors(pack, ["PREVIEW", "PACK"], true), {});
  assert.ok(getUploadErrors({ ...pack, sampleCount: "" }, ["PREVIEW", "PACK"], true).sampleCount);
  assert.ok(getUploadErrors(valid, ["PREVIEW", "MP3"], false).coverArt);
});

test("inline validation preserves server limits, conditional pricing and rights checks", () => {
  const errors = getUploadErrors({ ...valid, bpm: 140.5, tags: " , ", instruments: "   ", premiumPrice: 500, exclusivePrice: 499, sampleDisclosure: "INDIVIDUALLY_CLEARED" }, ["PREVIEW", "MP3", "WAV", "STEMS"], true);
  for (const name of ["bpm", "tags", "instruments", "premiumPrice", "exclusivePrice", "rightsEvidence"]) assert.ok(errors[name], name);
  assert.deepEqual(getUploadErrors({ ...valid, premiumPrice: 0, exclusivePrice: 0 }, ["PREVIEW", "MP3"], true), {});
});
