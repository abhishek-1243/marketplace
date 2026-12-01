import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { DeleteObjectsCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { PrismaClient } from "@prisma/client";
import { encode } from "next-auth/jwt";
import { cleanupUploadSessions } from "../src/lib/upload-session-cleanup";
import { mediaS3Client, sessionCleanupStore, stagingStorage } from "../src/lib/upload-session-jobs";
import { PART_SIZE, permanentAssetKey, permanentCoverKey, stagingPrefix } from "../src/lib/upload-session";

const { DATABASE_URL, AWS_S3_MEDIA_BUCKET: bucket, UPLOAD_TEST_CONFIRM_BUCKET, NEXTAUTH_SECRET, APP_URL } = process.env;
if (!new URL(DATABASE_URL || "postgresql://localhost/unset").pathname.endsWith("_test")) throw new Error("Upload tests require a dedicated database ending in _test");
if (!bucket || UPLOAD_TEST_CONFIRM_BUCKET !== bucket) throw new Error("Set UPLOAD_TEST_CONFIRM_BUCKET to the AWS_S3_MEDIA_BUCKET value to confirm this bucket may receive test files");
if (!NEXTAUTH_SECRET || !APP_URL) throw new Error("NEXTAUTH_SECRET and APP_URL must match the running server");

const base = APP_URL.replace(/\/$/, "");
const corsOrigin = process.env.UPLOAD_TEST_CORS_ORIGIN || base;
const db = new PrismaClient();
const s3 = mediaS3Client();
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("base64");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
let headers: Record<string, string> = {};

async function call(path: string, { method = "POST", json, body, extraHeaders = {} }: { method?: string; json?: unknown; body?: Buffer; extraHeaders?: Record<string, string> } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { ...headers, Origin: base, ...(json === undefined ? {} : { "Content-Type": "application/json" }), ...extraHeaders },
    body: json === undefined ? (body && new Uint8Array(body)) : JSON.stringify(json),
  });
  return { status: response.status, data: await response.json().catch(() => ({})) as Record<string, unknown> };
}

const put = (url: string, body: Uint8Array, putHeaders: Record<string, string>) => fetch(url, { method: "PUT", headers: putHeaders, body: new Uint8Array(body) });
const exists = (Key: string) => s3.send(new HeadObjectCommand({ Bucket: bucket, Key })).then(() => true, () => false);
const stagingKeys = async (sessionId: string) => ((await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: stagingPrefix(sessionId) }))).Contents ?? []).map((object) => object.Key!);

async function step(name: string, run: () => Promise<void>) {
  await run();
  console.log(`PASS ${name}`);
}

async function uploadSingle(sessionId: string, slot: string, bytes: Uint8Array, contentType: string) {
  const checksum = sha(bytes);
  const registration = await call(`/api/upload-sessions/${sessionId}/files`, { json: { assetType: slot, fileName: `e2e.${slot.toLowerCase()}`, contentType, sizeBytes: bytes.length, checksum } });
  assert.equal(registration.status, 200, JSON.stringify(registration.data));
  assert.equal(registration.data.mode, "single");
  const uploadUrl = registration.data.uploadUrl as string;
  const uploadHeaders = { "Content-Type": contentType, "x-amz-server-side-encryption": "AES256", "if-none-match": "*", "x-amz-checksum-sha256": checksum };
  return { uploadUrl, objectKey: registration.data.objectKey as string, uploadHeaders, checksum };
}

