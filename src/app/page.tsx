import { prisma } from "@/lib/prisma";
import { catalogSelect, marketplaceWhere, serializeCatalogItem } from "@/lib/catalog";
import { fallbackCover } from "@/lib/cover-art";
import type { Metadata } from "next";
import LandingPage, { type Category, type Collection } from "@/components/home/LandingPage";
import JsonLd from "@/components/seo/JsonLd";
import { env } from "@/lib/env";
import { legalValues } from "@/lib/legal-config";
import { pageMetadata } from "@/lib/seo";
import { STATIC_PAGES } from "@/lib/seo-pages";
import { organization, website } from "@/lib/structured-data";

export const dynamic = "force-dynamic";

const homeSeo = () => (env.COMMERCE_MODE === "live" ? STATIC_PAGES.homeLive : STATIC_PAGES.home);

export function generateMetadata(): Metadata {
  return pageMetadata(homeSeo());
}

/** Official profiles for Organization.sameAs, from SEO_SAME_AS (comma-separated https URLs). */
const sameAs = () => (process.env.SEO_SAME_AS ?? "").split(",").map((url) => url.trim()).filter((url) => /^https:\/\/[^\s]+$/.test(url));

// Instruments shown in the "Instruments" tab; counts come from listings whose instruments mention them.
const INSTRUMENTS = ["Tabla", "Dhol", "Sitar", "Sarangi", "Bansuri", "Shehnai", "Santoor", "Veena", "Harmonium", "Ghatam", "Tumbi", "Nadaswaram"];
const plural = (count: number, one: string, many: string) => `${count.toLocaleString("en-IN")} ${count === 1 ? one : many}`;

export default async function HomePage() {
  const [trending, fresh, genreCounts, genreCovers, instrumentRows, cheapest] = await Promise.all([
    prisma.listing.findMany({ where: marketplaceWhere, select: catalogSelect, orderBy: [{ plays: "desc" }, { createdAt: "desc" }, { id: "desc" }], take: 8 }),
    prisma.listing.findMany({ where: marketplaceWhere, select: catalogSelect, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 8 }),
    prisma.listing.groupBy({ by: ["kind", "genre"], where: marketplaceWhere, _count: { _all: true } }),
    prisma.listing.findMany({ where: { ...marketplaceWhere, coverArt: { not: null } }, distinct: ["kind", "genre"], orderBy: [{ plays: "desc" }, { id: "desc" }], select: { kind: true, genre: true, coverArt: true } }),
    prisma.listing.findMany({ where: { ...marketplaceWhere, instruments: { not: null } }, select: { kind: true, instruments: true, coverArt: true }, orderBy: [{ plays: "desc" }, { id: "desc" }], take: 2000 }),
    prisma.listing.aggregate({ where: { ...marketplaceWhere, startingPrice: { gt: 0 } }, _min: { startingPrice: true } }),
  ]);

  const coverFor = (kind: string, genre: string) => genreCovers.find((row) => row.kind === kind && row.genre === genre)?.coverArt || fallbackCover(`${kind}:${genre}`);
  const genreCategories = (kind: "BEAT" | "SOUND_PACK"): Category[] => {
    const rows = genreCounts.filter((row) => row.kind === kind).sort((a, b) => b._count._all - a._count._all);
    const [one, many, base] = kind === "BEAT" ? ["beat", "beats", "/beats"] : ["sound pack", "sound packs", "/sound-packs"];
    const total = rows.reduce((sum, row) => sum + row._count._all, 0);
    const cards = rows.slice(0, 11).map((row) => ({ name: row.genre, count: plural(row._count._all, one, many), href: `${base}?genre=${encodeURIComponent(row.genre)}`, cover: coverFor(kind, row.genre) }));
    return cards.length ? [...cards, { name: kind === "BEAT" ? "All genres" : "All sound packs", count: plural(total, one, many), href: base, cover: fallbackCover(base) }] : [];
  };
  const instruments: Category[] = INSTRUMENTS.map((name) => {
    const matches = instrumentRows.filter((row) => new RegExp(`\\b${name}\\b`, "i").test(row.instruments ?? ""));
    return { name, total: matches.length, count: plural(matches.length, "sound", "sounds"), href: `/beats?q=${encodeURIComponent(name)}`, cover: matches.find((row) => row.coverArt)?.coverArt || fallbackCover(name) };
  }).filter((entry) => entry.total > 0).sort((a, b) => b.total - a.total).map(({ total: _total, ...entry }) => entry);

  // Collections: the biggest genres, each with up to four of its most played covers.
  const topGenres = genreCounts.toSorted((a, b) => b._count._all - a._count._all).slice(0, 6);
  const collectionCovers = await Promise.all(topGenres.map((row) => prisma.listing.findMany({ where: { ...marketplaceWhere, kind: row.kind, genre: row.genre }, select: { id: true, coverArt: true }, orderBy: [{ plays: "desc" }, { id: "desc" }], take: 4 })));
  const collections: Collection[] = topGenres.map((row, index) => {
    const images = collectionCovers[index].map((item) => item.coverArt || fallbackCover(item.id));
    while (images.length < 4) images.push(fallbackCover(`${row.genre}:${images.length}`));
    const pack = row.kind === "SOUND_PACK";
    return { title: pack ? `${row.genre} sound packs` : row.genre, note: plural(row._count._all, pack ? "sound pack" : "beat", pack ? "sound packs" : "beats"), href: `${pack ? "/sound-packs" : "/beats"}?genre=${encodeURIComponent(row.genre)}`, cover: images[0], thumbs: images.slice(1, 4) };
  });

  const legal = legalValues();
  const description = homeSeo().description;
  return <>
    <JsonLd data={[organization({ description, email: legal["SUPPORT EMAIL"], phone: legal["CONTACT PHONE"], sameAs: sameAs() }), website(description)]} />
    <LandingPage
    trending={trending.map(serializeCatalogItem)}
    fresh={fresh.map(serializeCatalogItem)}
    categories={{ beats: genreCategories("BEAT"), packs: genreCategories("SOUND_PACK"), instruments }}
    collections={collections}
    lowestPrice={cheapest._min.startingPrice}
    />
  </>;
}
