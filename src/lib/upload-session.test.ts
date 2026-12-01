import assert from "node:assert/strict";
import test from "node:test";
import { expectedParts, MULTIPART_THRESHOLD, PART_SIZE, partLength, permanentAssetKey, permanentCoverKey, publishSlots, stagingKey, stagingPrefix, usesMultipart } from "./upload-session";
import { auditUntrackedUploads, cleanupUploadSessions, type SessionCleanupStore, type UncleanedSession } from "./upload-session-cleanup";

const SESSION = "0b6f3c1e-2a4d-4c8e-9f10-1a2b3c4d5e6f";
const now = new Date("2026-12-01T12:00:00Z");

test("staging and permanent keys never overlap and reject unsafe input", () => {
  assert.equal(stagingPrefix(SESSION), `beats/staging/${SESSION}/`);
  assert.match(stagingKey(SESSION, "WAV", "abc-123"), new RegExp(`^beats/staging/${SESSION}/wav-abc-123$`));
  assert.equal(permanentAssetKey("STEMS", "producer1", SESSION), `beats/stems/producer1/${SESSION}.zip`);
  assert.equal(permanentCoverKey("producer1", SESSION, "image/webp"), `profile/producer1/${SESSION}-cover.webp`);
  for (const bad of ["", "../x", "beats/staging/", "0B6F3C1E-2A4D-4C8E-9F10-1A2B3C4D5E6F"]) assert.throws(() => stagingPrefix(bad));
  assert.throws(() => permanentAssetKey("MP3", "../other", SESSION));
  assert.throws(() => stagingKey(SESSION, "MP3", "a/b"));
});

test("large files are split into fixed parts whose lengths add up exactly", () => {
  assert.equal(usesMultipart(MULTIPART_THRESHOLD), false);
  assert.equal(usesMultipart(MULTIPART_THRESHOLD + 1), true);
  const size = 500 * 1024 * 1024 - 7;
  const parts = expectedParts(size);
  assert.equal(parts.length, Math.ceil(size / PART_SIZE));
  assert.equal(parts.reduce((total, part) => total + part.sizeBytes, 0), size);
  assert.equal(partLength(size, 1), PART_SIZE);
  assert.throws(() => partLength(size, 0));
  assert.throws(() => partLength(size, parts.length + 1));
});

test("publishing uses only the slots that belong to the listing kind", () => {
  assert.deepEqual(publishSlots("SOUND_PACK"), ["PREVIEW", "PACK"]);
  assert.deepEqual(publishSlots("BEAT"), ["PREVIEW", "MP3", "WAV", "STEMS"]);
});

function fakeStore(sessions: (UncleanedSession & { expirable?: boolean })[], referenced: string[] = []) {
  const cleared: string[] = [];
  const store: SessionCleanupStore = {
    countExpirable: async () => sessions.filter((session) => session.expirable).length,
    expireAbandoned: async () => sessions.filter((session) => session.expirable).length,
    listUncleared: async (limit) => sessions.filter((session) => !cleared.includes(session.id)).slice(0, limit),
    referencedKeys: async (assets, covers) => new Set([...assets, ...covers].filter((key) => referenced.includes(key))),
    markCleared: async (id) => { cleared.push(id); },
    pruneExpired: async () => 0,
  };
  return { store, cleared };
}

function fakeStorage({ failClear = false } = {}) {
  const prefixes: string[] = [];
  const deleted: string[] = [];
  return {
    prefixes, deleted,
    storage: {
      clearPrefix: async (prefix: string) => { if (failClear) throw new Error("S3 down"); prefixes.push(prefix); return { objects: 3, multipartUploads: 1 }; },
      deleteKeys: async (keys: string[]) => { deleted.push(...keys); },
    },
  };
}

test("cleanup clears staging and removes an expired session's unpublished copies", async () => {
  const { store, cleared } = fakeStore([{ id: SESSION, producerId: "p1", status: "EXPIRED", expirable: true }]);
  const { storage, prefixes, deleted } = fakeStorage();
  const report = await cleanupUploadSessions({ store, now, storage });
  assert.deepEqual(prefixes, [`beats/staging/${SESSION}/`]);
  assert.deepEqual(cleared, [SESSION]);
  assert.equal(report.objectsDeleted, 3);
  assert.equal(report.multipartAborted, 1);
  assert.ok(deleted.includes(`beats/wav/p1/${SESSION}.wav`));
  assert.ok(deleted.includes(`profile/p1/${SESSION}-cover.png`));
  assert.equal(deleted.length, 8);
  assert.ok(deleted.every((key) => key.includes(SESSION)), "only this session's derived keys are deleted");
});

test("published sessions keep their permanent files", async () => {
  const { store } = fakeStore([{ id: SESSION, producerId: "p1", status: "PUBLISHED" }]);
  const { storage, prefixes, deleted } = fakeStorage();
  await cleanupUploadSessions({ store, now, storage });
  assert.deepEqual(prefixes, [`beats/staging/${SESSION}/`]);
  assert.deepEqual(deleted, []);
});

test("an expired session whose key a listing references is left untouched", async () => {
  const { store, cleared } = fakeStore([{ id: SESSION, producerId: "p1", status: "EXPIRED" }], [`beats/mp3/p1/${SESSION}.mp3`]);
  const { storage, prefixes, deleted } = fakeStorage();
  const report = await cleanupUploadSessions({ store, now, storage });
  assert.deepEqual(report.failed, [SESSION]);
  assert.deepEqual(deleted, []);
  assert.deepEqual(prefixes, []);
  assert.deepEqual(cleared, []);
});

test("dry run changes nothing", async () => {
  const { store, cleared } = fakeStore([{ id: SESSION, producerId: "p1", status: "EXPIRED", expirable: true }]);
  const { storage, prefixes, deleted } = fakeStorage();
  const report = await cleanupUploadSessions({ store, now, apply: false, storage });
  assert.deepEqual([...prefixes, ...deleted, ...cleared], []);
  assert.deepEqual(report.cleared, [SESSION]);
});

test("a failed or unsafe clear leaves the session for the next run", async () => {
  const { store, cleared } = fakeStore([{ id: "not-a-uuid", producerId: "p1", status: "EXPIRED" }, { id: SESSION, producerId: "p1", status: "PUBLISHED" }]);
  const report = await cleanupUploadSessions({ store, now, storage: fakeStorage({ failClear: true }).storage });
  assert.deepEqual(report.failed, ["not-a-uuid", SESSION]);
  assert.deepEqual(cleared, []);
});

test("audit reports old permanent files without a listing and ignores staging", async () => {
  const old = new Date(now.getTime() - 48 * 60 * 60 * 1000);
  async function* pages() {
    yield [
      { key: `beats/mp3/p1/${SESSION}.mp3`, lastModified: old, sizeBytes: 10 },
      { key: "beats/wav/p1/orphan.wav", lastModified: old, sizeBytes: 25 },
      { key: "beats/wav/p1/new.wav", lastModified: now, sizeBytes: 99 },
      { key: `beats/staging/${SESSION}/wav-x`, lastModified: old, sizeBytes: 50 },
    ];
  }
  const report = await auditUntrackedUploads({ objects: pages(), now, trackedKeys: async () => new Set([`beats/mp3/p1/${SESSION}.mp3`]) });
  assert.equal(report.scanned, 3);
  assert.equal(report.untracked, 1);
  assert.deepEqual(report.sample, ["beats/wav/p1/orphan.wav"]);
});
