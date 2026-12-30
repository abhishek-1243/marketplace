import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import StorefrontView from "./StorefrontView";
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

  const socials = [
    producer.instagram && { label: "Instagram", href: `https://instagram.com/${encodeURIComponent(producer.instagram)}` },
    producer.youtube && { label: "YouTube", href: `https://youtube.com/@${encodeURIComponent(producer.youtube)}` },
    producer.spotify && { label: "Spotify", href: `https://open.spotify.com/artist/${encodeURIComponent(producer.spotify)}` },
  ].filter((link): link is { label: string; href: string } => Boolean(link));
  const counts = await prisma.listing.groupBy({ by: ["kind"], where: { ...publicCatalogWhere, producerId: producer.id }, _count: { _all: true } });
  const count = (value: string) => counts.find((row) => row.kind === value)?._count._all ?? 0;
  const banner = platformMedia(producer.banner);
  const profileImage = platformMedia(producer.profileImage);

  return <>
    <JsonLd data={[
      breadcrumbList([{ name: "Home", path: "/" }, { name: producer.displayName, path: `/${producer.username}` }]),
      producerProfile({ name: producer.displayName, path: `/${producer.username}`, description: producer.bio, image: profileImage, sameAs: socials.map((link) => link.href) }),
    ]} />
    <StorefrontView
      producer={{ id: producer.id, username: producer.username, displayName: producer.displayName, bio: producer.bio, followers: producer._count.followers, beats: count("BEAT"), packs: count("SOUND_PACK") }}
      banner={banner} profileImage={profileImage} isFollowing={isFollowing} kind={kind} listings={producer.listings.map(serializeCatalogItem)} />
  </>;}
