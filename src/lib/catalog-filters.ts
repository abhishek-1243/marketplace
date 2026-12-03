import type { Prisma } from "@prisma/client";
import { GENRES, KEYS, MOODS } from "./catalog-policy";
import type { ListingKind } from "./listing-kind";

export type CatalogParams = Partial<Record<"q" | "genre" | "mood" | "bpm" | "key" | "price" | "collection" | "sort" | "page", string | string[]>>;
export type CatalogQuery = { q?: string; genre?: string; mood?: string; bpm?: string; key?: string; price?: string; collection?: "featured"; sort?: string; page: number };
type Range = readonly [label: string, value: string, min: number, max: number | null];

export const CATALOG_PAGE_SIZE = 24;
export const SORTS = [["Recommended", "recommended"], ["Most played", "popular"], ["Newest", "newest"], ["Price: low to high", "price_low"]] as const;
export const BPM_RANGES: readonly Range[] = [["Under 80 BPM", "lt80", 0, 80], ["80–100 BPM", "80-100", 80, 100], ["100–120 BPM", "100-120", 100, 120], ["120–140 BPM", "120-140", 120, 140], ["140+ BPM", "140plus", 140, null]];
export const PRICE_RANGES: readonly Range[] = [["Under ₹1,000", "lt1000", 0, 1000], ["₹1,000–₹2,000", "1000-2000", 1000, 2000], ["₹2,000–₹5,000", "2000-5000", 2000, 5000], ["₹5,000+", "5000plus", 5000, null]];

const text = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);
const oneOf = (value: string | string[] | undefined, allowed: readonly string[]) => {
  const candidate = text(value);
  return candidate && allowed.includes(candidate) ? candidate : undefined;
};
const range = (ranges: readonly Range[], value?: string) => ranges.find((entry) => entry[1] === value);
const between = (entry: Range) => ({ gte: entry[2], ...(entry[3] === null ? {} : { lt: entry[3] }) });

export function parseCatalogParams(raw: CatalogParams, kind: ListingKind): CatalogQuery {
  const pack = kind === "SOUND_PACK";
  return {
    q: text(raw.q)?.trim().slice(0, 80) || undefined,
    genre: oneOf(raw.genre, GENRES),
    mood: oneOf(raw.mood, MOODS),
    bpm: pack ? undefined : oneOf(raw.bpm, BPM_RANGES.map((entry) => entry[1])),
    key: pack ? undefined : oneOf(raw.key, KEYS),
    price: oneOf(raw.price, PRICE_RANGES.map((entry) => entry[1])),
    collection: text(raw.collection) === "featured" ? "featured" : undefined,
    sort: oneOf(raw.sort, SORTS.map((entry) => entry[1]).filter((value) => value !== "recommended")),
    page: Math.floor(Math.min(1000, Math.max(1, Number(text(raw.page)) || 1))),
  };
}

export const activeFilterCount = (query: CatalogQuery) => [query.genre, query.mood, query.bpm, query.key, query.price, query.collection].filter(Boolean).length;

export const showsResultsFirst = (query: CatalogQuery) => Boolean(query.q || activeFilterCount(query) || query.page > 1);

export function catalogWhere(query: CatalogQuery): Prisma.ListingWhereInput {
  const bpm = range(BPM_RANGES, query.bpm);
  const price = range(PRICE_RANGES, query.price);
  return {
    ...(query.genre ? { genre: query.genre } : {}),
    ...(query.mood ? { mood: query.mood } : {}),
    ...(bpm || query.key ? { beat: { ...(bpm ? { bpm: between(bpm) } : {}), ...(query.key ? { musicalKey: query.key } : {}) } } : {}),
    ...(price ? { startingPrice: between(price) } : {}),
    ...(query.collection === "featured" ? { discoveryTier: "FEATURED" as const } : {}),
    ...(query.q ? { OR: (["title", "description", "genre", "mood", "region", "instruments"] as const).map((field) => ({ [field]: { contains: query.q, mode: "insensitive" as const } })) } : {}),
  };
}

export function pageList(current: number, pages: number): (number | "…")[] {
  const start = Math.min(Math.max(1, current - 1), Math.max(1, pages - 2));
  const wanted = [...new Set([1, start, start + 1, start + 2, pages])].filter((page) => page >= 1 && page <= pages).toSorted((a, b) => a - b);
  return wanted.flatMap((page, index) => (index && page - wanted[index - 1] > 1 ? ["…" as const, page] : [page]));
}

export function catalogSearch(query: CatalogQuery, changes: Partial<Record<keyof CatalogQuery, string | undefined>> = {}) {
  const params = new URLSearchParams();
  const values: Record<string, string | number | undefined> = { ...query, page: query.page > 1 ? String(query.page) : undefined, ...changes };
  if (!("page" in changes) && Object.keys(changes).length) values.page = undefined;
  for (const key of ["q", "genre", "mood", "bpm", "key", "price", "collection", "sort", "page"]) {
    const value = values[key];
    if (value !== undefined && value !== "" && !(key === "sort" && value === "recommended") && !(key === "page" && String(value) === "1")) params.set(key, String(value));
  }
  return params.size ? `?${params}` : "";
}
