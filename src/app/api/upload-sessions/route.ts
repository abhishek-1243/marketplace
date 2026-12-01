import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PRODUCER_CATALOG_LIMIT } from "@/lib/catalog-policy";
import { MAX_OPEN_SESSIONS, PART_SIZE, SESSION_TTL_MS } from "@/lib/upload-session";
import { approvedProducer, fail } from "@/lib/upload-session-server";

export async function POST(req: NextRequest) {
  const producerId = await approvedProducer(req, "upload-session", 30);
  if (producerId instanceof NextResponse) return producerId;
  if (await prisma.listing.count({ where: { producerId } }) >= PRODUCER_CATALOG_LIMIT) return fail("Catalog limit reached", 409);
  const now = new Date();
  const open = await prisma.uploadSession.findMany({ where: { producerId, status: "OPEN", expiresAt: { gt: now } }, orderBy: { createdAt: "asc" }, select: { id: true } });
  if (open.length >= MAX_OPEN_SESSIONS) {
    await prisma.uploadSession.updateMany({ where: { id: { in: open.slice(0, open.length - MAX_OPEN_SESSIONS + 1).map((session) => session.id) }, status: "OPEN" }, data: { status: "EXPIRED" } });
  }
  const session = await prisma.uploadSession.create({
    data: { id: randomUUID(), producerId, expiresAt: new Date(now.getTime() + SESSION_TTL_MS) },
    select: { id: true, expiresAt: true },
  });
  return NextResponse.json({ sessionId: session.id, expiresAt: session.expiresAt, partSize: PART_SIZE }, { status: 201 });
}
