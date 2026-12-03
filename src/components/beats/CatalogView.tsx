import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { activeFilterCount, CATALOG_PAGE_SIZE, catalogSearch, pageList, type CatalogQuery } from "@/lib/catalog-filters";
import { MOODS } from "@/lib/catalog-policy";
import { catalogHref, type ListingKind } from "@/lib/listing-kind";
import SearchResults from "@/app/search/SearchResults";
import RailArrows from "@/components/home/RailArrows";
import BeatCard, { type CatalogCardItem } from "./BeatCard";
import CatalogFilterBar from "./CatalogFilterBar";
import styles from "./catalog.module.css";

export type BrowseData = {
  genres: { name: string; count: number; cover: string }[];
  selects: { eyebrow: string; title: string; items: CatalogCardItem[] } | null;
};

const ALL = "all-results";

export default function CatalogView({ kind, query, items, total, browse, basePath = catalogHref }: {
  kind: ListingKind; query: CatalogQuery; items: CatalogCardItem[]; total: number; browse: BrowseData | null; basePath?: (kind: ListingKind) => string;
}) {
  const pack = kind === "SOUND_PACK";
  const noun = pack ? "sound packs" : "beats";
  const base = basePath(kind);
  const href = (changes: Partial<Record<keyof CatalogQuery, string | undefined>>, hash = "") => `${base}${catalogSearch(query, changes)}${hash}`;
  const pages = Math.ceil(total / CATALOG_PAGE_SIZE);
  const filters = activeFilterCount(query);
  const heading = query.q ? <>Results for <q className={styles.term}>{query.q}</q></> : !browse && filters ? `${pack ? "Sound packs" : "Beats"} for you` : `All ${noun}`;

  return <div className={`site-shell ${styles.page}`}>
    <header className={styles.header}>
      <h1 className={styles.title}>{pack ? "Sound packs" : "Beats"}</h1>
      <p className={styles.tagline}>{pack ? "Original sounds to build your next track." : "Start with a feeling. Find your next beat."}</p>
    </header>

    {browse && browse.genres.length > 0 && <section className={styles.section} aria-labelledby="creating-title">
      <h2 id="creating-title" className={styles.sectionTitle}>What are you creating?</h2>
      <ul className={styles.mosaic} data-count={browse.genres.length}>
        {browse.genres.map((genre) => <li key={genre.name}><Link href={href({ genre: genre.name })} className={styles.genreTile}>
          <img src={genre.cover} alt="" loading="lazy" />
          <span className={styles.genreName}>{genre.name}</span>
          <span className={styles.genreLink}>Browse {pack ? "packs" : "beats"}<ArrowRight size={14} aria-hidden="true" /></span>
        </Link></li>)}
      </ul>
      <nav aria-label="Moods"><ul className={styles.moods}>
        {MOODS.map((mood) => <li key={mood}><Link href={href({ mood })} className={styles.mood}>{mood}</Link></li>)}
      </ul></nav>
    </section>}

    {browse?.selects && <section className={styles.section} aria-labelledby="selects-title">
      <div className={styles.sectionHead}>
        <div><p className={styles.eyebrow}>{browse.selects.eyebrow}</p><h2 id="selects-title" className={styles.sectionTitle}>{browse.selects.title}</h2></div>
        <div className={styles.railControls}><RailArrows target="selects-rail" label={browse.selects.title.toLowerCase()} /></div>
      </div>
      <ul id="selects-rail" className={styles.rail} aria-label={browse.selects.title}>
        {browse.selects.items.map((item) => <li key={item.id}><BeatCard beat={item} queue={browse.selects!.items} /></li>)}
      </ul>
    </section>}

    <section id={ALL} className={`${styles.section} ${styles.all}`} aria-labelledby="all-title">
      <div className={styles.sectionHead}>
        <h2 id="all-title" className={styles.sectionTitle}>{heading}</h2>
        {(query.q || filters > 0) && <Link href={base} className={styles.clear}><X size={14} aria-hidden="true" />{query.q && !filters ? "Clear search" : "Clear all"}</Link>}
      </div>
      <CatalogFilterBar kind={kind} query={query} basePath={base} total={total} anchor={browse ? ALL : undefined} />
      <div className={styles.results}><SearchResults beats={items} kind={kind} filtered={Boolean(query.q || filters)} /></div>
      {pages > 1 && <nav aria-label="Pages" className={styles.pagination}>
        {query.page > 1 ? <Link href={href({ page: String(query.page - 1) })} className={styles.pageArrow} aria-label="Previous page"><ChevronLeft size={18} aria-hidden="true" /></Link> : <span className={styles.pageArrow} aria-hidden="true"><ChevronLeft size={18} /></span>}
        {pageList(query.page, pages).map((page, index) => page === "…"
          ? <span key={`gap-${index}`} className={styles.pageGap} aria-hidden="true">…</span>
          : <Link key={page} href={href({ page: String(page) })} className={styles.pageNumber} aria-current={page === query.page ? "page" : undefined} aria-label={`Page ${page}`}>{page}</Link>)}
        {query.page < pages ? <Link href={href({ page: String(query.page + 1) })} className={styles.pageArrow} aria-label="Next page"><ChevronRight size={18} aria-hidden="true" /></Link> : <span className={styles.pageArrow} aria-hidden="true"><ChevronRight size={18} /></span>}
      </nav>}
    </section>
  </div>;
}
