import { NextRequest } from "next/server";

export function requestMetadata(req: NextRequest) {
  return {
    ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: req.headers.get("user-agent"),
  };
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
