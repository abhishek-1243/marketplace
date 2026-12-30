import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { catalogSelect, publicCatalogWhere, serializeCatalogItem } from "@/lib/catalog";
import ListingDetailView from "@/components/beats/ListingDetailView";
import { commerceAllowed, env } from "@/lib/env";
import { producerReady } from "@/lib/commerce-policy";
import { legalLaunchReady } from "@/lib/legal-config";
import { Prisma } from "@prisma/client";
import { listingHref } from "@/lib/listing-kind";
import { pageMetadata } from "@/lib/seo";
import { listingDescription, listingTitle } from "@/lib/seo-listing";
import { breadcrumbList, listingStructuredData } from "@/lib/structured-data";
import JsonLd from "@/components/seo/JsonLd";
import type { Metadata } from "next";

const seoSelect = {
  id: true, title: true, kind: true, genre: true, mood: true, description: true, instruments: true, coverArt: true, updatedAt: true, discoveryTier: true, startingPrice: true,
  producer: { select: { displayName: true, username: true, producerStatus: true, producerAgreementVersion: true, payoutVerifiedAt: true, businessAddress: true, sellerEmail: true, sellerPhone: true } },
  beat: { select: { bpm: true, musicalKey: true } }, soundPack: { select: { sampleCount: true } },
} satisfies Prisma.ListingSelect;
type SeoListing = Prisma.ListingGetPayload<{ select: typeof seoSelect }>;

/** Public offers exist only after live launch; individual seller readiness is checked by each caller. */
const publiclyPurchasable = (kind: string) => env.COMMERCE_MODE === "live" && legalLaunchReady() && ["BEAT", "SOUND_PACK"].includes(kind);

function seoInput(listing: SeoListing) {
  return {
    kind: listing.kind, title: listing.title, genre: listing.genre, mood: listing.mood, producer: listing.producer.displayName,
    description: listing.description, instruments: listing.instruments, bpm: listing.beat?.bpm, musicalKey: listing.beat?.musicalKey,
    sampleCount: listing.soundPack?.sampleCount, lowestPrice: listing.startingPrice, purchasable: publiclyPurchasable(listing.kind) && producerReady(listing.producer),
  };
}

export async function listingMetadata(listingId: string, kind: "BEAT" | "SOUND_PACK"): Promise<Metadata> {
  const listing = await prisma.listing.findFirst({ where: { id: listingId, kind, ...publicCatalogWhere }, select: seoSelect });
  if (!listing) {
    const session = await getServerSession(authOptions);
    const privateListing = session ? await prisma.listing.findFirst({ where: { id: listingId, kind, ...(session.user.role === "ADMIN" ? {} : { producerId: session.user.id }) }, select: { title: true } }) : null;
    return { title: privateListing ? `${privateListing.title} (not public)` : "Sound not found", robots: { index: false, follow: false } };
  }
  return pageMetadata({
    title: listingTitle(seoInput(listing)),
    description: listingDescription(seoInput(listing)),
    path: listingHref(listing),
    image: { url: `/og/listing/${listing.id}?v=${listing.updatedAt.getTime()}`, alt: `${listing.title}, ${listing.kind === "SOUND_PACK" ? "sample pack" : "beat"} by ${listing.producer.displayName}` },
    // Storefront-only listings stay reachable from the producer's page but are kept out of search results.
    noindex: listing.discoveryTier === "STOREFRONT",
  });
}
export default async function ListingDetail({ listingId, kind }: { listingId: string; kind: "BEAT" | "SOUND_PACK" }) {
  const session = await getServerSession(authOptions);
  const access = session?.user.role === "ADMIN" ? {} : session ? { OR: [publicCatalogWhere, { producerId: session.user.id }] } : publicCatalogWhere;
  const record = await prisma.listing.findFirst({ where: { id: listingId, kind, ...access }, select: { ...catalogSelect, status: true, rightsStatus: true, producer: { select: { ...catalogSelect.producer.select, producerStatus: true, role: true, legalName: true, businessAddress: true, sellerEmail: true, sellerPhone: true, producerAgreementVersion: true, payoutVerifiedAt: true } } } });
  if (!record) notFound();
  const sound = serializeCatalogItem(record);
  const saved = session ? await prisma.favorite.findUnique({ where: { userId_listingId: { userId: session.user.id, listingId: sound.id } }, select: { id: true } }) : null;
  const publiclyAvailable = record.status === "PUBLISHED" && record.rightsStatus === "DECLARED" && record.aiDisclosure !== "GENERATED" && record.producer.producerStatus === "APPROVED" && record.producer.role === "PRODUCER";
  const pack = sound.kind === "SOUND_PACK";
  const canBuy = publiclyAvailable && legalLaunchReady() && producerReady(record.producer) && commerceAllowed(session?.user.email);
  // Full plan details for the licence cards (the catalogue select only carries prices).
  const planDetails = pack
    ? (await prisma.soundPackLicensePlan.findMany({ where: { listingId: sound.id, active: true }, orderBy: { price: "asc" }, select: { id: true, price: true } })).map((plan) => ({ ...plan, type: "SOUND_PACK" }))
    : await prisma.beatLicensePlan.findMany({ where: { listingId: sound.id, active: true }, orderBy: { price: "asc" }, select: { id: true, type: true, price: true, includesMp3: true, includesWav: true, includesStems: true, termMonths: true, territory: true, masterRecordingLimit: true, streamingLimit: true, videoLimit: true, youtubeMonetization: true, contentIdAllowed: true, isExclusive: true } });
  return <ListingDetailView sound={sound} status={record.status} publiclyAvailable={publiclyAvailable} canBuy={canBuy} saved={Boolean(saved)} plans={planDetails}
    structuredData={publiclyAvailable ? <JsonLd data={[
      breadcrumbList([{ name: "Home", path: "/" }, { name: pack ? "Sound packs" : "Beats", path: pack ? "/sound-packs" : "/beats" }, { name: sound.title, path: sound.href }]),
      listingStructuredData({ id: sound.id, kind: pack ? "SOUND_PACK" : "BEAT", title: sound.title, path: sound.href, description: sound.description || `${sound.genre} ${pack ? "sample pack" : "beat"} by ${sound.producer.displayName}`, genre: sound.genre, image: sound.coverArt, producer: { name: sound.producer.displayName, path: `/${sound.producer.username}` }, bpm: sound.bpm, musicalKey: sound.musicalKey, sampleCount: sound.sampleCount, prices: sound.licensePlans.map((plan) => plan.price), purchasable: publiclyPurchasable(sound.kind) && producerReady(record.producer) }),
    ]} /> : undefined} />;}
