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
import ManualPayoutAction from "./ManualPayoutAction";
import LinkSetup from "next/link";
import RefundButton from "./RefundButton";
import { formatPrice } from "@/lib/utils";
export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export const dynamic = "force-dynamic";
export default async function AdminPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login"); if (session.user.role !== "ADMIN") redirect("/");
  const filters = await searchParams;
  const page = Math.floor(Math.max(1, Math.min(1000, Number(filters.page) || 1)));
  const [applications, listed, reviews, items, producers, total, orders] = await Promise.all([
    prisma.user.count({ where: { role: "PRODUCER", producerStatus: "APPLIED" } }),
    prisma.listing.count({ where: marketplaceWhere }),
    prisma.listing.count({ where: { rightsStatus: "REVIEW_REQUIRED" } }),
    prisma.listing.findMany({ orderBy: [{ reviewedAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * 20, take: 20, include: { beat: { include: { licensePlans: { where: { active: true } } } }, soundPack: { include: { licensePlans: { where: { active: true } } } }, producer: { select: { displayName: true, username: true, producerStatus: true } }, assets: { select: { type: true, sizeBytes: true } } } }),
    prisma.user.findMany({ where: { role: "PRODUCER" }, orderBy: [{ producerReviewedAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * 20, take: 20, select: { id: true, username: true, displayName: true, producerStatus: true, portfolioUrl: true, applicationNote: true, payoutAccountId: true, payoutVerifiedAt: true } }),
    prisma.listing.count(),
    prisma.order.findMany({ where: { status: { not: "PENDING_PAYMENT" } }, orderBy: { createdAt: "desc" }, take: 25, select: { id: true, status: true, totalAmount: true, commission: true, producerAmount: true, createdAt: true, artist: { select: { username: true } }, producer: { select: { username: true } }, item: { select: { listing: { select: { title: true } }, beatLicensePlan: { select: { type: true } } } }, payment: { select: { providerPaymentId: true, refundStatus: true } }, payout: { select: { status: true, providerRef: true, manualTransferRef: true, recoveryDuePaise: true, eligibleAt: true, withheldPaise: true, holdReason: true } }, settlementMode: true } }),
  ]);
  return <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6"><p className="text-xs uppercase tracking-widest text-accent-300">Catalog operations</p><h1 className="mt-2 text-3xl font-semibold">Producers and catalog moderation</h1>
    <p className="mt-3 text-sm text-secondary">Payments {env.COMMERCE_MODE === "live" ? "live" : env.COMMERCE_MODE === "sandbox" ? "in Cashfree sandbox (listed test accounts only)" : "disabled"}. Approve producers; their uploads go live immediately. Moderate listings after publication. Readiness scores measure completeness and only order the marketplace, not musical quality or legal clearance.</p>
    <div className="mt-7 grid gap-3 sm:grid-cols-3">{[["Producer applications", applications], ["Marketplace sounds", listed], ["Rights holds", reviews]].map(([label, value]) => <div key={label} className="surface rounded-xl p-5"><p className="text-sm text-muted">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></div>)}</div>
    <section className="mt-10"><h2 className="section-title">Producer access</h2><p className="mt-1 text-xs text-muted">Approved producers publish straight to the marketplace. Suspending a producer hides all of their listings.</p><div className="mt-4 space-y-3">{producers.map((producer) => <article key={producer.id} className="surface rounded-xl p-5"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{producer.displayName} <span className="text-muted">@{producer.username}</span></h3><span className="text-xs text-accent-300">{producer.producerStatus}</span></div>{producer.portfolioUrl && <a href={producer.portfolioUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm text-accent-300">Open portfolio ↗</a>}<p className="my-3 whitespace-pre-wrap text-sm text-secondary">{producer.applicationNote || "No application note. Check the producer profile before approving."}</p><ProducerAccessAction userId={producer.id} status={producer.producerStatus} />{<div className="mt-4"><p className="mb-2 text-xs text-muted">Manual payout verification: {producer.payoutVerifiedAt ? "verified" : "required before checkout"}</p><PayoutAccountForm userId={producer.id} initialValue={producer.payoutAccountId || ""} /></div>}</article>)}</div></section>
    {<section className="mt-10"><h2 className="section-title">Recent orders</h2><LinkSetup href="/admin/payouts" className="mt-2 inline-block underline">All outstanding payouts and recoveries →</LinkSetup><p className="mt-1 text-xs text-muted">Reserve a manual payout before transferring from the approved settlement account. Mark paid only after bank confirmation. Refunds after payment create a producer recovery; review the full ledger, not only recent orders.</p>
      <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="text-xs text-muted"><tr><th className="py-2 pr-3">Order</th><th className="pr-3">Licence</th><th className="pr-3">Buyer → producer</th><th className="pr-3">Total / platform / producer</th><th className="pr-3">Status</th><th className="pr-3">Payout</th><th /></tr></thead>
      <tbody>{orders.map((order) => <tr key={order.id} className="border-t border-foreground/10 align-top"><td className="py-2 pr-3 font-mono text-xs">{order.id}<br /><span className="text-muted">{order.createdAt.toISOString().slice(0, 16).replace("T", " ")}</span></td><td className="pr-3">{order.item?.listing.title}<br /><span className="text-xs text-muted">{order.item?.beatLicensePlan?.type}</span></td><td className="pr-3">@{order.artist.username} → @{order.producer.username}</td><td className="pr-3">{formatPrice(order.totalAmount)} / {formatPrice(order.commission)} / {formatPrice(order.producerAmount)}</td><td className="pr-3">{order.status.toLowerCase()}{order.payment?.refundStatus ? <span className="block text-xs text-muted">refund {order.payment.refundStatus.toLowerCase()}</span> : null}</td><td className="pr-3">{order.payout ? <>{order.payout.status.toLowerCase()}{order.payout.providerRef ? <span className="block text-xs text-muted">legacy settlement {order.payout.providerRef}</span> : null}</> : "—"}{order.settlementMode === "MANUAL" && order.payout && <><p className="text-xs">Eligible {order.payout.eligibleAt?.toISOString().slice(0, 10)} · withheld ₹{(order.payout.withheldPaise / 100).toFixed(2)} · {order.payout.manualTransferRef ?? ""} {order.payout.holdReason ?? ""}</p><ManualPayoutAction orderId={order.id} amount={order.producerAmount} status={order.payout.status} recovery={order.payout.recoveryDuePaise} /></>}</td><td>{order.payment?.refundStatus === "PENDING" ? <RefundButton orderId={order.id} pending /> : (order.status === "PAID" || order.status === "CANCELLED") && order.payment?.providerPaymentId && order.payment.refundStatus !== "SUCCESS" ? <RefundButton orderId={order.id} /> : null}</td></tr>)}</tbody></table>
      {!orders.length && <p className="mt-3 text-sm text-muted">No completed orders yet.</p>}</div></section>}
    <section className="mt-10"><h2 className="section-title">Listing moderation</h2><p className="mt-1 text-xs text-muted">Listings are already live. Feature standout work, keep a listing storefront-only, or unpublish/restrict it if there is a rights concern. Scores remain private.</p><div className="mt-5 grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => <article className="min-w-0" key={item.id}>
      <BeatCard showKind allowSave={item.aiDisclosure !== "GENERATED" && item.status === "PUBLISHED" && item.rightsStatus === "DECLARED" && item.producer.producerStatus === "APPROVED"} beat={{ id: item.id, kind: item.kind, title: item.title, coverArt: item.coverArt, genre: item.genre, plays: item.plays, producer: item.producer, bpm: item.beat?.bpm ?? null, musicalKey: item.beat?.musicalKey ?? null, previewUrl: item.assets.some((asset) => asset.type === "PREVIEW") ? `/api/listings/${item.id}/preview` : null, licensePlans: item.kind === "BEAT" ? item.beat?.licensePlans ?? [] : (item.soundPack?.licensePlans ?? []).map((plan) => ({ price: plan.price, type: "SOUND_PACK" })) }} />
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
