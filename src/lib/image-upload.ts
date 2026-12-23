import { NextRequest, NextResponse } from "next/server";
import { detectImageType, imageDimensions, MAX_IMAGE_SIDE, withinImageLimits } from "@/lib/image-type";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function readImageUpload(req: NextRequest) {
  const declaredSize = Number(req.headers.get("content-length"));
  if (!declaredSize) return NextResponse.json({ error: "Upload size is required" }, { status: 411 });
  if (declaredSize > MAX_IMAGE_BYTES + 64 * 1024) return NextResponse.json({ error: "Image must be 5MB or smaller" }, { status: 413 });

  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file provided" }, { status: 400 });
  if (!ALLOWED_TYPES.has(file.type)) return NextResponse.json({ error: "Use JPG, PNG or WebP" }, { status: 400 });
  if (file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "Image must be 5MB or smaller" }, { status: 400 });

  const body = Buffer.from(await file.arrayBuffer());
  // Store with the detected type so a mislabelled file (e.g. HTML or SVG) is never served as declared.
  const contentType = detectImageType(body);
  if (!contentType) return NextResponse.json({ error: "Use JPG, PNG or WebP" }, { status: 400 });
  if (!withinImageLimits(imageDimensions(body))) return NextResponse.json({ error: `Image must be at most ${MAX_IMAGE_SIDE} × ${MAX_IMAGE_SIDE} pixels` }, { status: 400 });
  return { body, contentType };
}
