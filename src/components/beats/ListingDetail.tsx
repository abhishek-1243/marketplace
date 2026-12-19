import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { catalogSelect, publicCatalogWhere, serializeCatalogItem } from "@/lib/catalog";
import BeatCard from "@/components/beats/BeatCard";
import SaveSoundButton from "@/components/beats/SaveSoundButton";
import { formatPrice } from "@/lib/utils";
import { commerceAllowed } from "@/lib/env";
import type { Metadata } from "next";

export async function listingMetadata(listingId: string, kind: "BEAT" | "SOUND_PACK"): Promise<Metadata> {
  const listing = await prisma.listing.findFirst({ where: { id: listingId, kind, ...publicCatalogWhere }, select: { title: true, genre: true, producer: { select: { displayName: true } } } });
  if (!listing) {
    const session = await getServerSession(authOptions);
    if (!session) return { title: "Sound not found" };
    const privateListing = await prisma.listing.findFirst({ where: { id: listingId, kind, ...(session.user.role === "ADMIN" ? {} : { producerId: session.user.id }) }, select: { title: true } });
    return { title: privateListing ? `${privateListing.title} · Private preview` : "Sound not found", robots: { index: false, follow: false } };
  }
  const description = `${listing.genre} ${kind === "SOUND_PACK" ? "sound pack" : "beat"} by ${listing.producer.displayName} on Soundfuel.`;
  return { title: `${listing.title} by ${listing.producer.displayName}`, description, openGraph: { title: listing.title, description } };
}

export default async function ListingDetail({ listingId, kind }: { listingId: string; kind: "BEAT" | "SOUND_PACK" }) {
  const session = await getServerSession(authOptions);
  const access = session?.user.role === "ADMIN" ? {} : session ? { OR: [publicCatalogWhere, { producerId: session.user.id }] } : publicCatalogWhere;
  const record = await prisma.listing.findFirst({ where: { id: listingId, kind, ...access }, select: { ...catalogSelect, status: true, rightsStatus: true, producer: { select: { ...catalogSelect.producer.select, producerStatus: true, role: true } } } });
  if (!record) notFound();
  const sound = serializeCatalogItem(record);
  const saved = session ? await prisma.favorite.findUnique({ where: { userId_listingId: { userId: session.user.id, listingId: sound.id } }, select: { id: true } }) : null;
  const publiclyAvailable = record.status === "PUBLISHED" && record.rightsStatus === "DECLARED" && record.aiDisclosure !== "GENERATED" && record.producer.producerStatus === "APPROVED" && record.producer.role === "PRODUCER";
  const pack = sound.kind === "SOUND_PACK";
  return <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
    <Link href={pack ? "/sound-packs" : "/beats"} className="text-sm text-secondary hover:text-foreground">← Explore {pack ? "sound packs" : "beats"}</Link>
    {!publiclyAvailable && <p role="status" className="surface mt-6 rounded-xl p-4 text-sm text-secondary">Private preview · {record.status.toLowerCase()} · Visible to the creator and Soundfuel reviewers.</p>}
    <div className="mt-7 grid gap-8 md:grid-cols-[280px_1fr]">
      <BeatCard beat={sound} allowSave={publiclyAvailable} />
      <section><p className="text-xs uppercase tracking-widest text-accent-300">{pack ? "Original sound pack" : "Independent beat"}</p>
        <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">{sound.title}</h1>
        <Link href={`/${sound.producer.username}`} className="mt-2 inline-block text-secondary hover:underline underline-offset-4">By {sound.producer.displayName}</Link>
        <p className="mt-5 whitespace-pre-wrap leading-7 text-secondary">{sound.description}</p>
        <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
          {[["Influence / region", sound.region], ["Instruments", sound.instruments], ["Genre", sound.genre], ["Contents", pack ? `${sound.sampleCount ?? "—"} sounds` : [sound.bpm && `${sound.bpm} BPM`, sound.musicalKey].filter(Boolean).join(" · ")]].map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="mt-1">{value || "Not specified"}</dd></div>)}
        </dl>
        {sound.aiDisclosure === "ASSISTED" && <p className="mt-4 text-xs text-muted">Producer declares AI-assisted production tools. Substantially generated audio is not eligible for this catalog.</p>}
        <div className="mt-7 flex flex-wrap items-center gap-3">{publiclyAvailable && <SaveSoundButton listingId={sound.id} initialSaved={Boolean(saved)} />}
          {publiclyAvailable && commerceAllowed(session?.user.email) && !pack ? <Link className="soundfuel-button" href={`/checkout/${sound.id}`}>Review licence</Link> : <button disabled className="soundfuel-button disabled:cursor-not-allowed disabled:opacity-50">Purchases opening later</button>}
        </div>
        <p className="mt-3 text-xs text-muted">Catalog preview. Listening does not grant a licence or access to production files.</p>
      </section>
    </div>
    <section className="surface mt-10 rounded-2xl p-6">
      <h2 className="section-title">{pack ? "Pack pricing preview" : "Licence pricing preview"}</h2>
      <p className="mt-2 text-sm text-secondary">Indicative producer prices. No payment, licence acceptance or download is available during preview. Final terms and applicable taxes will be shown before purchases open.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">{sound.licensePlans.map((plan) => <div key={plan.type} className="rounded-xl border border-foreground/[.125] p-4"><p className="text-sm text-secondary">{plan.type === "SOUND_PACK" ? "Sound pack" : `${plan.type.toLowerCase()} licence`}</p><p className="mt-2 text-xl font-semibold">{formatPrice(plan.price)}</p></div>)}</div>
      <p className="mt-5 text-xs text-muted">Producers declare their rights and sources. A listing is not a guarantee of copyright ownership. <Link className="text-accent-300" href="/copyright">Report a rights concern</Link>.</p>
    </section>
  </div>;
}
