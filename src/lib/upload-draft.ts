import { isSessionId } from "./upload-session";
import type { UploadForm } from "./upload-form";

const STORAGE_KEY = "soundfuel-upload-draft";
const OPTIONAL_NUMBERS = new Set(["bpm", "sampleCount"]);

// The draft holds private rights evidence. The tab can outlive a sign-in, so a draft is only restored for its owner.
export type UploadDraft = { ownerId: string; sessionId: string | null; form: UploadForm };

export function parseUploadDraft(raw: string | null, defaults: UploadForm, ownerId: string): UploadDraft | null {
  let saved: unknown;
  try {
    saved = raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
  if (!saved || typeof saved !== "object") return null;
  const { ownerId: savedOwner, sessionId, form } = saved as { ownerId?: unknown; sessionId?: unknown; form?: unknown };
  if (!ownerId || savedOwner !== ownerId) return null;
  const values = form && typeof form === "object" ? (form as Record<string, unknown>) : {};
  const restored = { ...defaults } as Record<string, unknown>;
  for (const [name, fallback] of Object.entries(defaults)) {
    const value = values[name];
    const valid = OPTIONAL_NUMBERS.has(name) ? value === "" || (typeof value === "number" && Number.isFinite(value)) : typeof value === typeof fallback;
    if (valid) restored[name] = value;
  }
  if (restored.kind !== "BEAT" && restored.kind !== "SOUND_PACK") restored.kind = defaults.kind;
  return { ownerId, sessionId: isSessionId(sessionId) ? sessionId : null, form: restored as UploadForm };
}

/** Restores the signed-in producer's draft; another account's draft is discarded. */
export function loadUploadDraft(defaults: UploadForm, ownerId: string) {
  try {
    const draft = parseUploadDraft(window.sessionStorage.getItem(STORAGE_KEY), defaults, ownerId);
    if (!draft) window.sessionStorage.removeItem(STORAGE_KEY);
    return draft;
  } catch {
    return null;
  }
}

export function saveUploadDraft(draft: UploadDraft) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    return;
  }
}

export function clearUploadDraft() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}
