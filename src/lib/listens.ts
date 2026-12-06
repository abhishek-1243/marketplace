import { createHmac } from "node:crypto";

export const LISTEN_RETENTION_DAYS = 3;

/** Signed-in listeners are keyed by account; guests by a keyed hash, so no IP address or user agent is stored. */
export function listenerKey({ userId, ip, userAgent }: { userId?: string | null; ip?: string | null; userAgent?: string | null }, secret: string) {
  if (userId) return `u:${userId}`;
  return `g:${createHmac("sha256", secret).update(`${ip ?? ""}\n${userAgent ?? ""}`).digest("base64url").slice(0, 32)}`;
}

export const listenDay = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

export const listenRetentionCutoff = (now = new Date()) => new Date(listenDay(now).getTime() - LISTEN_RETENTION_DAYS * 86_400_000);
