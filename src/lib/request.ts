import { NextRequest } from "next/server";

/**
 * The client address as seen by our own edge. Railway's proxy sets X-Real-IP from the TCP peer. Otherwise only the
 * right-most X-Forwarded-For hop was added by the proxy in front of us; earlier entries are whatever the client sent.
 */
export function clientIp(headers: Headers) {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  return headers.get("x-forwarded-for")?.split(",").map((hop) => hop.trim()).filter(Boolean).at(-1) ?? null;
}

export function requestMetadata(req: NextRequest) {
  return { ip: clientIp(req.headers), userAgent: req.headers.get("user-agent") };
}

export function isSameOrigin(headers: Headers, expectedOrigin: string) {
  const origin = headers.get("origin");
  if (!origin) {
    // Without Origin, rely on Fetch Metadata; browsers always send it on cross-site requests.
    const site = headers.get("sec-fetch-site");
    return site === "same-origin" || site === "none";
  }
  try {
    return new URL(origin).origin === new URL(expectedOrigin).origin;
  } catch {
    return false;
  }
}

export function sameOrigin(req: NextRequest) {
  return isSameOrigin(req.headers, process.env.APP_URL || req.nextUrl.origin);
}

export const MAX_JSON_BYTES = 64 * 1024;

export async function readText(req: Request, maxBytes: number): Promise<string | null> {
  if (Number(req.headers.get("content-length")) > maxBytes) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function readJson(req: Request, maxBytes = MAX_JSON_BYTES): Promise<unknown> {
  const text = await readText(req, maxBytes).catch(() => null);
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
