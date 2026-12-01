import { after, NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/utils";
import { readJson, sameOrigin } from "@/lib/request";
import { rateLimited } from "@/lib/rate-limit";
import { clearStaging, copyVerifiedObject, publicMediaUrl, storageConfigured, verifyObject } from "@/lib/storage";
import { catalogOrder, catalogSelect, marketplaceWhere, serializeCatalogItem } from "@/lib/catalog";
import { PRODUCER_CATALOG_LIMIT, QUALITY_VERSION, scoreReadiness } from "@/lib/catalog-policy";
import { contentTypes, listingSchema } from "@/lib/upload-schema";
import { catalogKind } from "@/lib/listing-kind";
import { FINALIZE_LEASE_MS, isSessionId, MAX_COVER_BYTES, maxSlotBytes, permanentAssetKey, permanentCoverKey, publishSlots, type CoverType } from "@/lib/upload-session";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const page = Math.floor(Math.min(1000, Math.max(1, Number(params.get("page")) || 1)));
  const q = params.get("q")?.trim().slice(0, 80);
  const where: Prisma.ListingWhereInput = {
    ...marketplaceWhere,
    kind: catalogKind(params.get("kind")),
    ...(params.get("genre") && params.get("genre") !== "All" ? { genre: params.get("genre")!.slice(0, 40) } : {}),
    ...(q ? { OR: ["title", "genre", "description", "instruments", "region"].map((field) => ({ [field]: { contains: q, mode: "insensitive" } })) } : {}),
  };
  const items = await prisma.listing.findMany({ where, orderBy: catalogOrder(params.get("sort") ?? undefined), skip: (page - 1) * 24, take: 24, select: catalogSelect });
  return NextResponse.json(items.map(serializeCatalogItem));
}

