import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatNumber } from "@/lib/utils";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import StorefrontBeats from "./StorefrontBeats";
import StorefrontActions from "./StorefrontActions";
import { catalogSelect, publicCatalogWhere, serializeCatalogItem } from "@/lib/catalog";
import { catalogKind } from "@/lib/listing-kind";
import { pageMetadata } from "@/lib/seo";
import { producerDescription } from "@/lib/seo-listing";
import { breadcrumbList, producerProfile } from "@/lib/structured-data";
import JsonLd from "@/components/seo/JsonLd";
import { env } from "@/lib/env";
import { isPlatformMediaUrl } from "@/lib/web-url";

// Older profiles may still hold an external image URL; only render media served from our own CDN.
const platformMedia = (url: string | null) => (url && isPlatformMediaUrl(url, env.AWS_CLOUDFRONT_URL) ? url : null);

export const dynamic = "force-dynamic";

export async function generateMetadata({ params, searchParams }: { params: Promise<{ username: string }>; searchParams: Promise<{ kind?: string }> }): Promise<Metadata> {
  const { username } = await params;
  const kind = catalogKind((await searchParams).kind);
  const producer = await prisma.user.findFirst({ where: { username, role: "PRODUCER", producerStatus: "APPROVED" }, select: { id: true, displayName: true, bio: true, updatedAt: true } });
  if (!producer) return { title: "Producer not found", robots: { index: false, follow: false } };
  const counts = await prisma.listing.groupBy({ by: ["kind"], where: { ...publicCatalogWhere, producerId: producer.id }, _count: { _all: true } });
  const count = (value: string) => counts.find((row) => row.kind === value)?._count._all ?? 0;
  const beats = count("BEAT");
  const packs = count("SOUND_PACK");
  const packsView = kind === "SOUND_PACK";
  return pageMetadata({
    // Like an Apple Music artist page ("Álvaro Díaz - Apple Music").
    title: packsView ? `${producer.displayName} - Sound Packs` : producer.displayName,
    description: producerDescription({ name: producer.displayName, bio: producer.bio, beats, packs }),
    path: packsView ? `/${username}?kind=SOUND_PACK` : `/${username}`,
    image: { url: `/og/producer/${username}?v=${producer.updatedAt.getTime()}`, alt: `${producer.displayName}, producer on Soundfuel` },
    type: "profile",
    // A storefront with nothing public in this view is thin content: visitors can open it, search engines skip it.
    noindex: (packsView ? packs : beats) === 0,
  });
}

