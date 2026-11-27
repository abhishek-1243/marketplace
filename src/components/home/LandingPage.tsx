import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { CatalogCardItem } from "@/components/beats/BeatCard";
import { covers } from "@/lib/cover-art";
import { catalogHref } from "@/lib/listing-kind";
import { formatPrice } from "@/lib/utils";
import CategoryShowcase, { type CategoryTabs } from "./CategoryShowcase";
import CollectionsRail, { type Collection } from "./CollectionsRail";
import HeroBackdrop from "./HeroBackdrop";
import TrackRail from "./TrackRail";
import styles from "./home.module.css";

export type { Category, CategoryTabs } from "./CategoryShowcase";
export type { Collection } from "./CollectionsRail";

export interface LandingData {
  trending: CatalogCardItem[];
  fresh: CatalogCardItem[];
  categories: CategoryTabs;
  collections: Collection[];
  lowestPrice: number | null;
}

const features: [string, string][] = [
  ["Original Indian sound", "Beats and recordings built on regional instruments, from independent producers across India. Every genre, every region."],
  ["Clear licence tiers", "Basic, Premium and Exclusive terms are shown on every beat before you reach checkout, so you know exactly what you can release."],
  ["Approved producers", "Every producer is reviewed once before they can sell. After approval their uploads go live, and you can follow them."],
];
const ways = [
  { cover: covers.equalizer.src, badge: true, title: "Most played", heading: "Charts ranked by plays", text: "See the beats with the most plays on Soundfuel, across every genre.", href: "/beats?sort=popular" },
  { cover: covers.tabla.src, badge: false, title: "Try this on tabla", heading: "One sound, many directions", text: "Start from an instrument instead of a genre. Find every beat that features tabla, dhol, sitar or bansuri.", href: "/beats?q=tabla" },
  { cover: covers.studio.src, badge: true, title: "Publish instantly", heading: "Approved once, live always", text: "Producers apply once with a portfolio. After approval, every upload goes live on their storefront and in the marketplace.", href: "/apply" },
];
const faqs: [string, string][] = [
  ["What is Soundfuel?", "Soundfuel is a marketplace for original beats and sound packs from independent Indian producers, with clear licence terms on every listing."],
  ["Who uses Soundfuel?", "Independent artists, songwriters and content creators looking for beats with regional character, and producers who want a storefront for their work."],
  ["What can I find on Soundfuel?", "Beats across hip-hop, trap, R&B, lo-fi, Punjabi, cinematic and Indian classical styles, plus sound packs of original one-shots, loops and textures recorded on Indian instruments."],
  ["Is the music on Soundfuel created by AI?", "Substantially AI-generated audio is not accepted. Producers must disclose any AI assistance, and every listing carries the producer's rights declaration."],
  ["How does licensing work?", "Beats offer Basic, Premium and Exclusive licence tiers, with the terms shown before checkout. Sound packs come with a single royalty-free licence. Purchases aren't open yet; you can listen and save favourites."],
  ["How do producers join?", "Producers apply once with a portfolio link. After approval, every beat or sound pack they upload goes live on their storefront and in the marketplace."],
];

function Swash() {
  return <svg className={styles.swash} viewBox="0 0 300 30" preserveAspectRatio="none" aria-hidden="true"><path d="M4 22 C 70 8, 160 4, 296 12" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" /></svg>;
}

function CatalogLinks({ items, sort, single, beats, packs }: { items: CatalogCardItem[]; sort: string; single: string; beats: string; packs: string }) {
  const kinds = new Set(items.map((item) => (item.kind === "SOUND_PACK" ? "SOUND_PACK" : "BEAT")));
  if (kinds.size === 1) return <Link href={`${catalogHref([...kinds][0])}?sort=${sort}`} className={`soundfuel-button ${styles.cta}`}>{single}</Link>;
  return <div className={styles.actions}>
    <Link href={`/beats?sort=${sort}`} className={`soundfuel-button ${styles.cta}`}>{beats}</Link>
    <Link href={`/sound-packs?sort=${sort}`} className={`soundfuel-button-secondary ${styles.cta}`}>{packs}</Link>
  </div>;
}

