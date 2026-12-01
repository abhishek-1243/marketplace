import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createObjectKey, publicMediaUrl, uploadObject, storageConfigured } from "@/lib/storage";
import { env } from "@/lib/env";
import { sameOrigin } from "@/lib/request";
import { rateLimited } from "@/lib/rate-limit";
import { readImageUpload } from "@/lib/image-upload";

const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limited = rateLimited(`image-upload:${session.user.id}`, 20, 60 * 60 * 1000);
  if (limited) return limited;
  if (!storageConfigured || !env.AWS_CLOUDFRONT_URL) return NextResponse.json({ error: "Artwork uploads are not configured yet" }, { status: 503 });

  const image = await readImageUpload(req);
  if (image instanceof NextResponse) return image;
  const objectKey = createObjectKey(session.user.id, "profile", `image.${EXTENSIONS[image.contentType]}`);
  await uploadObject(objectKey, image.body, image.contentType);
  return NextResponse.json({ url: publicMediaUrl(objectKey) }, { status: 201 });
}
