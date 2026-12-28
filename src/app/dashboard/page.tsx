import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { scoreReadiness } from "@/lib/catalog-policy";
import { catalogKind, listingHref } from "@/lib/listing-kind";
import { fallbackCover } from "@/lib/cover-art";
import { listingState, releaseChecklist } from "@/lib/studio";
import StudioDashboard, { type StudioItem } from "./StudioDashboard";
import StudioHero, { type HeroProps } from "./StudioHero";
import DraftHero from "./DraftHero";
import styles from "./studio.module.css";
export const metadata: Metadata = { title: "Creator studio", robots: { index: false } };

export const dynamic = "force-dynamic";

const PLAN_LABELS: Record<string, string> = { BASIC: "Basic", PREMIUM: "Premium", EXCLUSIVE: "Exclusive" };
const tagList = (tags: unknown) => (Array.isArray(tags) ? tags.filter((tag): tag is string => typeof tag === "string") : []);

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const kind = catalogKind((await searchParams).kind);
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "PRODUCER") redirect("/apply");
  const producer = await prisma.user.findUnique({ where: { id: session.user.id }, select: { producerStatus: true, username: true, displayName: true, cashfreeVendorId: true } });
  if (!producer) redirect("/login");
  const listings = await prisma.listing.findMany({ where: { producerId: session.user.id, kind }, include: { beat: { include: { licensePlans: { where: { active: true }, orderBy: { price: "asc" } } } }, soundPack: { include: { licensePlans: { where: { active: true }, orderBy: { price: "asc" } } } }, assets: { select: { type: true } } }, orderBy: { createdAt: "desc" }, take: 100 });
  const approved = producer.producerStatus === "APPROVED";

  const items: StudioItem[] = listings.map((item) => {
    const assetTypes = item.assets.map((asset) => asset.type);
    const tags = tagList(item.tags);
    const state = listingState({ ...item, producerStatus: producer.producerStatus });
    const plans = item.kind === "BEAT" ? (item.beat?.licensePlans ?? []).map((plan) => ({ label: PLAN_LABELS[plan.type] ?? plan.type, price: plan.price, type: plan.type })) : (item.soundPack?.licensePlans ?? []).map((plan) => ({ label: "Pack licence", price: plan.price, type: "SOUND_PACK" }));
    return {
      id: item.id, kind: item.kind, title: item.title, coverArt: item.coverArt || fallbackCover(item.id), hasArtwork: Boolean(item.coverArt), genre: item.genre,
      bpm: item.beat?.bpm ?? null, musicalKey: item.beat?.musicalKey ?? null, sampleCount: item.soundPack?.sampleCount ?? null, plays: item.plays,
      state, tier: item.discoveryTier, plans,
      checklist: releaseChecklist(item.kind, assetTypes, Boolean(item.coverArt)),
      previewUrl: assetTypes.includes("PREVIEW") ? `/api/listings/${item.id}/preview` : null,
      publicHref: state.group === "published" ? listingHref(item) : null,
      rightsNote: item.rightsStatus === "DECLARED" ? "Rights declaration recorded. It does not certify ownership or clearance." : state.detail,
      reviewFeedback: item.reviewFeedback,
      suggestions: scoreReadiness({ ...item, ...item.beat, ...item.soundPack, tags, assetTypes }).suggestions,
      editable: approved && item.status !== "SOLD" ? { title: item.title, description: item.description, region: item.region, instruments: item.instruments, tags } : null,
    };
  });

  const art = fallbackCover(`studio:${producer.username}`);
  const hero: HeroProps | null = producer.producerStatus === "APPLIED"
    ? { art, title: "Your application is with our team", text: "We review your portfolio before enabling uploads. No payment or bank details are needed. Complete your profile while you wait.", steps: [{ label: "Apply", done: true }, { label: "Review", done: false }, { label: "Publish", done: false }], cta: { href: "/dashboard/settings", label: "Complete profile" } }
    : producer.producerStatus === "SUSPENDED"
      ? { art, title: "Publishing is paused", text: "Your listings are not publicly accessible while your account is reviewed. Contact the team to resolve it.", cta: { href: "/contact", label: "Contact the team" } }
      : !listings.length
        ? { art, title: "Publish your first release", text: "Add artwork, a listening preview and your master, then set your licence prices. It goes live on your storefront straight away.", steps: [{ label: "Files", done: false }, { label: "Details", done: false }, { label: "Publish", done: false }], cta: { href: "/dashboard/upload", label: "Start upload" } }
        : !producer.cashfreeVendorId
          ? { art, title: "Set up payouts before your first sale", text: "We link your bank account through Cashfree, so your share reaches you automatically after each sale. Contact us to set it up.", cta: { href: "/contact", label: "Set up payouts" } }
          : null;
  const fallback = hero ? <StudioHero {...hero} /> : null;

  const header = <header className={styles.header}>
    <div>
      <p className={styles.eyebrow}>Creator studio</p>
      <h1 className={styles.title}>{approved ? "Ready for your next release?" : producer.producerStatus === "SUSPENDED" ? "Your studio" : "Your studio is almost ready"}</h1>
      <p className={styles.welcome}>{approved || producer.producerStatus === "SUSPENDED" ? "Welcome back" : "Welcome"}, {producer.displayName}.</p>
    </div>
    <div className={styles.headerActions}>
      {approved ? <>
        <Link href={`/${producer.username}`} className={styles.ghostButton}>View storefront</Link>
        <Link href="/dashboard/upload" className="soundfuel-button"><Plus size={18} strokeWidth={2.25} aria-hidden="true" />Upload</Link>
      </> : <Link href="/dashboard/settings" className={styles.ghostButton}>Profile settings</Link>}
    </div>
  </header>;

  return <div className={styles.page}>
    <StudioDashboard kind={kind} items={items} producer={{ displayName: producer.displayName, username: producer.username }} header={header} hero={approved ? <DraftHero>{fallback}</DraftHero> : fallback} />
  </div>;
}
