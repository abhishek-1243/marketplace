import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { publishListing, resumePoint, uploadAudio } from "./upload-client";
import { PART_SIZE } from "./upload-session";

type Put = { url: string; size: number; headers: Record<string, string> };

function installFakes({ failFirstPut = false, apiResponses = {} as Record<string, { status: number; body: unknown }[]> } = {}) {
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  const puts: Put[] = [];
  let failed = !failFirstPut;
  globalThis.fetch = (async (path: string, init: RequestInit) => {
    const body = typeof init.body === "string" ? JSON.parse(init.body) : {};
    calls.push({ path, body });
    const queued = apiResponses[path]?.shift();
    if (queued) return new Response(JSON.stringify(queued.body), { status: queued.status });
    if (path.endsWith("/files")) {
      return Response.json(body.checksum ? { mode: "single", objectKey: "staged-single", uploadUrl: "https://s3/single" } : { mode: "multipart", objectKey: "staged-multi", partCount: Math.ceil(Number(body.sizeBytes) / PART_SIZE) });
    }
    if (path.endsWith("/parts")) return Response.json({ url: `https://s3/part-${body.partNumber}` });
    return Response.json({ ok: true, id: "listing-1" });
  }) as typeof fetch;
  class FakeXhr {
    status = 0;
    upload: { onprogress?: (event: { loaded: number }) => void } = {};
    onload?: () => void;
    onerror?: () => void;
    onabort?: () => void;
    private url = "";
    private headers: Record<string, string> = {};
    open(_method: string, url: string) { this.url = url; }
    setRequestHeader(name: string, value: string) { this.headers[name] = value; }
    abort() { this.onabort?.(); }
    send(body: Blob) {
      setImmediate(() => {
        if (!failed) { failed = true; this.onerror?.(); return; }
        puts.push({ url: this.url, size: body.size, headers: this.headers });
        this.upload.onprogress?.({ loaded: body.size });
        this.status = 200;
        this.onload?.();
      });
    }
  }
  (globalThis as unknown as { XMLHttpRequest: unknown }).XMLHttpRequest = FakeXhr;
  return { calls, puts };
}

const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("base64");

test("small files upload once with a signed SHA-256 and are then completed", async () => {
  const { calls, puts } = installFakes();
  const bytes = new Uint8Array(1024).fill(7);
  const progress: number[] = [];
  await uploadAudio({ sessionId: "s1", slot: "PREVIEW", file: new File([bytes], "demo.mp3"), signal: new AbortController().signal, onProgress: (value) => progress.push(value) });
  assert.equal(puts.length, 1);
  assert.equal(puts[0].headers["x-amz-checksum-sha256"], sha(bytes));
  assert.equal(puts[0].headers["if-none-match"], "*");
  assert.deepEqual(calls.at(-1), { path: "/api/upload-sessions/s1/files/PREVIEW/complete", body: { objectKey: "staged-single" } });
  assert.equal(progress.at(-1), 1);
});

test("large files upload in parts, retry only the failed part, then complete", async () => {
  const { calls, puts } = installFakes({ failFirstPut: true });
  const size = 2 * PART_SIZE + 1234;
  const bytes = new Uint8Array(size);
  bytes[size - 1] = 9;
  await uploadAudio({ sessionId: "s1", slot: "WAV", file: new File([bytes], "master.wav"), signal: new AbortController().signal, onProgress: () => undefined });
  assert.equal(calls.filter((call) => call.path.endsWith("/files")).length, 1, "registers the file once");
  assert.deepEqual(puts.map((put) => put.size).sort((a, b) => a - b), [1234, PART_SIZE, PART_SIZE]);
  assert.equal(calls.filter((call) => call.path.endsWith("/parts")).length, 4, "one extra part URL for the retried part");
  const last = puts.find((put) => put.size === 1234)!;
  assert.equal(last.headers["x-amz-checksum-sha256"], sha(bytes.subarray(2 * PART_SIZE)));
  assert.equal(calls.at(-1)?.path, "/api/upload-sessions/s1/files/WAV/complete");
});

test("resuming skips parts S3 already holds and re-sends parts that differ", async () => {
  const { calls, puts } = installFakes();
  const size = 2 * PART_SIZE + 10;
  const bytes = new Uint8Array(size).fill(3);
  const resume = { objectKey: "staged-multi", parts: [
    { partNumber: 1, sizeBytes: PART_SIZE, checksum: sha(bytes.subarray(0, PART_SIZE)) },
    { partNumber: 2, sizeBytes: PART_SIZE, checksum: "stale-checksum-from-a-different-file" },
  ] };
  await uploadAudio({ sessionId: "s1", slot: "STEMS", file: new File([bytes], "stems.zip"), resume, signal: new AbortController().signal, onProgress: () => undefined });
  assert.equal(calls.filter((call) => call.path.endsWith("/files")).length, 0, "no new registration");
  assert.deepEqual(calls.filter((call) => call.path.endsWith("/parts")).map((call) => call.body.partNumber).sort(), [2, 3]);
  assert.deepEqual(puts.map((put) => put.size).sort((a, b) => a - b), [10, PART_SIZE]);
  assert.deepEqual(calls.at(-1), { path: "/api/upload-sessions/s1/files/STEMS/complete", body: { objectKey: "staged-multi" } });
});

test("a resume point is offered only for the same unfinished large file", () => {
  const remote = { slot: "WAV", fileName: "master.wav", sizeBytes: 3 * PART_SIZE, objectKey: "k", completed: false, uploadedParts: [], previewUrl: null };
  const file = new File([new Uint8Array(3 * PART_SIZE)], "master.wav");
  assert.deepEqual(resumePoint(remote, file), { objectKey: "k", parts: [] });
  assert.equal(resumePoint({ ...remote, completed: true }, file), undefined);
  assert.equal(resumePoint({ ...remote, uploadedParts: null }, file), undefined);
  assert.equal(resumePoint({ ...remote, fileName: "other.wav" }, file), undefined);
  assert.equal(resumePoint({ ...remote, sizeBytes: 1 }, file), undefined);
});

test("publishing retries while another attempt holds the session and returns its listing", async () => {
  const { calls } = installFakes({ apiResponses: { "/api/listings": [{ status: 409, body: { error: "Publishing is already in progress.", retry: true } }] } });
  const listing = await publishListing("s1", { title: "Night Drive" });
  assert.equal(listing.id, "listing-1");
  assert.equal(calls.filter((call) => call.path === "/api/listings").length, 2);
  assert.equal(calls[0].body.sessionId, "s1");
});

test("publishing does not retry a validation error", async () => {
  installFakes({ apiResponses: { "/api/listings": [{ status: 400, body: { error: "Set a Premium price for the WAV master" } }] } });
  await assert.rejects(publishListing("s1", {}), /Premium price/);
});

test("cancelling stops an upload without retries", async () => {
  installFakes();
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(uploadAudio({ sessionId: "s1", slot: "MP3", file: new File([new Uint8Array(10)], "a.mp3"), signal: controller.signal, onProgress: () => undefined }), { name: "AbortError" });
});