async function main() {
  const id = randomUUID().slice(0, 8);
  const user = await db.user.create({ data: { email: `upload-e2e-${id}@example.test`, username: `e2e-${id}`, displayName: "Upload E2E", role: "PRODUCER", producerStatus: "APPROVED", legalName: "Upload E2E", onboardingComplete: true } });
  const cookieName = `${base.startsWith("https:") ? "__Secure-" : ""}next-auth.session-token`;
  headers = { Cookie: `${cookieName}=${await encode({ token: { email: user.email, name: user.displayName, sub: user.id, id: user.id, role: user.role, username: user.username, onboardingComplete: true }, secret: NEXTAUTH_SECRET! })}` };
  const sessionIds: string[] = [];
  let listingId: string | undefined;
  try {
    let sessionId = "";
    await step("an approved producer opens an upload session", async () => {
      const created = await call("/api/upload-sessions");
      assert.equal(created.status, 201, JSON.stringify(created.data));
      sessionId = created.data.sessionId as string;
      sessionIds.push(sessionId);
    });

    const preview = new Uint8Array(4096).map((_, index) => index % 251);
    await step("bucket CORS allows browser uploads from the site", async () => {
      const { uploadUrl } = await uploadSingle(sessionId, "PREVIEW", preview, "audio/mpeg");
      const preflight = await fetch(uploadUrl, { method: "OPTIONS", headers: { Origin: corsOrigin, "Access-Control-Request-Method": "PUT", "Access-Control-Request-Headers": "content-type,if-none-match,x-amz-checksum-sha256,x-amz-server-side-encryption" } });
      assert.equal(preflight.status, 200, `S3 rejected the CORS preflight for ${corsOrigin}; apply infra/s3-cors.json with this origin`);
      assert.equal(preflight.headers.get("access-control-allow-origin"), corsOrigin);
    });

    await step("S3 rejects a body that does not match the signed checksum", async () => {
      const { uploadUrl, uploadHeaders } = await uploadSingle(sessionId, "PREVIEW", preview, "audio/mpeg");
      const tampered = new Uint8Array(preview.length).fill(1);
      assert.ok((await put(uploadUrl, tampered, uploadHeaders)).status >= 400);
    });

    await step("a small file uploads once, cannot be overwritten, and completes", async () => {
      const { uploadUrl, uploadHeaders, objectKey } = await uploadSingle(sessionId, "PREVIEW", preview, "audio/mpeg");
      assert.equal((await put(uploadUrl, preview, uploadHeaders)).status, 200);
      assert.equal((await put(uploadUrl, preview, uploadHeaders)).status, 412, "reusing the URL must not overwrite");
      const completed = await call(`/api/upload-sessions/${sessionId}/files/PREVIEW/complete`, { json: { objectKey } });
      assert.equal(completed.status, 200, JSON.stringify(completed.data));
    });

    const master = new Uint8Array(2 * PART_SIZE + 1024 * 1024).map((_, index) => (index * 7) % 256);
    await step("a large file uploads in checksummed parts, resumes and completes", async () => {
      const registration = await call(`/api/upload-sessions/${sessionId}/files`, { json: { assetType: "MP3", fileName: "master.mp3", contentType: "audio/mpeg", sizeBytes: master.length } });
      assert.equal(registration.data.mode, "multipart", JSON.stringify(registration.data));
      const objectKey = registration.data.objectKey as string;
      const sendPart = async (partNumber: number) => {
        const part = master.subarray((partNumber - 1) * PART_SIZE, Math.min(partNumber * PART_SIZE, master.length));
        const signed = await call(`/api/upload-sessions/${sessionId}/files/MP3/parts`, { json: { objectKey, partNumber, checksum: sha(part) } });
        assert.equal(signed.status, 200, JSON.stringify(signed.data));
        assert.equal((await put(signed.data.url as string, part, { "x-amz-checksum-sha256": sha(part) })).status, 200);
      };
      await sendPart(1);
      await sendPart(2);
      const early = await call(`/api/upload-sessions/${sessionId}/files/MP3/complete`, { json: { objectKey } });
      assert.equal(early.status, 409, "completing with a missing part must fail");
      const state = await call(`/api/upload-sessions/${sessionId}`, { method: "GET" });
      const mp3 = (state.data.files as { slot: string; uploadedParts: { partNumber: number }[] }[]).find((file) => file.slot === "MP3");
      assert.deepEqual(mp3?.uploadedParts.map((part) => part.partNumber).sort(), [1, 2], "the session reports finished parts for resuming");
      await sendPart(3);
      const completed = await call(`/api/upload-sessions/${sessionId}/files/MP3/complete`, { json: { objectKey } });
      assert.equal(completed.status, 200, JSON.stringify(completed.data));
    });

    await step("artwork is checked and staged", async () => {
      const boundary = `----e2e${id}`;
      const body = Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="cover.png"\r\nContent-Type: image/png\r\n\r\n`), PNG, Buffer.from(`\r\n--${boundary}--\r\n`)]);
      const uploaded = await call(`/api/upload-sessions/${sessionId}/cover`, { body, extraHeaders: { "Content-Type": `multipart/form-data; boundary=${boundary}`, "Content-Length": String(body.length) } });
      assert.equal(uploaded.status, 201, JSON.stringify(uploaded.data));
    });

    const fields = { kind: "BEAT", title: `E2E ${id}`, genre: "Trap", mood: "Dark", bpm: 140, musicalKey: "Cm", tags: ["e2e"], instruments: "Synth", aiDisclosure: "NONE", sampleDisclosure: "NO_SAMPLES", rightsWarranty: true, basicPrice: 999, slots: ["PREVIEW", "MP3"] };
    await step("publishing copies files to permanent keys and creates the listing", async () => {
      const published = await call("/api/listings", { json: { ...fields, sessionId } });
      assert.equal(published.status, 201, JSON.stringify(published.data));
      listingId = published.data.id as string;
      const listing = await db.listing.findUniqueOrThrow({ where: { id: listingId }, include: { assets: true } });
      assert.deepEqual(listing.assets.map((asset) => asset.objectKey).sort(), [permanentAssetKey("MP3", user.id, sessionId), permanentAssetKey("PREVIEW", user.id, sessionId)].sort());
      assert.ok(listing.coverArt?.endsWith(permanentCoverKey(user.id, sessionId, "image/png")));
      for (const asset of listing.assets) assert.ok(await exists(asset.objectKey), `${asset.objectKey} exists`);
      assert.equal((await db.uploadSession.findUniqueOrThrow({ where: { id: sessionId } })).status, "PUBLISHED");
    });

    await step("a repeated publish returns the same listing", async () => {
      const again = await call("/api/listings", { json: { ...fields, sessionId } });
      assert.equal(again.status, 200);
      assert.equal(again.data.id, listingId);
      assert.equal(await db.listing.count({ where: { producerId: user.id } }), 1);
    });

    await step("staging files are removed after publishing", async () => {
      for (let attempt = 0; attempt < 30 && (await stagingKeys(sessionId)).length; attempt += 1) await new Promise((resolve) => setTimeout(resolve, 1000));
      assert.deepEqual(await stagingKeys(sessionId), []);
    });

    await step("an abandoned session's staging files and unpublished copies are cleaned up", async () => {
      const created = await call("/api/upload-sessions");
      const abandoned = created.data.sessionId as string;
      sessionIds.push(abandoned);
      const { uploadUrl, uploadHeaders, objectKey } = await uploadSingle(abandoned, "PREVIEW", preview, "audio/mpeg");
      assert.equal((await put(uploadUrl, preview, uploadHeaders)).status, 200);
      await call(`/api/upload-sessions/${abandoned}/files/PREVIEW/complete`, { json: { objectKey } });
      const orphanCopy = permanentAssetKey("PREVIEW", user.id, abandoned);
      await s3.send(new PutObjectCommand({ Bucket: bucket, Key: orphanCopy, Body: preview, ServerSideEncryption: "AES256" }));
      await db.uploadSession.update({ where: { id: abandoned }, data: { expiresAt: new Date(Date.now() - 1000) } });
      const expired = await call("/api/listings", { json: { ...fields, sessionId: abandoned } });
      assert.equal(expired.status, 410, "an expired session cannot be published");
      await cleanupUploadSessions({ store: sessionCleanupStore(db), storage: stagingStorage(s3, bucket!) });
      assert.equal((await db.uploadSession.findUniqueOrThrow({ where: { id: abandoned } })).status, "EXPIRED");
      assert.deepEqual(await stagingKeys(abandoned), []);
      assert.equal(await exists(orphanCopy), false, "the unpublished permanent copy is deleted");
      assert.ok(await exists(permanentAssetKey("MP3", user.id, sessionId)), "the published listing keeps its files");
    });
  } finally {
    const keys = sessionIds.flatMap((sessionId) => [
      ...(["PREVIEW", "MP3", "WAV", "STEMS", "PACK"] as const).map((slot) => permanentAssetKey(slot, user.id, sessionId)),
      ...(["image/jpeg", "image/png", "image/webp"] as const).map((type) => permanentCoverKey(user.id, sessionId, type)),
    ]);
    for (const sessionId of sessionIds) await stagingStorage(s3, bucket!).clearPrefix(stagingPrefix(sessionId)).catch(() => undefined);
    await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true } })).catch(() => undefined);
    if (listingId) await db.listing.delete({ where: { id: listingId } }).catch(() => undefined);
    await db.user.delete({ where: { id: user.id } }).catch(() => undefined);
  }
}

main().finally(() => db.$disconnect()).catch((error) => { console.error(error); process.exitCode = 1; });
