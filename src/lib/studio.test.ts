import assert from "node:assert/strict";
import test from "node:test";
import { draftProgress, joinList, listingState, releaseChecklist, sameEditValues, tagList, validateListingEdit, type EditValues } from "./studio";
import type { UploadForm } from "./upload-form";

const live = { status: "PUBLISHED", rightsStatus: "DECLARED", aiDisclosure: "NONE", discoveryTier: "MARKETPLACE", producerStatus: "APPROVED" };

test("listing state follows the public catalogue rules, most serious first", () => {
  assert.deepEqual([listingState(live).label, listingState(live).group], ["Published", "published"]);
  assert.equal(listingState({ ...live, discoveryTier: "STOREFRONT" }).label, "Storefront only");
  assert.equal(listingState({ ...live, discoveryTier: "FEATURED" }).label, "Featured");
  assert.equal(listingState({ ...live, status: "SOLD" }).group, "sold");
  assert.equal(listingState({ ...live, rightsStatus: "REVIEW_REQUIRED" }).label, "On hold");
  assert.equal(listingState({ ...live, rightsStatus: "RESTRICTED" }).tone, "danger");
  assert.equal(listingState({ ...live, aiDisclosure: "GENERATED" }).group, "private");
  assert.deepEqual([listingState({ ...live, status: "DRAFT" }).label, listingState({ ...live, status: "DRAFT" }).group], ["Draft", "draft"]);
  assert.equal(listingState({ ...live, status: "UNPUBLISHED" }).label, "Unpublished");
  assert.equal(listingState({ ...live, producerStatus: "APPLIED" }).label, "Awaiting approval");
  assert.equal(listingState({ ...live, producerStatus: "SUSPENDED", rightsStatus: "RESTRICTED" }).label, "Paused");
});

test("release checklist: required files for each kind, WAV and stems optional for beats", () => {
  const beat = releaseChecklist("BEAT", ["PREVIEW", "MP3"], true);
  assert.deepEqual(beat.map((item) => [item.id, item.done, item.optional]), [["artwork", true, false], ["preview", true, false], ["mp3", true, false], ["wav", false, true], ["stems", false, true]]);
  assert.deepEqual([beat[3].label, beat[4].label], ["WAV · Premium licence", "Stems · Exclusive licence"]);
  assert.equal(releaseChecklist("BEAT", ["WAV"], false)[3].done, true);
  assert.deepEqual(releaseChecklist("SOUND_PACK", ["PACK"], false).map((item) => item.id), ["artwork", "preview", "pack"]);
});

test("joinList reads naturally", () => {
  assert.equal(joinList([]), "");
  assert.equal(joinList(["artwork"]), "artwork");
  assert.equal(joinList(["artwork", "preview"]), "artwork and preview");
  assert.equal(joinList(["a", "b", "c"]), "a, b and c");
});

const form: UploadForm = {
  kind: "BEAT", title: "Midnight Raga", genre: "Hip-Hop", mood: "Dark", bpm: 92, musicalKey: "A minor", tags: "raga, night", description: "", region: "",
  instruments: "Sitar, 808", sampleCount: "", aiDisclosure: "NONE", rightsEvidence: "", sampleDisclosure: "NO_SAMPLES", rightsWarranty: true,
  basicPrice: 999, premiumPrice: 2999, exclusivePrice: 25000,
};

test("draft progress: files first, then details, then publish", () => {
  const partial = draftProgress(form, ["COVER", "PREVIEW"]);
  assert.deepEqual(partial.steps.map((step) => step.done), [false, true, false]);
  assert.equal(partial.current, 0);
  assert.equal(partial.message, "Artwork and preview added. Add the untagged MP3 to finish your release.");

  const filesDone = draftProgress({ ...form, genre: "" }, ["COVER", "PREVIEW", "MP3"]);
  assert.deepEqual([filesDone.current, filesDone.message], [1, "Files are in. Add the remaining details to publish."]);

  const ready = draftProgress(form, ["COVER", "PREVIEW", "MP3"]);
  assert.deepEqual([ready.current, ready.steps[2].label], [2, "Publish"]);
  assert.match(ready.message, /publish when you are ready/);
});

test("draft progress for packs, and whether anything was started", () => {
  const pack = draftProgress({ ...form, kind: "SOUND_PACK", title: "" }, []);
  assert.equal(pack.message, "Add the artwork, demo MP3 and pack ZIP to finish your release.");
  assert.equal(pack.started, false);
  assert.equal(draftProgress({ ...form, title: "" }, ["PREVIEW"]).started, true);
  assert.equal(draftProgress(form, []).started, true);
});

const edit: EditValues = { title: "Midnight Raga", description: "", region: "Pune", instruments: "Sitar, 808", tags: "raga, night" };

test("edit validation returns one plain message per invalid field", () => {
  assert.deepEqual(validateListingEdit(edit), {});
  const errors = validateListingEdit({ ...edit, title: " a ", instruments: "", tags: " , ", region: "x".repeat(81), description: "y".repeat(2001) });
  assert.deepEqual(Object.keys(errors).sort(), ["description", "instruments", "region", "tags", "title"]);
  assert.equal(errors.title, "Enter a title with 2–120 characters.");
  assert.ok(validateListingEdit({ ...edit, tags: "a, ".repeat(13) }).tags, "More than 12 tags");
  assert.ok(validateListingEdit({ ...edit, tags: "x".repeat(31) }).tags, "Tag over 30 characters");
});

test("edit helpers: tag lists and change detection", () => {
  assert.deepEqual(tagList(" raga,, night , "), ["raga", "night"]);
  assert.equal(sameEditValues(edit, { ...edit }), true);
  assert.equal(sameEditValues(edit, { ...edit, region: "Delhi" }), false);
});