export default function LandingPage({ trending, fresh, categories, collections, lowestPrice }: LandingData) {
  return <div className={`landing-page ${styles.home}`}>
    <section className={styles.hero} aria-labelledby="landing-title">
      <HeroBackdrop />
      <div className={styles.shell}>
        <h1 id="landing-title" className={`${styles.display} ${styles.headline}`}>
          <span className={styles.headlineLine}>Fuel your</span>
          <span className={styles.headlineLine}>next <span className={styles.accentWord}>sound<Swash /></span></span>
        </h1>
        <div className={styles.heroFoot}>
          <p className={styles.lead}>Beats and original recordings from independent Indian producers, ready for your next track.</p>
          <Link href="/beats" className={`soundfuel-button ${styles.cta} ${styles.wide}`}>Explore now</Link>
        </div>
      </div>
    </section>

    <section className={styles.band} aria-labelledby="trending-title"><div className={styles.shell}>
      <div className={styles.sectionHead}>
        <div><h2 id="trending-title" className={styles.h2}>Trending sounds</h2></div>
        {trending.length > 0 && <CatalogLinks items={trending} sort="popular" single="See the chart" beats="Beats chart" packs="Sound packs chart" />}
      </div>
      {trending.length ? <TrackRail label="Trending sounds" items={trending} ranked /> : <div className={styles.empty} role="status"><strong>No sounds published yet.</strong><p>The most played beats and sound packs will appear here as soon as producers publish.</p><Link href="/apply" className={`soundfuel-button ${styles.cta}`}>Sell your sound</Link></div>}
    </div></section>

    {fresh.length > 0 && <section className={styles.band} aria-labelledby="new-title"><div className={styles.shell}>
      <div className={styles.sectionHead}>
        <div><h2 id="new-title" className={styles.h2}>New on Soundfuel</h2></div>
        <CatalogLinks items={fresh} sort="newest" single="See all new" beats="New beats" packs="New sound packs" />
      </div>
      <TrackRail label="New on Soundfuel" items={fresh} isNew />
    </div></section>}

    <section className={`${styles.band} ${styles.deferred}`} style={{ "--defer-size": "48rem" } as React.CSSProperties} aria-labelledby="why-title"><div className={styles.shell}>
      <CategoryShowcase categories={categories} heading={<div><h2 id="why-title" className={styles.h2}>Why artists start with Soundfuel</h2><p className={styles.lead}>{lowestPrice ? `Licences from ${formatPrice(lowestPrice)}. ` : ""}Clear terms on every listing.</p></div>} />
      <ul className={styles.features}>{features.map(([title, text]) => <li key={title}><h3 className={styles.h3}>{title}</h3><p>{text}</p></li>)}</ul>
    </div></section>

    <section className={`${styles.band} ${styles.deferred}`} style={{ "--defer-size": "55rem" } as React.CSSProperties} aria-labelledby="ways-title"><div className={styles.shell}>
      <div className={styles.sectionHead}>
        <div><h2 id="ways-title" className={styles.h2xl}>More ways to find your sound</h2><p className={styles.lead}>The latest features worth knowing about.</p></div>
        <Link href="/beats?sort=newest" className={`soundfuel-button ${styles.cta}`}>Explore what&apos;s new</Link>
      </div>
      <ul className={styles.ways}>
        {ways.map((way) => <li key={way.heading} className={styles.way}>
          <div className={styles.wayArt}><img src={way.cover} alt="" loading="lazy" decoding="async" />{way.badge && <span className={styles.newBadge}>New</span>}<span className={styles.wayTitle}>{way.title}</span></div>
          <h3 className={styles.h3}>{way.heading}</h3>
          <p>{way.text}</p>
          <Link href={way.href} className={`soundfuel-button ${styles.cta}`}>Learn more</Link>
        </li>)}
      </ul>
    </div></section>

    {collections.length >= 2 && <section className={`${styles.band} ${styles.deferred}`} style={{ "--defer-size": "30rem" } as React.CSSProperties} aria-labelledby="collections-title"><div className={styles.shell}>
      <div className={styles.sectionHead}><div><h2 id="collections-title" className={styles.h2xl}>Collections to get you started</h2></div></div>
      <CollectionsRail collections={collections} />
    </div></section>}

    <section className={styles.light} aria-labelledby="faq-title">
      <div className={`${styles.shell} ${styles.faq}`}>
        <h2 id="faq-title" className={styles.faqTitle}>FAQs</h2>
        <div>{faqs.map(([question, answer]) => <details key={question} className={styles.faqItem}><summary>{question}<ChevronDown size={22} aria-hidden="true" /></summary><p>{answer}</p></details>)}</div>
      </div>
    </section>

    <section className={styles.closing} aria-labelledby="closing-title">
      <span className={`${styles.shard} ${styles.shardLeft}`} aria-hidden="true"><img src={covers.sunset.src} alt="" loading="lazy" /></span>
      <span className={`${styles.shard} ${styles.shardRight}`} aria-hidden="true"><img src={covers.monsoon.src} alt="" loading="lazy" /></span>
      <div className={styles.shell}>
        <div className={styles.sectionHead}><div><h2 id="closing-title" className={styles.h2xl}>Your next track starts here</h2><p className={styles.lead}>Everything you need for your next release.</p></div></div>
        <Link href="/beats" className={`soundfuel-button ${styles.cta} ${styles.wide}`}>Explore now</Link>
      </div>
    </section>
  </div>;
}