export default async function ProducerStorefront({
  params, searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const { username } = await params;
  const kind = catalogKind((await searchParams).kind);
  const producer = await prisma.user.findUnique({
    where: { username },
    include: {
      listings: {
        where: { ...publicCatalogWhere, kind },
        select: catalogSelect,
        orderBy: { createdAt: "desc" },
        take: 100,
      },
      _count: { select: { followers: true } },
    },
  });

  if (!producer || producer.role !== "PRODUCER" || producer.producerStatus !== "APPROVED") return notFound();

  const session = await getServerSession(authOptions);
  const currentUserId = session?.user.id;

  let isFollowing = false;
  if (currentUserId) {
    const follow = await prisma.follow.findUnique({
      where: { followerId_followingId: { followerId: currentUserId, followingId: producer.id } },
    });
    isFollowing = !!follow;
  }

  const genres = Array.isArray(producer.genres) ? producer.genres.filter((item): item is string => typeof item === "string") : [];
  const socials = [
    producer.instagram && `https://instagram.com/${encodeURIComponent(producer.instagram)}`,
    producer.youtube && `https://youtube.com/@${encodeURIComponent(producer.youtube)}`,
    producer.spotify && `https://open.spotify.com/artist/${encodeURIComponent(producer.spotify)}`,
  ].filter((link): link is string => Boolean(link));
  const banner = platformMedia(producer.banner);
  const profileImage = platformMedia(producer.profileImage);

  return (
    <div className="min-h-screen">
      <JsonLd data={[
        breadcrumbList([{ name: "Home", path: "/" }, { name: producer.displayName, path: `/${producer.username}` }]),
        producerProfile({ name: producer.displayName, path: `/${producer.username}`, description: producer.bio, image: profileImage, sameAs: socials }),
      ]} />
      <div className="relative h-48 sm:h-64 bg-gradient-to-b from-zinc-800 to-black overflow-hidden">
        {banner && (
          <img
            src={banner}
            alt=""
            className="w-full h-full object-cover opacity-40"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent" />
      </div>

      <div className="site-shell -mt-16 relative z-10">
        <div className="flex flex-col sm:flex-row items-start gap-5">
          <div className="w-[180px] h-[180px] rounded-xl bg-raised overflow-hidden shadow-2xl shrink-0">
            {profileImage ? (
              <img
                src={profileImage}
                alt={producer.displayName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-4xl font-semibold text-muted">
                {producer.displayName[0]}
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 pt-4">
            <p className="text-[11px] font-medium text-secondary uppercase tracking-widest">Producer</p>
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight mt-1">{producer.displayName}</h1>
            {genres.length > 0 && (
              <div className="flex items-center gap-2 mt-2">
                {genres.map((g: string) => (
                  <span key={g} className="px-2.5 py-0.5 bg-foreground/[0.06] rounded text-[12px] text-secondary">{g}</span>
                ))}
              </div>
            )}
            {producer.bio && (
              <p className="mt-3 text-[13px] text-secondary max-w-lg leading-relaxed">{producer.bio}</p>
            )}
            <div className="flex items-center gap-4 mt-3 text-[13px] text-muted">
              <span>{formatNumber(producer._count.followers)} followers</span>
              <span className="w-1 h-1 rounded-full bg-raised" />
              <span>{producer.listings.length} {kind === "BEAT" ? "beats" : "sound packs"}</span>
            </div>

            <div className="mt-4">
              <StorefrontActions
                producerId={producer.id}
                producerUsername={producer.username}
                isFollowing={isFollowing}
              />
            </div>
          </div>
        </div>

        <div className="mt-10">
          <nav aria-label="Storefront product type" className="mb-5 flex gap-3"><Link href={`/${producer.username}?kind=BEAT`} className="filter-chip" aria-current={kind === "BEAT" ? "page" : undefined}>Beats</Link><Link href={`/${producer.username}?kind=SOUND_PACK`} className="filter-chip" aria-current={kind === "SOUND_PACK" ? "page" : undefined}>Sound packs</Link></nav>
          <h2 className="section-title mb-2">{kind === "BEAT" ? "Beats" : "Sound packs"}</h2>
          <p className="mb-4 text-xs text-muted">Original work by {producer.displayName}, an approved Soundfuel producer.</p>
          <StorefrontBeats
            beats={producer.listings.map(serializeCatalogItem)}
          />
        </div>

        {(producer.instagram || producer.youtube || producer.spotify) && (
          <div className="mt-10 pb-8">
            <h2 className="section-title mb-3">Links</h2>
            <div className="flex flex-wrap gap-2">
              {producer.instagram && (
                <a
                  href={`https://instagram.com/${encodeURIComponent(producer.instagram)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-foreground/[0.06] hover:bg-foreground/[0.1] rounded-full text-[13px] text-secondary hover:text-foreground"
                >
                  Instagram
                </a>
              )}
              {producer.youtube && (
                <a
                  href={`https://youtube.com/@${encodeURIComponent(producer.youtube)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-foreground/[0.06] hover:bg-foreground/[0.1] rounded-full text-[13px] text-secondary hover:text-foreground"
                >
                  YouTube
                </a>
              )}
              {producer.spotify && (
                <a
                  href={`https://open.spotify.com/artist/${encodeURIComponent(producer.spotify)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-foreground/[0.06] hover:bg-foreground/[0.1] rounded-full text-[13px] text-secondary hover:text-foreground"
                >
                  Spotify
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
