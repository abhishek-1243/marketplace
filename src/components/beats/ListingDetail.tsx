import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { catalogSelect, publicCatalogWhere, serializeCatalogItem } from "@/lib/catalog";
import BeatCard from "@/components/beats/BeatCard";
import SaveSoundButton from "@/components/beats/SaveSoundButton";
import { formatPrice } from "@/lib/utils";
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
  return <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
    <Link href={pack ? "/sound-packs" : "/beats"} className="text-sm text-secondary hover:text-foreground">← Explore {pack ? "sound packs" : "beats"}</Link>
    {publiclyAvailable && <JsonLd data={[
      breadcrumbList([{ name: "Home", path: "/" }, { name: pack ? "Sound packs" : "Beats", path: pack ? "/sound-packs" : "/beats" }, { name: sound.title, path: sound.href }]),
      listingStructuredData({ id: sound.id, kind: pack ? "SOUND_PACK" : "BEAT", title: sound.title, path: sound.href, description: sound.description || `${sound.genre} ${pack ? "sample pack" : "beat"} by ${sound.producer.displayName}`, genre: sound.genre, image: sound.coverArt, producer: { name: sound.producer.displayName, path: `/${sound.producer.username}` }, bpm: sound.bpm, musicalKey: sound.musicalKey, sampleCount: sound.sampleCount, prices: sound.licensePlans.map((plan) => plan.price), purchasable: publiclyPurchasable(sound.kind) && producerReady(record.producer) }),
    ]} />}
    {!publiclyAvailable && <p role="status" className="surface mt-6 rounded-xl p-4 text-sm text-secondary">Not public · {record.status.toLowerCase()} · Only the producer and Soundfuel reviewers can see this listing.</p>}
    <div className="mt-7 grid gap-8 md:grid-cols-[280px_1fr]">
      <BeatCard beat={sound} allowSave={publiclyAvailable} />
      <section><p className="text-xs uppercase tracking-widest text-accent-300">{pack ? "Original sound pack" : "Independent beat"}</p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">{sound.title}</h1>
        <Link href={`/${sound.producer.username}`} className="mt-2 inline-block text-secondary hover:underline underline-offset-4">By {sound.producer.displayName}</Link>
        {publiclyAvailable && record.producer.businessAddress && <p className="mt-3 text-xs text-secondary">Seller/licensor: {record.producer.legalName} · {record.producer.businessAddress} · {record.producer.sellerEmail} · {record.producer.sellerPhone}</p>}
        <p className="mt-5 whitespace-pre-wrap leading-7 text-secondary">{sound.description}</p>
        <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
          {[["Influence / region", sound.region], ["Instruments", sound.instruments], ["Genre", sound.genre], ["Contents", pack ? `${sound.sampleCount ?? "—"} sounds` : [sound.bpm && `${sound.bpm} BPM`, sound.musicalKey].filter(Boolean).join(" · ")]].map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="mt-1">{value || "Not specified"}</dd></div>)}
        </dl>
        {sound.aiDisclosure === "ASSISTED" && <p className="mt-4 text-xs text-muted">Producer declares AI-assisted production tools. Substantially generated audio is not eligible for this catalog.</p>}
        <div className="mt-7 flex flex-wrap items-center gap-3">{publiclyAvailable && <SaveSoundButton listingId={sound.id} initialSaved={Boolean(saved)} />}
          {canBuy ? <Link className="soundfuel-button" href={`/checkout/${sound.id}`}>Review licence</Link> : <a className="soundfuel-button" href="#licence-options">{pack ? "See pack details" : "See licence options"}</a>}
        </div>
        <p className="mt-3 text-xs text-muted">Listening is free. You need a licence to use this {pack ? "pack" : "beat"} in your own music or videos.</p>
      </section>
    </div>
    <section id="licence-options" className="surface mt-10 scroll-mt-24 rounded-2xl p-6">
      <h2 className="section-title">{pack ? "Pack price" : "Licence options"}</h2>
      {publiclyAvailable && !canBuy && <p role="status" className="mt-2 text-sm font-medium">{pack ? "Sound pack purchases open soon." : "Online licence purchases open soon."} Save this {pack ? "pack" : "beat"} to find it again when they do.</p>}
      <p className="mt-2 text-sm text-secondary">Prices are set by the producer in Indian rupees. The full licence terms and the total you pay are shown before payment. See <Link className="text-accent-300" href="/pricing">how pricing works</Link>.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">{sound.licensePlans.map((plan) => <div key={plan.type} className="rounded-xl border border-foreground/[.125] p-4"><p className="text-sm text-secondary">{plan.type === "SOUND_PACK" ? "Sound pack" : `${plan.type.toLowerCase()} licence`}</p><p className="mt-2 text-xl font-semibold">{formatPrice(plan.price)}</p></div>)}</div>
      <p className="mt-5 text-xs text-muted">Producers declare their rights and sources. A listing is not a guarantee of copyright ownership. <Link className="text-accent-300" href="/copyright">Report a rights concern</Link>.</p>
    </section>
  </div>;
}
