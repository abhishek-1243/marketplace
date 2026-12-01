import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { readJson } from "@/lib/request";
import { completeMultipartUpload, UploadIncompleteError, verifyObject } from "@/lib/storage";
import { assetTypes } from "@/lib/upload-schema";
import { expectedParts } from "@/lib/upload-session";
import { approvedProducer, discardStaged, fail, requireOpenSession, sessionErrors, writeToOpenSession } from "@/lib/upload-session-server";

const completeSchema = z.object({ objectKey: z.string().max(400) }).strict();
const ALREADY_COMPLETED = new Set(["NoSuchUpload", "PreconditionFailed"]);

export async function POST(req: NextRequest, context: { params: Promise<{ sessionId: string; slot: string }> }) {
  const producerId = await approvedProducer(req, "upload-complete", 200);
  if (producerId instanceof NextResponse) return producerId;
  const { sessionId, slot } = await context.params;
  const parsed = completeSchema.safeParse(await readJson(req));
  const slotType = z.enum(assetTypes).safeParse(slot);
  if (!parsed.success || !slotType.success) return fail("Invalid upload", 400);
  return sessionErrors(async () => {
    await requireOpenSession(sessionId, producerId);
    const file = await prisma.uploadSessionFile.findUnique({ where: { sessionId_slot: { sessionId, slot: slotType.data } } });
    if (!file || file.objectKey !== parsed.data.objectKey) return fail("This file was replaced. Upload it again.", 409);
    if (file.completedAt) return NextResponse.json({ ok: true });
    if (file.multipartUploadId) {
      try {
        await completeMultipartUpload(file.objectKey, file.multipartUploadId, expectedParts(file.sizeBytes));
      } catch (error) {
        if (error instanceof UploadIncompleteError) return fail("Some parts of this file did not arrive. Upload it again.", 409);
        if (!(error instanceof Error && ALREADY_COMPLETED.has(error.name))) throw error;
      }
    }
    const verified = await verifyObject(file.objectKey).catch(() => null);
    const valid = verified?.etag && verified.encrypted && verified.sizeBytes === file.sizeBytes && verified.contentType === file.contentType
      && (file.multipartUploadId || verified.checksum === file.checksum);
    if (!verified || !valid) {
      after(() => discardStaged(file));
      return fail("The file could not be verified. Upload it again.", 400);
    }
    await writeToOpenSession(sessionId, producerId, (tx) => tx.uploadSessionFile.updateMany({
      where: { sessionId, slot: slotType.data, objectKey: file.objectKey },
      data: { etag: verified.etag, checksum: verified.checksum, completedAt: new Date() },
    }));
    return NextResponse.json({ ok: true });
  });
}
