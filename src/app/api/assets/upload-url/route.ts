import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createObjectKey, createPresignedUpload, storageConfigured } from "@/lib/storage";
import { readJson, sameOrigin } from "@/lib/request";
import { rateLimited } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { uploadSchema } from "@/lib/upload-schema";
import { PRODUCER_CATALOG_LIMIT } from "@/lib/catalog-policy";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "PRODUCER") {
    return NextResponse.json({ error: "Producer account required" }, { status: 403 });
  }
  const limited = rateLimited(`asset-upload:${session.user.id}`, 40, 60 * 60 * 1000);
  if (limited) return limited;
  const producer = await prisma.user.findUnique({ where: { id: session.user.id }, select: { producerStatus: true, _count: { select: { listings: true } } } });
  if (producer?.producerStatus !== "APPROVED") return NextResponse.json({ error: "Producer approval is required before uploading" }, { status: 403 });
  if (producer._count.listings >= PRODUCER_CATALOG_LIMIT) return NextResponse.json({ error: "Catalog limit reached" }, { status: 409 });
  if (!storageConfigured) return NextResponse.json({ error: "Media uploads are not configured yet" }, { status: 503 });
  const parsed = uploadSchema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: "Unsupported file" }, { status: 400 });
  const objectKey = createObjectKey(session.user.id, `beats/${parsed.data.assetType.toLowerCase()}`, parsed.data.fileName);
  const uploadUrl = await createPresignedUpload(objectKey, parsed.data.contentType, parsed.data.sizeBytes);
  return NextResponse.json({ uploadUrl, objectKey });
}
