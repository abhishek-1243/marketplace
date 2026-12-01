import { randomUUID } from "crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { readImageUpload } from "@/lib/image-upload";
import { deleteObject, uploadObject } from "@/lib/storage";
import { stagingKey } from "@/lib/upload-session";
import { approvedProducer, discardStaged, requireOpenSession, sessionErrors, writeToOpenSession } from "@/lib/upload-session-server";

export async function POST(req: NextRequest, context: { params: Promise<{ sessionId: string }> }) {
  const producerId = await approvedProducer(req, "cover-upload", 30);
  if (producerId instanceof NextResponse) return producerId;
  const { sessionId } = await context.params;
  return sessionErrors(async () => {
    await requireOpenSession(sessionId, producerId);
    const image = await readImageUpload(req);
    if (image instanceof NextResponse) return image;
    const objectKey = stagingKey(sessionId, "COVER", randomUUID());
    const etag = await uploadObject(objectKey, image.body, image.contentType);
    if (!etag) throw new Error("S3 returned no ETag");
    const previous = await writeToOpenSession(sessionId, producerId, async (tx) => {
      const existing = await tx.uploadSessionFile.findUnique({ where: { sessionId_slot: { sessionId, slot: "COVER" } }, select: { objectKey: true, multipartUploadId: true, completedAt: true } });
      const data = { objectKey, fileName: "cover", contentType: image.contentType, sizeBytes: image.body.length, multipartUploadId: null, etag, checksum: null, completedAt: new Date() };
      await tx.uploadSessionFile.upsert({ where: { sessionId_slot: { sessionId, slot: "COVER" } }, create: { sessionId, slot: "COVER", ...data }, update: data });
      return existing;
    }).catch(async (error) => {
      await deleteObject(objectKey).catch(() => undefined);
      throw error;
    });
    after(() => discardStaged(previous));
    return NextResponse.json({ ok: true }, { status: 201 });
  });
}
