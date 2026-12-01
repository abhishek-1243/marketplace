import { isSessionId } from "./upload-session";
import type { UploadForm } from "./upload-form";

const STORAGE_KEY = "soundfuel-upload-draft";
const OPTIONAL_NUMBERS = new Set(["bpm", "sampleCount"]);

export type UploadDraft = { sessionId: string | null; form: UploadForm };

export function parseUploadDraft(raw: string | null, defaults: UploadForm): UploadDraft | null {
  let saved: unknown;
  try {
    saved = raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
  if (!saved || typeof saved !== "object") return null;
  const { sessionId, form } = saved as { sessionId?: unknown; form?: unknown };
  const values = form && typeof form === "object" ? (form as Record<string, unknown>) : {};
  const restored = { ...defaults } as Record<string, unknown>;
  for (const [name, fallback] of Object.entries(defaults)) {
    const value = values[name];
    const valid = OPTIONAL_NUMBERS.has(name) ? value === "" || (typeof value === "number" && Number.isFinite(value)) : typeof value === typeof fallback;
    if (valid) restored[name] = value;
  }
  if (restored.kind !== "BEAT" && restored.kind !== "SOUND_PACK") restored.kind = defaults.kind;
  return { sessionId: isSessionId(sessionId) ? sessionId : null, form: restored as UploadForm };
}

export function loadUploadDraft(defaults: UploadForm) {
  try {
    return parseUploadDraft(window.sessionStorage.getItem(STORAGE_KEY), defaults);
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
