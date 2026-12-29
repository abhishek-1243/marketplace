import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readJson, sameOrigin } from "@/lib/request";
import { rateLimited } from "@/lib/rate-limit";
import { profileSchema } from "@/lib/profile-schema";
import { deleteOwnProfileMedia } from "@/lib/storage";
import { env } from "@/lib/env";
import { isPlatformMediaUrl } from "@/lib/web-url";
import { advisoryLock } from "@/lib/db-locks";

export async function PATCH(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const limited = rateLimited(`profile:${userId}`, 30, 10 * 60 * 1000);
  if (limited) return limited;
  const parsed = profileSchema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: "Invalid profile details" }, { status: 400 });
  if (Object.keys(parsed.data).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }
  const { profileImage, banner } = parsed.data;
  if ([profileImage, banner].some((url) => url && !isPlatformMediaUrl(url, env.AWS_CLOUDFRONT_URL))) {
    return NextResponse.json({ error: "Upload profile and banner images through Soundfuel" }, { status: 400 });
  }

  const previous = await prisma.user.findUnique({ where: { id: userId }, select: { profileImage: true, banner: true } });
  const user = await prisma.$transaction(async tx => {
    await advisoryLock(tx, userId);
    const current = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { legalName: true, role: true } });
    const identityChanged = parsed.data.legalName !== undefined && parsed.data.legalName !== current.legalName;
    if (identityChanged && await tx.payout.count({ where: { order: { producerId: userId }, status: "PROCESSING" } })) throw new Error("Resolve transfers before changing legal identity");
    return tx.user.update({
    where: { id: userId },
    data: { ...parsed.data, ...(identityChanged && current.role === "PRODUCER" ? { payoutVerifiedAt: null } : {}) },
    select: {
      id: true,
      displayName: true,
      username: true,
      bio: true,
      genres: true,
      profileImage: true,
      banner: true,
      instagram: true,
      youtube: true,
      spotify: true,
      otherLinks: true,
    },
  });
  }).catch(() => null);
  if (!user) return NextResponse.json({ error: "Could not update. Resolve in-flight transfers before changing your legal name." }, { status: 409 });

  const replaced = (["profileImage", "banner"] as const)
    .map((field) => (field in parsed.data && previous?.[field] !== user[field] ? previous?.[field] : null))
    .filter((url): url is string => Boolean(url) && url !== user.profileImage && url !== user.banner);
  const stillUsed = new Set((await prisma.listing.findMany({ where: { coverArt: { in: replaced } }, select: { coverArt: true } })).map((listing) => listing.coverArt));
  await Promise.all(replaced.filter((url) => !stillUsed.has(url)).map((url) => deleteOwnProfileMedia(userId, url).catch((error) => console.error("Old profile media was not deleted", error))));

  return NextResponse.json(user);
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      displayName: true,
      username: true,
      email: true,
      role: true,
      bio: true,
      genres: true,
      profileImage: true,
      banner: true,
      instagram: true,
      youtube: true,
      spotify: true,
      otherLinks: true,
      legalName: true,
      phone: true,
      createdAt: true,
    },
  });

  return NextResponse.json(user);
}
