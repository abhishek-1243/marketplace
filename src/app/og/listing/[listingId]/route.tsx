import { prisma } from "@/lib/prisma";
import { publicCatalogWhere } from "@/lib/catalog";
import { defaultCard, loadArtwork, renderCard } from "@/lib/og-card";

// Link-preview image for a public beat or sound pack: its cover art with the title and producer.
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ listingId: string }> }) {
  const { listingId } = await params;
  const listing = await prisma.listing.findFirst({
    where: { id: listingId, ...publicCatalogWhere },
    select: { title: true, kind: true, genre: true, coverArt: true, producer: { select: { displayName: true } }, beat: { select: { bpm: true, musicalKey: true } }, soundPack: { select: { sampleCount: true } } },
  }).catch(() => null);
  if (!listing) return defaultCard();
  const pack = listing.kind === "SOUND_PACK";
  const details = pack
    ? [listing.genre, listing.soundPack?.sampleCount ? `${listing.soundPack.sampleCount} sounds` : null]
    : [listing.genre, listing.beat?.bpm ? `${listing.beat.bpm} BPM` : null];
  return renderCard({
    kicker: `${pack ? "Sample pack" : "Beat"} · ${details.filter(Boolean).join(" · ")}`,
    title: listing.title,
    subtitle: [`by ${listing.producer.displayName}`, listing.beat?.musicalKey].filter(Boolean).join(" · "),
    artwork: await loadArtwork(listing.coverArt),
  });
}
