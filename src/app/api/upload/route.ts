import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createObjectKey, publicMediaUrl, uploadObject, storageConfigured } from "@/lib/storage";
import { env } from "@/lib/env";
import { sameOrigin } from "@/lib/request";
import { rateLimited } from "@/lib/rate-limit";
import { detectImageType } from "@/lib/image-type";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_SIZE = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limited = rateLimited(`image-upload:${session.user.id}`, 20, 60 * 60 * 1000);
  if (limited) return limited;
  if (!storageConfigured || !env.AWS_CLOUDFRONT_URL) return NextResponse.json({ error: "Artwork uploads are not configured yet" }, { status: 503 });
  const declaredSize = Number(req.headers.get("content-length"));
  if (!declaredSize) return NextResponse.json({ error: "Upload size is required" }, { status: 411 });
  if (declaredSize > MAX_SIZE + 64 * 1024) return NextResponse.json({ error: "Image must be 5MB or smaller" }, { status: 413 });

  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file provided" }, { status: 400 });
  if (!ALLOWED_TYPES.has(file.type)) return NextResponse.json({ error: "Use JPG, PNG or WebP" }, { status: 400 });
  if (file.size > MAX_SIZE) return NextResponse.json({ error: "Image must be 5MB or smaller" }, { status: 400 });

  const body = Buffer.from(await file.arrayBuffer());
  // Store with the detected type so a mislabelled file (e.g. HTML or SVG) is never served as declared.
  const contentType = detectImageType(body);
  if (!contentType) return NextResponse.json({ error: "Use JPG, PNG or WebP" }, { status: 400 });
  const objectKey = createObjectKey(session.user.id, "profile", `image.${EXTENSIONS[contentType]}`);
  await uploadObject(objectKey, body, contentType);
  return NextResponse.json({ url: publicMediaUrl(objectKey) }, { status: 201 });
}
