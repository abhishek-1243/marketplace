import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { catalogOrder, catalogSelect, marketplaceWhere, serializeCatalogItem, trendingOrder } from "@/lib/catalog";
import { CATALOG_PAGE_SIZE, catalogWhere, parseCatalogParams, showsResultsFirst, type CatalogParams } from "@/lib/catalog-filters";
import { GENRES } from "@/lib/catalog-policy";
import { fallbackCover } from "@/lib/cover-art";
import type { ListingKind } from "@/lib/listing-kind";
import CatalogView, { type BrowseData } from "./CatalogView";

export type CatalogFilters = CatalogParams;

export default async function CatalogPage({ kind, filters }: { kind: ListingKind; filters: CatalogParams }) {
  const query = parseCatalogParams(filters, kind);
  const base = { ...marketplaceWhere, kind };
  const where = { ...base, ...catalogWhere(query) };
  const browse = !showsResultsFirst(query);
  const [items, total, featured, popular, genreCounts] = await Promise.all([
    prisma.listing.findMany({ where, orderBy: catalogOrder(query.sort), skip: (query.page - 1) * CATALOG_PAGE_SIZE, take: CATALOG_PAGE_SIZE, select: catalogSelect }),
    prisma.listing.count({ where }),
    browse ? prisma.listing.findMany({ where: { ...base, discoveryTier: "FEATURED" }, orderBy: catalogOrder(), take: 12, select: catalogSelect }) : [],
    browse ? prisma.listing.findMany({ where: base, orderBy: trendingOrder, take: 12, select: catalogSelect }) : [],
    browse ? prisma.listing.groupBy({ by: ["genre"], where: base, _count: { _all: true } }) : [],
  ]);
  // A page number past the last page has no results: a real 404, not an empty 200 page (a soft 404 to Google).
  if (query.page > 1 && !items.length) notFound();

  let data: BrowseData | null = null;
  if (browse) {
    const top = genreCounts.filter((row) => GENRES.includes(row.genre))
      .toSorted((a, b) => b._count._all - a._count._all || GENRES.indexOf(a.genre) - GENRES.indexOf(b.genre)).slice(0, 4);
    const artwork = await Promise.all(top.map((row) => prisma.listing.findFirst({ where: { ...base, genre: row.genre, coverArt: { not: null } }, orderBy: trendingOrder, select: { coverArt: true } })));
    data = {
      genres: top.map((row, index) => ({ name: row.genre, count: row._count._all, cover: artwork[index]?.coverArt || fallbackCover(`genre:${row.genre}`) })),
      selects: featured.length ? { id: "featured", eyebrow: "Soundfuel Selects", title: "Picked for the late hours", items: featured.map(serializeCatalogItem) }
        : popular.length ? { id: "trending", eyebrow: "Trending now", title: "Popular with listeners", items: popular.map(serializeCatalogItem) } : null,
    };
  }

  return <CatalogView kind={kind} query={query} items={items.map(serializeCatalogItem)} total={total} browse={data} />;
}
