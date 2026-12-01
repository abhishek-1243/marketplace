import { randomUUID } from "crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { readJson } from "@/lib/request";
import { abortMultipartUpload, createPresignedUpload, startMultipartUpload } from "@/lib/storage";
import { uploadSchema } from "@/lib/upload-schema";
import { PART_SIZE, partCount, stagingKey, usesMultipart } from "@/lib/upload-session";
import { approvedProducer, discardStaged, fail, requireOpenSession, sessionErrors, writeToOpenSession } from "@/lib/upload-session-server";

export async function POST(req: NextRequest, context: { params: Promise<{ sessionId: string }> }) {
  const producerId = await approvedProducer(req, "asset-upload", 60);
  if (producerId instanceof NextResponse) return producerId;
  const { sessionId } = await context.params;
  const parsed = uploadSchema.safeParse(await readJson(req));
  if (!parsed.success) return fail("Unsupported file", 400);
  const { assetType: slot, fileName, contentType, sizeBytes, checksum } = parsed.data;
  const multipart = usesMultipart(sizeBytes);
  if (!multipart && !checksum) return fail("A file checksum is required", 400);
  return sessionErrors(async () => {
    await requireOpenSession(sessionId, producerId);
    const objectKey = stagingKey(sessionId, slot, randomUUID());
    const uploadId = multipart ? await startMultipartUpload(objectKey, contentType) : null;
    const previous = await writeToOpenSession(sessionId, producerId, async (tx) => {
      const existing = await tx.uploadSessionFile.findUnique({ where: { sessionId_slot: { sessionId, slot } }, select: { objectKey: true, multipartUploadId: true, completedAt: true } });
      const data = { objectKey, fileName, contentType, sizeBytes, multipartUploadId: uploadId, etag: null, checksum: checksum ?? null, completedAt: null };
      await tx.uploadSessionFile.upsert({ where: { sessionId_slot: { sessionId, slot } }, create: { sessionId, slot, ...data }, update: data });
      return existing;
    }).catch(async (error) => {
      if (uploadId) await abortMultipartUpload(objectKey, uploadId).catch(() => undefined);
      throw error;
    });
    after(() => discardStaged(previous));
    if (multipart) return NextResponse.json({ mode: "multipart", objectKey, partSize: PART_SIZE, partCount: partCount(sizeBytes) });
    return NextResponse.json({ mode: "single", objectKey, uploadUrl: await createPresignedUpload(objectKey, contentType, sizeBytes, checksum!) });
  });
}
