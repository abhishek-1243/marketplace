import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { readJson } from "@/lib/request";
import { createPresignedPart } from "@/lib/storage";
import { assetTypes } from "@/lib/upload-schema";
import { partLength, SHA256_BASE64 } from "@/lib/upload-session";
import { approvedProducer, fail, requireOpenSession, sessionErrors } from "@/lib/upload-session-server";

const partSchema = z.object({ objectKey: z.string().max(400), partNumber: z.number().int().min(1).max(10000), checksum: z.string().regex(SHA256_BASE64) }).strict();

export async function POST(req: NextRequest, context: { params: Promise<{ sessionId: string; slot: string }> }) {
  const producerId = await approvedProducer(req, "upload-part", 3000);
  if (producerId instanceof NextResponse) return producerId;
  const { sessionId, slot } = await context.params;
  const parsed = partSchema.safeParse(await readJson(req));
  const slotType = z.enum(assetTypes).safeParse(slot);
  if (!parsed.success || !slotType.success) return fail("Invalid upload part", 400);
  return sessionErrors(async () => {
    await requireOpenSession(sessionId, producerId);
    const file = await prisma.uploadSessionFile.findUnique({ where: { sessionId_slot: { sessionId, slot: slotType.data } } });
    if (!file || file.objectKey !== parsed.data.objectKey || !file.multipartUploadId || file.completedAt) return fail("This file was replaced or already finished.", 409);
    let length: number;
    try {
      length = partLength(file.sizeBytes, parsed.data.partNumber);
    } catch {
      return fail("Invalid upload part", 400);
    }
    return NextResponse.json({ url: await createPresignedPart(file.objectKey, file.multipartUploadId, parsed.data.partNumber, length, parsed.data.checksum) });
  });
}
