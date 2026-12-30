import "server-only";
import { Prisma } from "@prisma/client";
import { listingHref } from "./listing-kind";
import { publicProducer } from "./seller-privacy";

export const publicCatalogWhere = {
  status: "PUBLISHED", rightsStatus: "DECLARED", aiDisclosure: { not: "GENERATED" },
  producer: { producerStatus: "APPROVED", role: "PRODUCER" },
} satisfies Prisma.ListingWhereInput;

// STOREFRONT is now only an admin moderation choice to keep a listing out of marketplace discovery.
export const marketplaceWhere = {
  ...publicCatalogWhere, discoveryTier: { in: ["MARKETPLACE", "FEATURED"] },
} satisfies Prisma.ListingWhereInput;

// Only public presentation fields. Ownership evidence, object keys and internal scores stay private.
export const catalogSelect = {
  id: true, title: true, slug: true, kind: true, coverArt: true, genre: true, mood: true,
  plays: true, description: true, region: true, instruments: true, aiDisclosure: true, startingPrice: true,
  producer: { select: { displayName: true, username: true } },
  assets: { where: { type: "PREVIEW" }, select: { id: true } },
  beat: { select: { bpm: true, musicalKey: true, licensePlans: { where: { active: true }, select: { price: true, type: true } } } },
  soundPack: { select: { sampleCount: true, licensePlans: { where: { active: true }, select: { price: true } } } },
} satisfies Prisma.ListingSelect;

export type CatalogItem = Prisma.ListingGetPayload<{ select: typeof catalogSelect }>;
export function serializeCatalogItem({ assets, beat, soundPack, ...item }: CatalogItem) {
  return {
    ...item, producer: publicProducer(item.producer), bpm: beat?.bpm ?? null, musicalKey: beat?.musicalKey ?? null,
    sampleCount: soundPack?.sampleCount ?? null,
    licensePlans: item.kind === "BEAT" ? beat?.licensePlans ?? [] : (soundPack?.licensePlans ?? []).map((plan) => ({ ...plan, type: "SOUND_PACK" })),
    href: listingHref(item), previewUrl: assets.length ? `/api/listings/${item.id}/preview` : null,
  };
}

/** Trending and featured artwork rank by signed-in listens only; guest plays still show on cards and sort "Most played". */
export const trendingOrder: Prisma.ListingOrderByWithRelationInput[] = [{ memberPlays: "desc" }, { createdAt: "desc" }, { id: "desc" }];

export function catalogOrder(sort?: string): Prisma.ListingOrderByWithRelationInput[] {
  if (sort === "newest") return [{ createdAt: "desc" }, { id: "desc" }];
  if (sort === "popular") return [{ plays: "desc" }, { createdAt: "desc" }, { id: "desc" }];
  if (sort === "price_low") return [{ startingPrice: "asc" }, { id: "asc" }];
  return [{ discoveryTier: "desc" }, { qualityScore: "desc" }, { createdAt: "desc" }, { id: "desc" }];
}