class PublishError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const listingResult = { id: true, status: true, rightsStatus: true, discoveryTier: true } as const;
const COVER_TYPES = new Set<string>(["image/jpeg", "image/png", "image/webp"]);

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "PRODUCER") return NextResponse.json({ error: "Producer account required" }, { status: 403 });
  const limited = rateLimited(`listing-create:${session.user.id}`, 60, 60 * 60 * 1000);
  if (limited) return limited;
  const producerId = session.user.id;
  const producer = await prisma.user.findUnique({ where: { id: producerId }, select: { legalName: true, producerStatus: true } });
  if (producer?.producerStatus !== "APPROVED") return NextResponse.json({ error: "Your producer application must be approved before uploading" }, { status: 403 });
  if (!producer.legalName) return NextResponse.json({ error: "Add your legal name in settings" }, { status: 409 });
  if (!storageConfigured || !env.AWS_CLOUDFRONT_URL) return NextResponse.json({ error: "Media uploads are not configured yet" }, { status: 503 });
  const body = await readJson(req);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid listing" }, { status: 400 });
  const { sessionId, slots, ...fields } = body as Record<string, unknown>;
  if (!isSessionId(sessionId) || !Array.isArray(slots)) return NextResponse.json({ error: "Upload your files before publishing" }, { status: 400 });

  const upload = await prisma.uploadSession.findFirst({ where: { id: sessionId, producerId }, select: { status: true, expiresAt: true, listing: { select: listingResult } } });
  if (!upload) return NextResponse.json({ error: "Upload session not found" }, { status: 404 });
  if (upload.status === "PUBLISHED" && upload.listing) return NextResponse.json(upload.listing);
  if (upload.status === "EXPIRED" || upload.expiresAt <= new Date()) return NextResponse.json({ error: "This upload session has expired.", expired: true }, { status: 410 });
  const claimedAt = new Date();
  const claim = await prisma.uploadSession.updateMany({
    where: { id: sessionId, producerId, expiresAt: { gt: claimedAt }, OR: [{ status: "OPEN" }, { status: "FINALIZING", finalizingAt: { lt: new Date(claimedAt.getTime() - FINALIZE_LEASE_MS) } }] },
    data: { status: "FINALIZING", finalizingAt: claimedAt },
  });
  if (claim.count !== 1) return NextResponse.json({ error: "Publishing is already in progress.", retry: true }, { status: 409 });

  try {
    const files = new Map((await prisma.uploadSessionFile.findMany({ where: { sessionId } })).map((file) => [file.slot, file]));
    const cover = files.get("COVER");
    if (!cover?.completedAt || !cover.etag || !COVER_TYPES.has(cover.contentType)) throw new PublishError("Add cover artwork for your release.", 400);
    const kind = fields.kind === "SOUND_PACK" ? "SOUND_PACK" : "BEAT";
    const staged = publishSlots(kind).filter((slot) => slots.includes(slot)).map((slot) => ({ slot, file: files.get(slot), objectKey: permanentAssetKey(slot, producerId, sessionId) }));
    if (staged.some(({ file }) => !file?.completedAt || !file.etag)) throw new PublishError("A file has not finished uploading. Add it again, then publish.", 409);
    const coverKey = permanentCoverKey(producerId, sessionId, cover.contentType as CoverType);
    const parsed = listingSchema.safeParse({ ...fields, coverArt: publicMediaUrl(coverKey), assets: staged.map(({ slot, objectKey }) => ({ type: slot, objectKey })) });
    if (!parsed.success) throw new PublishError(parsed.error.issues[0]?.message || "Invalid listing", 400);
    const input = parsed.data;

    const verifiedCover = await verifyObject(cover.objectKey).catch(() => null);
    if (!verifiedCover?.encrypted || verifiedCover.etag !== cover.etag || verifiedCover.sizeBytes > MAX_COVER_BYTES || verifiedCover.contentType !== cover.contentType) throw new PublishError("Your artwork could not be verified. Add it again.", 400);
    const assets = await Promise.all(staged.map(async ({ slot, file: stagedFile, objectKey }) => {
      const file = stagedFile!;
      const verified = await verifyObject(file.objectKey).catch(() => null);
      if (!verified?.encrypted || verified.etag !== file.etag || verified.sizeBytes !== file.sizeBytes || verified.sizeBytes < 1 || verified.sizeBytes > maxSlotBytes(slot) || !contentTypes[slot].includes(verified.contentType)) {
        throw new PublishError("A file could not be verified. Check its type, size and encryption, then upload it again.", 400);
      }
      return { source: file.objectKey, etag: file.etag!, asset: { type: slot, objectKey, contentType: verified.contentType, sizeBytes: verified.sizeBytes, checksum: verified.checksum } };
    }));
    await Promise.all([
      copyVerifiedObject(cover.objectKey, coverKey, cover.etag),
      ...assets.map(({ source, etag, asset }) => copyVerifiedObject(source, asset.objectKey, etag)),
    ]);

    const score = scoreReadiness({ ...input, assetTypes: assets.map(({ asset }) => asset.type) });
    const hasWav = assets.some(({ asset }) => asset.type === "WAV");
    const hasStems = assets.some(({ asset }) => asset.type === "STEMS");
    const item = await prisma.$transaction(async (tx) => {
      // Lock the producer row so concurrent submissions cannot bypass the catalog limit.
      const approved = await tx.user.updateMany({ where: { id: producerId, producerStatus: "APPROVED" }, data: { updatedAt: new Date() } });
      if (approved.count !== 1) throw new Error("PRODUCER_UNAVAILABLE");
      if (await tx.listing.count({ where: { producerId } }) >= PRODUCER_CATALOG_LIMIT) throw new Error("CATALOG_LIMIT");
      const listing = await tx.listing.create({
        data: {
          title: input.title, slug: `${slugify(input.title)}-${crypto.randomUUID()}`,
          kind: input.kind, genre: input.genre, mood: input.mood,
          tags: input.tags, description: input.description,
          region: input.region, instruments: input.instruments,
          coverArt: input.coverArt, producerId,
          // Approved producers publish directly; admins moderate afterwards. The score only ranks listings.
          status: "PUBLISHED", rightsStatus: "DECLARED",
          discoveryTier: "MARKETPLACE", aiDisclosure: input.aiDisclosure,
          rightsEvidence: input.rightsEvidence || null, sampleDisclosure: input.sampleDisclosure,
          rightsWarrantyAt: new Date(), qualityScore: score.score, qualityVersion: QUALITY_VERSION,
          startingPrice: input.basicPrice, assets: { create: assets.map(({ asset }) => asset) },
          ...(input.kind === "SOUND_PACK" ? {
            soundPack: { create: { sampleCount: input.sampleCount!, licensePlans: { create: { price: input.basicPrice } } } },
          } : { beat: { create: { bpm: input.bpm, musicalKey: input.musicalKey, licensePlans: { create: [
            { type: "BASIC", price: input.basicPrice, termMonths: 120, streamingLimit: 500000, videoLimit: 1 },
            ...(hasWav && input.premiumPrice !== undefined ? [{ type: "PREMIUM" as const, price: input.premiumPrice, includesWav: true, active: true, termMonths: 120 }] : []),
            ...(hasWav && hasStems && input.exclusivePrice !== undefined ? [{ type: "EXCLUSIVE" as const, price: input.exclusivePrice, includesWav: true, includesStems: true, active: true, isExclusive: true, contentIdAllowed: true }] : []),
          ] } } } }),
        },
        select: listingResult,
      });
      const published = await tx.uploadSession.updateMany({ where: { id: sessionId, status: "FINALIZING", finalizingAt: claimedAt }, data: { status: "PUBLISHED", listingId: listing.id, finalizingAt: null } });
      if (published.count !== 1) throw new Error("LEASE_LOST");
      return listing;
    });
    after(async () => {
      try {
        await clearStaging(sessionId);
        await prisma.uploadSession.update({ where: { id: sessionId }, data: { stagingClearedAt: new Date() } });
      } catch {
        console.error("Staging cleanup deferred to the scheduled job");
      }
    });
    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    await prisma.uploadSession.updateMany({ where: { id: sessionId, status: "FINALIZING", finalizingAt: claimedAt }, data: { status: "OPEN", finalizingAt: null } }).catch(() => undefined);
    if (error instanceof PublishError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "LEASE_LOST") return NextResponse.json({ error: "Publishing is already in progress.", retry: true }, { status: 409 });
    if (error instanceof Error && error.message === "CATALOG_LIMIT") return NextResponse.json({ error: `The founding catalog allows ${PRODUCER_CATALOG_LIMIT} listings per producer. Contact support for help.` }, { status: 409 });
    if (error instanceof Error && error.message === "PRODUCER_UNAVAILABLE") return NextResponse.json({ error: "Producer access is unavailable" }, { status: 403 });
    console.error("Catalog submission failed");
    return NextResponse.json({ error: "Could not save this listing. Please try again.", retry: true }, { status: 500 });
  }
}
