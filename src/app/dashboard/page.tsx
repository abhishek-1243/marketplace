import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { scoreReadiness } from "@/lib/catalog-policy";
import EditListingForm from "./EditListingForm";
import BeatCard from "@/components/beats/BeatCard";
import { catalogKind } from "@/lib/listing-kind";
export const metadata: Metadata = { title: "Creator studio", robots: { index: false } };

export const dynamic = "force-dynamic";
export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const kind = catalogKind((await searchParams).kind);
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "PRODUCER") redirect("/apply");
  const producer = await prisma.user.findUnique({ where: { id: session.user.id }, select: { producerStatus: true, username: true, displayName: true, portfolioUrl: true } });
  if (!producer) redirect("/login");
  const listings = await prisma.listing.findMany({ where: { producerId: session.user.id, kind }, include: { beat: { include: { licensePlans: { where: { active: true } } } }, soundPack: { include: { licensePlans: { where: { active: true } } } }, assets: { select: { type: true } } }, orderBy: { createdAt: "desc" }, take: 100 });
  return <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
    <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs uppercase tracking-widest text-accent-300">Creator studio</p><h1 className="mt-2 text-3xl font-semibold">Welcome, {producer.displayName}</h1></div><Link className="soundfuel-button-secondary" href="/dashboard/settings">Profile settings</Link></div>
    <div className="surface mt-7 rounded-xl p-5"><p className="font-semibold">{producer.producerStatus === "APPROVED" ? "Producer access approved" : producer.producerStatus === "SUSPENDED" ? "Publishing access paused" : "Your producer application is with our team"}</p><p className="mt-2 text-sm leading-6 text-secondary">{producer.producerStatus === "APPROVED" ? "Uploads go live on your storefront and in the marketplace right away. Before your first sale, we link your bank account for payouts through Cashfree; contact us to set it up." : producer.producerStatus === "SUSPENDED" ? "Your listings are not publicly accessible. Contact support to resolve your account review." : "We review your portfolio before enabling uploads. No payment or bank information is needed. You can complete your profile while we review it."}</p><Link className="mt-3 inline-block text-xs text-accent-300" href="/contact">Contact the team</Link></div>
    {producer.producerStatus === "APPROVED" && <div className="my-6 flex flex-wrap gap-3"><Link href="/dashboard/upload" className="soundfuel-button">Upload beat or sound pack</Link><Link href={`/${producer.username}`} className="soundfuel-button-secondary">View storefront</Link></div>}
    <nav className="mt-8 flex gap-3" aria-label="Studio product type"><Link href="/dashboard?kind=BEAT" className="filter-chip" aria-current={kind === "BEAT" ? "page" : undefined}>Beats</Link><Link href="/dashboard?kind=SOUND_PACK" className="filter-chip" aria-current={kind === "SOUND_PACK" ? "page" : undefined}>Sound packs</Link></nav><h2 className="mt-8 section-title">Your {kind === "BEAT" ? "beats" : "sound packs"} <span className="text-sm text-muted">({listings.length}/100)</span></h2>
    {!listings.length && <p className="surface mt-4 rounded-xl p-8 text-sm text-muted">Your uploads will appear here with publication status, ranking tips and feedback.</p>}
    <div className="mt-5 grid items-start gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">{listings.map((item) => {
      const suggestions = scoreReadiness({ ...item, ...item.beat, ...item.soundPack, tags: Array.isArray(item.tags) ? item.tags.filter((tag): tag is string => typeof tag === "string") : [], assetTypes: item.assets.map((asset) => asset.type) }).suggestions;
      return <article key={item.id} className="min-w-0">
        <BeatCard allowSave={item.aiDisclosure !== "GENERATED" && item.status === "PUBLISHED" && item.rightsStatus === "DECLARED" && producer.producerStatus === "APPROVED"} beat={{ id: item.id, kind: item.kind, title: item.title, coverArt: item.coverArt, genre: item.genre, plays: item.plays, producer, bpm: item.beat?.bpm ?? null, musicalKey: item.beat?.musicalKey ?? null, previewUrl: item.assets.some((asset) => asset.type === "PREVIEW") ? `/api/listings/${item.id}/preview` : null, licensePlans: item.kind === "BEAT" ? item.beat?.licensePlans ?? [] : (item.soundPack?.licensePlans ?? []).map((plan) => ({ price: plan.price, type: "SOUND_PACK" })) }} />
        <div className="surface mt-4 rounded-xl p-4"><p className="text-xs font-medium text-secondary">{item.status.toLowerCase()} · {item.discoveryTier === "STOREFRONT" ? "Storefront only" : item.discoveryTier === "FEATURED" ? "Featured" : "Marketplace"}</p>
        <p className="mt-3 text-sm text-secondary">{item.rightsStatus === "REVIEW_REQUIRED" ? "On hold: our team asked for rights evidence. This listing is private until it is resolved." : item.rightsStatus === "RESTRICTED" ? "Restricted: contact support about the rights concern." : "Rights declaration recorded. It does not certify ownership or clearance."}</p>
        <p className="mt-2 text-xs text-muted">Marketplace ranking favours complete files and accurate metadata. Numerical scores stay internal.</p>
        {item.reviewFeedback && <p className="mt-3 text-sm text-accent-200">Team feedback: {item.reviewFeedback}</p>}
        {suggestions.length > 0 && <ul className="mt-3 space-y-1 text-xs text-muted">{suggestions.map((tip) => <li key={tip}>• {tip}</li>)}</ul>}
        {producer.producerStatus === "APPROVED" && item.status !== "SOLD" && <EditListingForm item={{ id: item.id, title: item.title, description: item.description, region: item.region, instruments: item.instruments, tags: Array.isArray(item.tags) ? item.tags.filter((tag): tag is string => typeof tag === "string") : [] }} />}
        </div>
      </article>;
    })}</div>
  </div>;
}
