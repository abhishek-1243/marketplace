import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readJson, sameOrigin } from "@/lib/request";
import { rateLimited } from "@/lib/rate-limit";
import { z } from "zod";
import { publicCatalogWhere } from "@/lib/catalog";

const schema = z.object({ listingId: z.string().cuid(), saved: z.boolean() }).strict();

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const favorites = await prisma.favorite.findMany({ where: { userId: session.user.id }, select: { listingId: true } });
  return NextResponse.json({ listingIds: favorites.map((item) => item.listingId) }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limited = rateLimited(`favorite:${session.user.id}`, 120, 10 * 60 * 1000);
  if (limited) return limited;
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: "Invalid listing" }, { status: 400 });
  const { listingId, saved } = parsed.data;
  const userId = session.user.id;

  if (!saved) {
    await prisma.favorite.deleteMany({ where: { userId, listingId } });
    return NextResponse.json({ favorited: false });
  }

  const beat = await prisma.listing.findFirst({ where: { id: listingId, ...publicCatalogWhere }, select: { id: true } });
  if (!beat) return NextResponse.json({ error: "Listing not found" }, { status: 404 });

  await prisma.favorite.upsert({ where: { userId_listingId: { userId, listingId } }, create: { userId, listingId }, update: {} });
  return NextResponse.json({ favorited: true });
}
