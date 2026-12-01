import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createPresignedDownload, listUploadedParts } from "@/lib/storage";
import { approvedProducer, requireOpenSession, sessionErrors } from "@/lib/upload-session-server";

export async function GET(req: NextRequest, context: { params: Promise<{ sessionId: string }> }) {
  const producerId = await approvedProducer(req, "upload-session-read", 240);
  if (producerId instanceof NextResponse) return producerId;
  const { sessionId } = await context.params;
  return sessionErrors(async () => {
    await requireOpenSession(sessionId, producerId);
    const session = await prisma.uploadSession.findUniqueOrThrow({ where: { id: sessionId }, select: { expiresAt: true, files: true } });
    const files = await Promise.all(session.files.map(async (file) => {
      const interrupted = file.multipartUploadId && !file.completedAt;
      const parts = interrupted ? await listUploadedParts(file.objectKey, file.multipartUploadId!).catch(() => null) : null;
      return {
        slot: file.slot, fileName: file.fileName, sizeBytes: file.sizeBytes, objectKey: file.objectKey, completed: Boolean(file.completedAt),
        uploadedParts: parts?.map((part) => ({ partNumber: part.PartNumber ?? 0, sizeBytes: part.Size ?? 0, checksum: part.ChecksumSHA256 ?? "" })) ?? null,
        previewUrl: file.completedAt && (file.slot === "PREVIEW" || file.slot === "COVER") ? await createPresignedDownload(file.objectKey) : null,
      };
    }));
    return NextResponse.json({ sessionId, expiresAt: session.expiresAt, files }, { headers: { "Cache-Control": "private, no-store" } });
  });
}
