import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { marketplaceWhere } from "@/lib/catalog";
import { env } from "@/lib/env";
import BeatCard from "@/components/beats/BeatCard";
import AdminBeatAction from "./AdminBeatAction";
import ProducerAccessAction from "./ProducerAccessAction";
import PayoutAccountForm from "./PayoutAccountForm";
export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export const dynamic = "force-dynamic";
export default async function AdminPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login"); if (session.user.role !== "ADMIN") redirect("/");
  const filters = await searchParams;
  const page = Math.floor(Math.max(1, Math.min(1000, Number(filters.page) || 1)));
  const [applications, listed, reviews, items, producers, total] = await Promise.all([
    prisma.user.count({ where: { role: "PRODUCER", producerStatus: "APPLIED" } }),
    prisma.listing.count({ where: marketplaceWhere }),
    prisma.listing.count({ where: { rightsStatus: "REVIEW_REQUIRED" } }),
    prisma.listing.findMany({ orderBy: [{ reviewedAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * 20, take: 20, include: { beat: { include: { licensePlans: { where: { active: true } } } }, soundPack: { include: { licensePlans: { where: { active: true } } } }, producer: { select: { displayName: true, username: true, producerStatus: true } }, assets: { select: { type: true, sizeBytes: true } } } }),
    prisma.user.findMany({ where: { role: "PRODUCER" }, orderBy: [{ producerReviewedAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * 20, take: 20, select: { id: true, username: true, displayName: true, producerStatus: true, portfolioUrl: true, applicationNote: true, payoutAccountId: true } }),
    prisma.listing.count(),
  ]);
  return <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6"><p className="text-xs uppercase tracking-widest text-accent-300">Catalog operations</p><h1 className="mt-2 text-3xl font-semibold">Producers and catalog moderation</h1>
    <p className="mt-3 text-sm text-secondary">Payments {env.PAYMENTS_ENABLED ? "enabled" : "disabled"}. Approve producers; their uploads go live immediately. Moderate listings after publication. Readiness scores measure completeness and only order the marketplace, not musical quality or legal clearance.</p>
    <div className="mt-7 grid gap-3 sm:grid-cols-3">{[["Producer applications", applications], ["Marketplace sounds", listed], ["Rights holds", reviews]].map(([label, value]) => <div key={label} className="surface rounded-xl p-5"><p className="text-sm text-muted">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></div>)}</div>
    <section className="mt-10"><h2 className="text-xl font-semibold">Producer access</h2><p className="mt-1 text-xs text-muted">Approved producers publish straight to the marketplace. Suspending a producer hides all of their listings.</p><div className="mt-4 space-y-3">{producers.map((producer) => <article key={producer.id} className="surface rounded-xl p-5"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{producer.displayName} <span className="text-muted">@{producer.username}</span></h3><span className="text-xs text-accent-300">{producer.producerStatus}</span></div>{producer.portfolioUrl && <a href={producer.portfolioUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm text-accent-300">Open portfolio ↗</a>}<p className="my-3 whitespace-pre-wrap text-sm text-secondary">{producer.applicationNote || "No application note. Check the producer profile before approving."}</p><ProducerAccessAction userId={producer.id} status={producer.producerStatus} />{env.PAYMENTS_ENABLED && <div className="mt-4"><PayoutAccountForm userId={producer.id} initialValue={producer.payoutAccountId || ""} /></div>}</article>)}</div></section>
    <section className="mt-10"><h2 className="text-xl font-semibold">Listing moderation</h2><p className="mt-1 text-xs text-muted">Listings are already live. Feature standout work, keep a listing storefront-only, or unpublish/restrict it if there is a rights concern. Scores remain private.</p><div className="mt-5 grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => <article className="min-w-0" key={item.id}>
      <BeatCard allowSave={item.aiDisclosure !== "GENERATED" && item.status === "PUBLISHED" && item.rightsStatus === "DECLARED" && item.producer.producerStatus === "APPROVED"} beat={{ id: item.id, kind: item.kind, title: item.title, coverArt: item.coverArt, genre: item.genre, plays: item.plays, producer: item.producer, bpm: item.beat?.bpm ?? null, musicalKey: item.beat?.musicalKey ?? null, previewUrl: item.assets.some((asset) => asset.type === "PREVIEW") ? `/api/listings/${item.id}/preview` : null, licensePlans: item.kind === "BEAT" ? item.beat?.licensePlans ?? [] : (item.soundPack?.licensePlans ?? []).map((plan) => ({ price: plan.price, type: "SOUND_PACK" })) }} />
      <div className="surface mt-4 rounded-xl p-4"><div className="flex items-center justify-between gap-3"><p className="text-xs font-medium text-accent-300">Private review</p><span className="text-xs text-secondary">Readiness {item.qualityScore}/100</span></div>
      <progress className="mt-3 h-1.5 w-full accent-accent-300" value={item.qualityScore} max={100} aria-label="Listing readiness" />
      <p className="mt-3 text-xs text-secondary">{item.status.toLowerCase()} · {item.rightsStatus.replaceAll("_", " ").toLowerCase()} · {item.discoveryTier.toLowerCase()}</p>
      <details className="mt-4"><summary className="cursor-pointer text-sm font-medium">Review details and ranking</summary>
      <p className="mt-3 whitespace-pre-wrap text-sm text-secondary">{item.description}</p><p className="mt-3 text-xs text-muted">{item.region} · {item.instruments} · AI: {item.aiDisclosure} · Samples: {item.sampleDisclosure} · Producer: {item.producer.producerStatus}</p>
      <p className="mt-2 whitespace-pre-wrap rounded-lg bg-black/30 p-3 text-xs text-secondary">Private source / permission notes: {item.rightsEvidence || "No additional evidence supplied."}</p>
      <p className="mt-2 text-xs text-muted">Files: {item.assets.map((asset) => `${asset.type} (${Math.ceil(asset.sizeBytes / 1024)} KB)`).join(" · ")}</p>
      <AdminBeatAction listingId={item.id} status={item.status} rightsStatus={item.rightsStatus} discoveryTier={item.discoveryTier} reviewFeedback={item.reviewFeedback} />
      </details></div>
    </article>)}</div></section>
    <nav className="mt-8 flex justify-center gap-5 text-sm" aria-label="Review pages">{page > 1 && <Link href={`/admin?page=${page - 1}`}>← Previous</Link>}<span className="text-muted">Page {page}</span>{items.length === 20 || producers.length === 20 || page * 20 < total ? <Link href={`/admin?page=${page + 1}`}>Next →</Link> : null}</nav>
  </div>;
}
