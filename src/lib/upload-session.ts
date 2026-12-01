import { MAX_ASSET_BYTES, MAX_PREVIEW_BYTES } from "./catalog-policy";

const MIB = 1024 * 1024;
const HOUR = 60 * 60 * 1000;

export const SESSION_TTL_MS = 23 * HOUR;
export const FINALIZE_LEASE_MS = 5 * 60 * 1000;
export const STALE_FINALIZING_MS = HOUR;
export const MAX_OPEN_SESSIONS = 10;
export const PART_SIZE = 16 * MIB;
export const MULTIPART_THRESHOLD = 2 * PART_SIZE;
export const MAX_COVER_BYTES = 5 * MIB;
export const STAGING_ROOT = "beats/staging/";
export const SHA256_BASE64 = /^[A-Za-z0-9+/]{43}=$/;

export type AudioSlot = "PREVIEW" | "MP3" | "WAV" | "STEMS" | "PACK";
export type CoverType = "image/jpeg" | "image/png" | "image/webp";

const AUDIO_EXTENSIONS: Record<AudioSlot, string> = { PREVIEW: "mp3", MP3: "mp3", WAV: "wav", STEMS: "zip", PACK: "zip" };
const COVER_EXTENSIONS: Record<CoverType, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SAFE_SEGMENT = /^[A-Za-z0-9_-]+$/;

export const isSessionId = (value: unknown): value is string => typeof value === "string" && SESSION_ID.test(value);

function segment(value: string) {
  if (!SAFE_SEGMENT.test(value)) throw new Error("Unsafe key segment");
  return value;
}

export function stagingPrefix(sessionId: string) {
  if (!isSessionId(sessionId)) throw new Error("Invalid upload session id");
  return `${STAGING_ROOT}${sessionId}/`;
}

export function stagingKey(sessionId: string, slot: AudioSlot | "COVER", nonce: string) {
  return `${stagingPrefix(sessionId)}${slot.toLowerCase()}-${segment(nonce)}`;
}

export function permanentAssetKey(slot: AudioSlot, producerId: string, sessionId: string) {
  if (!isSessionId(sessionId)) throw new Error("Invalid upload session id");
  return `beats/${slot.toLowerCase()}/${segment(producerId)}/${sessionId}.${AUDIO_EXTENSIONS[slot]}`;
}

export function permanentCoverKey(producerId: string, sessionId: string, contentType: CoverType) {
  if (!isSessionId(sessionId)) throw new Error("Invalid upload session id");
  return `profile/${segment(producerId)}/${sessionId}-cover.${COVER_EXTENSIONS[contentType]}`;
}

export function permanentKeysForSession(producerId: string, sessionId: string) {
  return {
    assets: (Object.keys(AUDIO_EXTENSIONS) as AudioSlot[]).map((slot) => permanentAssetKey(slot, producerId, sessionId)),
    covers: (Object.keys(COVER_EXTENSIONS) as CoverType[]).map((type) => permanentCoverKey(producerId, sessionId, type)),
  };
}

export const maxSlotBytes = (slot: AudioSlot) => (slot === "PREVIEW" ? MAX_PREVIEW_BYTES : MAX_ASSET_BYTES);
export const usesMultipart = (sizeBytes: number) => sizeBytes > MULTIPART_THRESHOLD;
export const partCount = (sizeBytes: number) => Math.ceil(sizeBytes / PART_SIZE);

export function partLength(sizeBytes: number, partNumber: number) {
  if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > partCount(sizeBytes)) throw new Error("Part number out of range");
  return Math.min(PART_SIZE, sizeBytes - (partNumber - 1) * PART_SIZE);
}

export function expectedParts(sizeBytes: number) {
  return Array.from({ length: partCount(sizeBytes) }, (_, index) => ({ partNumber: index + 1, sizeBytes: partLength(sizeBytes, index + 1) }));
}

export const publishSlots = (kind: string): AudioSlot[] => (kind === "SOUND_PACK" ? ["PREVIEW", "PACK"] : ["PREVIEW", "MP3", "WAV", "STEMS"]);
