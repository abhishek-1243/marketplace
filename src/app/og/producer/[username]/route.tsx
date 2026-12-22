import { prisma } from "@/lib/prisma";
import { defaultCard, loadArtwork, renderCard } from "@/lib/og-card";

// Link-preview image for an approved producer's storefront.
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const producer = await prisma.user.findFirst({
    where: { username, role: "PRODUCER", producerStatus: "APPROVED" },
    select: { displayName: true, profileImage: true, genres: true },
  }).catch(() => null);
  if (!producer) return defaultCard();
  const genres = Array.isArray(producer.genres) ? producer.genres.filter((genre): genre is string => typeof genre === "string").slice(0, 3) : [];
  return renderCard({
    kicker: "Producer on Soundfuel",
    title: producer.displayName,
    subtitle: genres.length ? genres.join(" · ") : "Original beats and sample packs",
    artwork: await loadArtwork(producer.profileImage),
    round: true,
  });
}
