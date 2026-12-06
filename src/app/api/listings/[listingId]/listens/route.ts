import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { publicCatalogWhere } from "@/lib/catalog";
import { listenDay, listenerKey } from "@/lib/listens";
import { prisma } from "@/lib/prisma";
import { rateLimited } from "@/lib/rate-limit";
import { requestMetadata, sameOrigin } from "@/lib/request";

const noStore = { "Cache-Control": "private, no-store" };

/** Records a qualified listen (the player calls this after 30 s of playback). Counts once per listener, listing and day. */
export async function POST(req: NextRequest, context: { params: Promise<{ listingId: string }> }) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) return NextResponse.json({ error: "Listens are not configured" }, { status: 503 });
  const { ip, userAgent } = requestMetadata(req);
  const limited = rateLimited(`listen:${ip ?? "unknown"}`, 120, 10 * 60 * 1000);
  if (limited) return limited;

  const { listingId } = await context.params;
  const [session, listing] = await Promise.all([
    getServerSession(authOptions),
    prisma.listing.findFirst({ where: { id: listingId, ...publicCatalogWhere }, select: { id: true, producerId: true, plays: true } }),
  ]);
  if (!listing) return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  if (session?.user.id === listing.producerId) return NextResponse.json({ counted: false, plays: listing.plays }, { headers: noStore });

  const key = listenerKey({ userId: session?.user.id, ip, userAgent }, secret);
  const plays = await prisma.$transaction(async (tx) => {
    const { count } = await tx.listenRecord.createMany({ data: [{ listingId, listenerKey: key, day: listenDay() }], skipDuplicates: true });
    if (!count) return null;
    return (await tx.listing.update({ where: { id: listingId }, data: { plays: { increment: 1 } }, select: { plays: true } })).plays;
  });
  return NextResponse.json(plays === null ? { counted: false, plays: listing.plays } : { counted: true, plays }, { headers: noStore });
}
