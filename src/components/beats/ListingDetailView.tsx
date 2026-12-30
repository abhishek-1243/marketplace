import Link from "next/link";
import BeatCard, { type CatalogCardItem } from "@/components/beats/BeatCard";
import SaveSoundButton from "@/components/beats/SaveSoundButton";
import LicenceOptions from "@/components/beats/LicenceOptions";
import { formatPrice } from "@/lib/utils";
import type { DisplayPlan } from "@/lib/licence-display";

export type ListingViewSound = CatalogCardItem & { href: string; description: string | null; region: string | null; instruments: string | null; aiDisclosure: string; producer: { displayName: string; username: string } };

/** The listing page without data access, so it renders the same from the database or from review fixtures. */
export default function ListingDetailView({ sound, status, publiclyAvailable, canBuy, saved, plans, structuredData }: {
  sound: ListingViewSound; status: string; publiclyAvailable: boolean; canBuy: boolean; saved: boolean;
  plans: (DisplayPlan & { id: string })[]; structuredData?: React.ReactNode;
}) {
  const pack = sound.kind === "SOUND_PACK";
  const fromPrice = plans.length ? Math.min(...plans.map((plan) => plan.price)) : null;
  return <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
    <Link href={pack ? "/sound-packs" : "/beats"} className="text-sm text-secondary hover:text-foreground">← Explore {pack ? "sound packs" : "beats"}</Link>
    {structuredData}
    {!publiclyAvailable && <p role="status" className="surface mt-6 rounded-xl p-4 text-sm text-secondary">Not public · {status.toLowerCase()} · Only the producer and Soundfuel reviewers can see this listing.</p>}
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
        <div className="mt-7 flex flex-wrap items-center gap-3">
          {canBuy ? <Link className="soundfuel-button" href={`/checkout/${sound.id}`}>{fromPrice !== null ? `License from ${formatPrice(fromPrice)}` : `License this ${pack ? "pack" : "beat"}`}</Link> : <a className="soundfuel-button" href="#licence-options">{pack ? "See licence" : "See licence options"}</a>}
          {publiclyAvailable && <SaveSoundButton listingId={sound.id} initialSaved={saved} />}
        </div>
        <p className="mt-3 text-xs text-muted">Listening is free. You need a licence to use this {pack ? "pack" : "beat"} in your own music or videos. Questions? <Link href="/contact" className="underline">Contact Soundfuel</Link>.</p>
      </section>
    </div>
    <LicenceOptions listingId={sound.id} pack={pack} plans={plans} canBuy={canBuy} status={publiclyAvailable && !canBuy ? `${pack ? "Sound pack purchases" : "Online licence purchases"} open soon. Save this ${pack ? "pack" : "beat"} to find it again when they do.` : undefined} />
    <p className="mt-6 text-xs text-muted">Producers declare their rights and sources. A listing is not a guarantee of copyright ownership. <Link className="text-accent-300" href="/copyright">Report a rights concern</Link>.</p>
  </div>;
}
