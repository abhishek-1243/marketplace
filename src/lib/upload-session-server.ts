import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import type { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { rateLimited } from "@/lib/rate-limit";
import { sameOrigin } from "@/lib/request";
import { abortMultipartUpload, deleteObject, storageConfigured } from "@/lib/storage";
import { isSessionId } from "@/lib/upload-session";

const HOUR = 60 * 60 * 1000;

export const fail = (error: string, status: number, extra: Record<string, unknown> = {}) => NextResponse.json({ error, ...extra }, { status });

export class SessionUnavailable extends Error {
  constructor(readonly response: NextResponse) {
    super("SESSION_UNAVAILABLE");
  }
}

export async function approvedProducer(req: NextRequest, action: string, limit: number): Promise<string | NextResponse> {
  if (!sameOrigin(req)) return fail("Invalid origin", 403);
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "PRODUCER") return fail("Producer account required", 403);
  const limited = rateLimited(`${action}:${session.user.id}`, limit, HOUR);
  if (limited) return limited;
  const producer = await prisma.user.findUnique({ where: { id: session.user.id }, select: { producerStatus: true } });
  if (producer?.producerStatus !== "APPROVED") return fail("Producer approval is required before uploading", 403);
  if (!storageConfigured || !env.AWS_CLOUDFRONT_URL) return fail("Media uploads are not configured yet", 503);
  return session.user.id;
}

export async function requireOpenSession(sessionId: string, producerId: string) {
  const session = isSessionId(sessionId) ? await prisma.uploadSession.findFirst({ where: { id: sessionId, producerId }, select: { status: true, expiresAt: true } }) : null;
  if (!session) throw new SessionUnavailable(fail("Upload session not found", 404));
  if (session.status === "EXPIRED" || session.expiresAt <= new Date()) throw new SessionUnavailable(fail("This upload session has expired.", 410, { expired: true }));
  if (session.status !== "OPEN") throw new SessionUnavailable(fail("This release is already being published.", 409));
}

export async function writeToOpenSession<T>(sessionId: string, producerId: string, write: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.uploadSession.updateMany({ where: { id: sessionId, producerId, status: "OPEN", expiresAt: { gt: new Date() } }, data: { updatedAt: new Date() } });
    if (locked.count !== 1) {
      await requireOpenSession(sessionId, producerId);
      throw new SessionUnavailable(fail("This upload session is no longer open.", 409));
    }
    return write(tx);
  });
}

export async function discardStaged(file: { objectKey: string; multipartUploadId: string | null; completedAt: Date | null } | null) {
  if (!file) return;
  if (file.multipartUploadId && !file.completedAt) await abortMultipartUpload(file.objectKey, file.multipartUploadId).catch(() => undefined);
  await deleteObject(file.objectKey).catch(() => undefined);
}

export async function sessionErrors(run: () => Promise<NextResponse>) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof SessionUnavailable) return error.response;
    console.error("Upload session request failed", error instanceof Error ? error.name : "unknown");
    return fail("Upload failed. Please try again.", 500, { retry: true });
  }
}
