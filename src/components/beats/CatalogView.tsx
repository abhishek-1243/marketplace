import Link from "next/link";
import { X } from "lucide-react";
import { GENRES } from "@/lib/catalog-policy";
import { catalogHref, type ListingKind } from "@/lib/listing-kind";
import SearchResults from "@/app/search/SearchResults";
import type { CatalogCardItem } from "./BeatCard";
import CatalogSort from "./CatalogSort";
import styles from "./catalog.module.css";

export type CatalogFilters = { q?: string; genre?: string; sort?: string; page?: string };
export const CATALOG_PAGE_SIZE = 24;
const SORTS = [["Recommended", "recommended"], ["Most played", "popular"], ["Newest", "newest"], ["Price: low to high", "price_low"]] as const;
const KINDS: [ListingKind, string][] = [["BEAT", "Beats"], ["SOUND_PACK", "Sound packs"]];

export default function CatalogView({ kind, items, total, page, filters, basePath = catalogHref }: {
  kind: ListingKind; items: CatalogCardItem[]; total: number; page: number; filters: CatalogFilters; basePath?: (kind: ListingKind) => string;
}) {
  const pack = kind === "SOUND_PACK";
  const q = filters.q?.trim() || undefined;
  const genre = filters.genre && filters.genre !== "All" ? filters.genre : undefined;
  const sort = SORTS.some(([, value]) => value === filters.sort) ? filters.sort : undefined;
  const pages = Math.ceil(total / CATALOG_PAGE_SIZE);
  const href = (changes: Partial<CatalogFilters>, target: ListingKind = kind) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ q, genre, sort, ...changes })) {
      if (value && value !== "All" && !(key === "sort" && value === "recommended") && !(key === "page" && value === "1")) params.set(key, value);
    }
    return `${basePath(target)}${params.size ? `?${params}` : ""}`;
  };
  const count = `${total.toLocaleString("en-IN")} ${pack ? (total === 1 ? "sound pack" : "sound packs") : (total === 1 ? "beat" : "beats")}`;

  return <div className={`site-shell ${styles.page}`}>
    <header className={styles.header}>
      <h1 className="page-title">{pack ? "Sound packs" : "Beats"}</h1>
      <p className={styles.intro}>{pack ? "Original recordings and one-shots to build your next track." : "Tagged previews from independent producers across India."}</p>
    </header>

    <div className={styles.toolbar}>
      <nav aria-label="Product type" className={styles.segmented}>
        {KINDS.map(([value, label]) => <Link key={value} href={href({}, value)} aria-current={value === kind ? "page" : undefined} className={styles.segment}>{label}</Link>)}
      </nav>
      <div className={styles.toolbarEnd}>
        <span className={styles.count}>{count}</span>
        <CatalogSort value={sort ?? "recommended"} options={SORTS.map(([label, value]) => ({ label, value, href: href({ sort: value }) }))} />
      </div>
    </div>

    <nav aria-label="Genre" className={styles.genres}>
      {["All", ...GENRES].map((name) => <Link key={name} href={href({ genre: name })} aria-current={(genre ?? "All") === name ? "page" : undefined} className={styles.genre}>{name}</Link>)}
    </nav>

    {q && <div className={styles.query}>
      <p>Results for <strong>“{q}”</strong></p>
      <Link href={href({ q: undefined })} className={styles.clear} aria-label={`Clear the search for ${q}`}><X size={14} aria-hidden="true" />Clear</Link>
    </div>}

    <div className={styles.results}><SearchResults beats={items} kind={kind} filtered={Boolean(q || genre)} /></div>

    {pages > 1 && <nav aria-label="Catalog pages" className={styles.pagination}>
      {page > 1 ? <Link href={href({ page: String(page - 1) })} className="soundfuel-button-secondary">Previous</Link> : <span />}
      <span className={styles.pageLabel}>Page {page} of {pages}</span>
      {page < pages ? <Link href={href({ page: String(page + 1) })} className="soundfuel-button-secondary">Next</Link> : <span />}
    </nav>}
  </div>;
}
