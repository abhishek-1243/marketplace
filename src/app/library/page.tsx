import type { Metadata } from "next";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import LibraryBeatRow from "./LibraryBeatRow";
import HomeBeats from "@/components/home/HomeBeats";
import { catalogSelect, publicCatalogWhere, serializeCatalogItem } from "@/lib/catalog";
import { catalogKind } from "@/lib/listing-kind";
import styles from "./library.module.css";
export const metadata: Metadata = { title: "Library", robots: { index: false } };

export const dynamic = "force-dynamic";
export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  const kind = catalogKind((await searchParams).kind);
  const label = kind === "BEAT" ? "beats" : "sound packs";
  const favorites = await prisma.favorite.findMany({ where: { userId: session.user.id, listing: { ...publicCatalogWhere, kind } }, orderBy: { createdAt: "desc" }, take: 100, select: { listing: { select: catalogSelect } } });
  const orders = await prisma.order.findMany({
    where: { artistId: session.user.id, status: "PAID", entitlement: { active: true }, item: { listing: { kind } } },
    include: { item: { include: { listing: { include: { producer: { select: { displayName: true, username: true } }, assets: { where: { type: "PREVIEW" }, select: { id: true } } } }, beatLicensePlan: true, soundPackLicensePlan: true } }, agreement: { select: { id: true, contentHash: true } } },
    orderBy: { createdAt: "desc" },
  });
  const rows = orders.flatMap((order) => {
    if (!order.item) return [];
    const { listing, beatLicensePlan } = order.item;
    const plan = listing.kind === "SOUND_PACK" ? { type: "SOUND_PACK", includesMp3: false, includesWav: false, includesStems: false } : beatLicensePlan;
    if (!plan) return [];
    return [<LibraryBeatRow key={order.id} order={{ id: order.id, createdAt: order.createdAt.toISOString(), beat: { ...listing, previewUrl: listing.assets.length ? `/api/listings/${listing.id}/preview` : null }, licensePlan: { ...plan, price: order.item.price }, agreement: order.agreement }} />];
  });
  return <div className="site-shell py-8">
    <nav className={styles.kinds} aria-label="Library product type"><Link href="/library?kind=BEAT" className={styles.kind} aria-current={kind === "BEAT" ? "page" : undefined}>Beats</Link><Link href="/library?kind=SOUND_PACK" className={styles.kind} aria-current={kind === "SOUND_PACK" ? "page" : undefined}>Sound packs</Link></nav>
    <h1 className={styles.heading}>Your licensed {label}</h1>
    <p className={styles.sub}>Download your files, licence agreements and receipts any time.</p>
    {rows.length ? <div className={styles.list}>{rows}</div> : <p className={styles.empty}>No licensed {label} yet. <Link href={kind === "BEAT" ? "/beats" : "/sound-packs"}>Browse {label}</Link></p>}
    <h2 className={styles.heading}>Saved {label}</h2>
    {favorites.length ? <div className={styles.saved}><HomeBeats beats={favorites.map(({ listing }) => serializeCatalogItem(listing))} /></div> : <p className={styles.sub}>Save {label} you like to find them here.</p>}
  </div>;
}
