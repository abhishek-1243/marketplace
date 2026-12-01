import { PART_SIZE, partCount, usesMultipart, type AudioSlot } from "./upload-session";

const PART_CONCURRENCY = 4;
const RETRIES = 4;

export class UploadRequestError extends Error {
  constructor(message: string, readonly status: number, readonly retryable: boolean) {
    super(message);
  }
}

const aborted = () => new DOMException("Upload cancelled", "AbortError");
const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError";

function wait(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => { clearTimeout(timer); reject(aborted()); }, { once: true });
  });
}

async function withRetry<T>(run: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if (signal?.aborted || isAbort(error)) throw aborted();
      if (attempt >= RETRIES || !(error instanceof UploadRequestError && error.retryable)) throw error;
      await wait(1000 * 2 ** attempt, signal);
    }
  }
}

async function api<T>(path: string, { json, body, signal, method = "POST" }: { json?: unknown; body?: BodyInit; signal?: AbortSignal; method?: string } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method, signal,
      headers: json === undefined ? undefined : { "Content-Type": "application/json" },
      body: json === undefined ? body : JSON.stringify(json),
    });
  } catch {
    if (signal?.aborted) throw aborted();
    throw new UploadRequestError("Your connection dropped. Retrying…", 0, true);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new UploadRequestError(data.error || "Upload failed", response.status, response.status === 429 || response.status >= 500 || data.retry === true);
  return data as T;
}

async function sha256(blob: Blob) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()));
  let binary = "";
  for (const byte of digest) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function put(url: string, body: Blob, headers: Record<string, string>, onProgress: (bytes: number) => void, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(aborted());
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
    request.upload.onprogress = (event) => onProgress(event.loaded);
    request.onload = () => request.status >= 200 && request.status < 300
      ? resolve()
      : reject(new UploadRequestError("Upload to storage failed", request.status, request.status === 0 || request.status === 403 || request.status >= 500));
    request.onerror = () => reject(new UploadRequestError("Your connection dropped. Retrying…", 0, true));
    request.onabort = () => reject(aborted());
    signal?.addEventListener("abort", () => request.abort(), { once: true });
    request.send(body);
  });
}

export const isUploadCancelled = isAbort;

export type UploadedPart = { partNumber: number; sizeBytes: number; checksum: string };
export type RemoteFile = {
  slot: string; fileName: string; sizeBytes: number; objectKey: string; completed: boolean;
  uploadedParts: UploadedPart[] | null; previewUrl: string | null;
};
export type ResumePoint = { objectKey: string; parts: UploadedPart[] };

export async function createUploadSession() {
  return withRetry(() => api<{ sessionId: string }>("/api/upload-sessions"));
}

export async function fetchUploadSession(sessionId: string) {
  return withRetry(() => api<{ sessionId: string; expiresAt: string; files: RemoteFile[] }>(`/api/upload-sessions/${sessionId}`, { method: "GET" }));
}

export function resumePoint(remote: RemoteFile | undefined, file: File): ResumePoint | undefined {
  if (!remote || remote.completed || !remote.uploadedParts || remote.fileName !== file.name.slice(-180) || remote.sizeBytes !== file.size || !usesMultipart(file.size)) return undefined;
  return { objectKey: remote.objectKey, parts: remote.uploadedParts };
}

export async function uploadAudio({ sessionId, slot, file, onProgress, signal, resume }: {
  sessionId: string; slot: AudioSlot; file: File; onProgress: (fraction: number) => void; signal: AbortSignal; resume?: ResumePoint;
}) {
  const contentType = slot === "PACK" || slot === "STEMS" ? "application/zip" : slot === "WAV" ? "audio/wav" : "audio/mpeg";
  const base = `/api/upload-sessions/${sessionId}/files`;
  const register = (checksum?: string) => api<{ mode: "single" | "multipart"; objectKey: string; uploadUrl?: string; partCount?: number }>(base, {
    json: { assetType: slot, fileName: file.name.slice(-180), contentType, sizeBytes: file.size, checksum }, signal,
  });
  let objectKey: string;
  if (!usesMultipart(file.size)) {
    const checksum = await sha256(file);
    objectKey = await withRetry(async () => {
      const registration = await register(checksum);
      await put(registration.uploadUrl!, file, { "Content-Type": contentType, "x-amz-server-side-encryption": "AES256", "if-none-match": "*", "x-amz-checksum-sha256": checksum }, (bytes) => onProgress(bytes / file.size), signal);
      return registration.objectKey;
    }, signal);
  } else {
    objectKey = resume?.objectKey ?? (await withRetry(() => register(), signal)).objectKey;
    const parts = partCount(file.size);
    const uploaded = new Map((resume?.parts ?? []).map((part) => [part.partNumber, part]));
    const loaded = new Array<number>(parts).fill(0);
    const report = () => onProgress(loaded.reduce((total, bytes) => total + bytes, 0) / file.size);
    let next = 1;
    const worker = async () => {
      while (next <= parts) {
        const partNumber = next++;
        const blob = file.slice((partNumber - 1) * PART_SIZE, Math.min(partNumber * PART_SIZE, file.size));
        const checksum = await sha256(blob);
        const existing = uploaded.get(partNumber);
        if (existing?.checksum === checksum && existing.sizeBytes === blob.size) {
          loaded[partNumber - 1] = blob.size;
          report();
          continue;
        }
        await withRetry(async () => {
          const { url } = await api<{ url: string }>(`${base}/${slot}/parts`, { json: { objectKey, partNumber, checksum }, signal });
          await put(url, blob, { "x-amz-checksum-sha256": checksum }, (bytes) => { loaded[partNumber - 1] = bytes; report(); }, signal);
        }, signal);
        loaded[partNumber - 1] = blob.size;
        report();
      }
    };
    await Promise.all(Array.from({ length: Math.min(PART_CONCURRENCY, parts) }, worker));
  }
  await withRetry(() => api(`${base}/${slot}/complete`, { json: { objectKey }, signal }), signal);
  onProgress(1);
}

export async function uploadCover({ sessionId, file, signal }: { sessionId: string; file: File; signal: AbortSignal }) {
  const body = new FormData();
  body.append("file", file);
  await withRetry(() => api(`/api/upload-sessions/${sessionId}/cover`, { body, signal }), signal);
}

export async function publishListing(sessionId: string, fields: Record<string, unknown>) {
  return withRetry(() => api<{ id: string }>("/api/listings", { json: { ...fields, sessionId } }));
}
