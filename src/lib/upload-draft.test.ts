import assert from "node:assert/strict";
import test from "node:test";
import { parseUploadDraft } from "./upload-draft";
import type { UploadForm } from "./upload-form";

const defaults: UploadForm = {
  kind: "BEAT", title: "", genre: "", mood: "", bpm: "", musicalKey: "", tags: "", description: "", region: "", instruments: "",
  sampleCount: "", aiDisclosure: "NONE", rightsEvidence: "", sampleDisclosure: "NO_SAMPLES", rightsWarranty: false,
  basicPrice: 999, premiumPrice: 2999, exclusivePrice: 25000,
};
const SESSION = "0b6f3c1e-2a4d-4c8e-9f10-1a2b3c4d5e6f";

const OWNER = "producer_a";

test("a saved draft restores the form and session", () => {
  const draft = parseUploadDraft(JSON.stringify({ ownerId: OWNER, sessionId: SESSION, form: { ...defaults, title: "Night Drive", bpm: 140, rightsWarranty: true } }), defaults, OWNER);
  assert.equal(draft?.sessionId, SESSION);
  assert.equal(draft?.form.title, "Night Drive");
  assert.equal(draft?.form.bpm, 140);
  assert.equal(draft?.form.rightsWarranty, true);
});

test("tampered or corrupt drafts fall back to safe defaults", () => {
  assert.equal(parseUploadDraft("{not json", defaults, OWNER), null);
  assert.equal(parseUploadDraft(null, defaults, OWNER), null);
  const draft = parseUploadDraft(JSON.stringify({ ownerId: OWNER, sessionId: "../../x", form: { title: 42, basicPrice: "free", kind: "ADMIN", bpm: "fast", extra: "x" } }), defaults, OWNER);
  assert.equal(draft?.sessionId, null);
  assert.deepEqual(draft?.form, defaults);
});

test("another account's draft, or one without an owner, is never restored", () => {
  const saved = { sessionId: SESSION, form: { ...defaults, rightsEvidence: "Private sample clearance from label X" } };
  assert.equal(parseUploadDraft(JSON.stringify({ ...saved, ownerId: OWNER }), defaults, "producer_b"), null);
  assert.equal(parseUploadDraft(JSON.stringify(saved), defaults, OWNER), null, "Drafts saved before owner binding are dropped");
  assert.equal(parseUploadDraft(JSON.stringify({ ...saved, ownerId: "" }), defaults, ""), null);
});
