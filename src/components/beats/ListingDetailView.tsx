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
    <Link href={pack ? "/sound-packs" : "/beats"} className="text-[.9375rem] text-secondary hover:text-foreground">← {pack ? "Sound packs" : "Beats"}</Link>
    {structuredData}
    {!publiclyAvailable && <p role="status" className="surface mt-6 rounded-xl p-4 text-[.9375rem] text-secondary">Not public ({status.toLowerCase()}). Only you and Soundfuel reviewers can see this listing.</p>}
    <div className="mt-7 grid gap-8 md:grid-cols-[280px_1fr] md:items-start">
      <BeatCard beat={sound} allowSave={publiclyAvailable} artworkOnly />
      <section>
        <h1 className="text-3xl font-semibold sm:text-4xl">{sound.title}</h1>
        <Link href={`/${sound.producer.username}`} className="mt-2 inline-block text-lg text-secondary hover:underline underline-offset-4">{sound.producer.displayName}</Link>
        {sound.description && <p className="mt-5 max-w-2xl whitespace-pre-wrap text-base leading-7 text-secondary">{sound.description}</p>}
        <dl className="mt-6 grid grid-cols-2 gap-4">
          {[["Influence / region", sound.region], ["Instruments", sound.instruments], ["Genre", sound.genre], ["Contents", pack ? `${sound.sampleCount ?? "—"} sounds` : [sound.bpm && `${sound.bpm} BPM`, sound.musicalKey].filter(Boolean).join(" · ")]].map(([label, value]) => <div key={label}><dt className="text-sm text-secondary">{label}</dt><dd className="mt-1 text-[.9375rem]">{value || "Not specified"}</dd></div>)}
        </dl>
        {sound.aiDisclosure === "ASSISTED" && <p className="mt-3 text-sm text-secondary">Made with AI-assisted tools.</p>}
        <div className="mt-7 flex flex-wrap items-center gap-3">
          {canBuy ? <Link className="soundfuel-button" href={`/checkout/${sound.id}`}>{fromPrice !== null ? `License from ${formatPrice(fromPrice)}` : `License this ${pack ? "pack" : "beat"}`}</Link> : <a className="soundfuel-button" href="#licence-options">{pack ? "See licence" : "See licences"}</a>}
          {publiclyAvailable && <SaveSoundButton listingId={sound.id} initialSaved={saved} />}
        </div>
      </section>
    </div>
    <LicenceOptions listingId={sound.id} pack={pack} plans={plans} canBuy={canBuy} status={publiclyAvailable && !canBuy ? "Purchases open soon. Save it to find it again." : undefined} />
    <p className="mt-8 text-sm"><Link className="text-secondary underline underline-offset-4 hover:text-foreground" href="/copyright">Report this listing</Link></p>
  </div>;
}
