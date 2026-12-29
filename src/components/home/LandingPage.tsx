import Link from "next/link";
import { ArrowRight, AudioWaveform, ChevronDown, FileCheck2, ShieldCheck, type LucideIcon } from "lucide-react";
import type { CatalogCardItem } from "@/components/beats/BeatCard";
import { covers, sectionArt } from "@/lib/cover-art";
import { formatPrice } from "@/lib/utils";
import CategoryShowcase, { type CategoryTabs } from "./CategoryShowcase";
import CollectionsRail, { type Collection } from "./CollectionsRail";
import HeroBackdrop from "./HeroBackdrop";
import RailArrows from "./RailArrows";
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

const features: [LucideIcon, string, string][] = [
  [AudioWaveform, "Original Indian sound", "Beats and recordings built on regional instruments, from independent producers across India. Every genre, every region."],
  [FileCheck2, "Clear licence tiers", "Every beat shows its licence tiers and their terms before you reach checkout, so you know exactly what you can release."],
  [ShieldCheck, "Approved producers", "Every producer is reviewed once before they can sell. After approval their uploads go live, and you can follow them."],
];
const spotlight = { cover: sectionArt.spotlight.src, eyebrow: "Instrument spotlight", title: "One sound, many directions", text: "Find beats and sound packs built around tabla, dhol, sitar and bansuri.", cta: "Start with tabla", href: "/beats?q=tabla" };
const ways = [
  { cover: sectionArt.charts.src, eyebrow: "Charts", title: "Hear what's moving", text: ["Discover the most played", "beats on Soundfuel, across every genre."], cta: "Explore charts", href: "/beats?sort=popular#all-results" },
  { cover: sectionArt.creators.src, eyebrow: "For creators", title: "Your sound belongs here", text: ["Apply once, then publish", "beats and sound packs to your storefront."], cta: "Become a creator", href: "/apply" },
];
const faqs: [string, string][] = [
  ["What is Soundfuel?", "Soundfuel is a marketplace for original beats and sound packs from independent Indian producers, with clear licence terms on every listing."],
  ["Who uses Soundfuel?", "Independent artists, songwriters and content creators looking for beats with regional character, and producers who want a storefront for their work."],
  ["What can I find on Soundfuel?", "Beats across hip-hop, trap, R&B, lo-fi, Punjabi, cinematic and Indian classical styles, plus sound packs of original one-shots, loops and textures recorded on Indian instruments."],
  ["Is the music on Soundfuel created by AI?", "Substantially AI-generated audio is not accepted. Producers must disclose any AI assistance, and every listing carries the producer's rights declaration."],
  ["How does licensing work?", "Beats offer up to three licence tiers (Basic, Premium and Exclusive, depending on the files the producer provides). Sound packs use one royalty-free licence. Purchase availability is shown on each listing. Where checkout is available, read the full agreement before paying; your licence and files unlock after payment confirmation."],
  ["How do producers join?", "Producers apply once with a portfolio link. After approval, every beat or sound pack they upload goes live on their storefront and in the marketplace."],
];

function Swash() {
  return <svg className={styles.swash} viewBox="0 0 300 30" preserveAspectRatio="none" aria-hidden="true"><path d="M4 22 C 70 8, 160 4, 296 12" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" /></svg>;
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

    <section className={`${styles.band} ${styles.railBand}`} aria-labelledby="trending-title"><div className={styles.shell}>
      <div className={styles.sectionHead}>
        <div><h2 id="trending-title" className={styles.h2}>Trending sounds</h2></div>
        {trending.length > 0 && <RailArrows target="trending-rail" label="trending sounds" />}
      </div>
      {trending.length ? <TrackRail id="trending-rail" label="Trending sounds" items={trending} ranked /> : <div className={styles.empty} role="status"><strong>No sounds published yet.</strong><p>The most played beats and sound packs will appear here as soon as producers publish.</p><Link href="/apply" className={`soundfuel-button ${styles.cta}`}>Sell your sound</Link></div>}
    </div></section>

    {fresh.length > 0 && <section className={`${styles.band} ${styles.railBand}`} aria-labelledby="new-title"><div className={styles.shell}>
      <div className={styles.sectionHead}>
        <div><h2 id="new-title" className={styles.h2}>New on Soundfuel</h2></div>
        <RailArrows target="new-rail" label="new sounds" />
      </div>
      <TrackRail id="new-rail" label="New on Soundfuel" items={fresh} isNew />
    </div></section>}

    <section className={`${styles.band} ${styles.deferred}`} style={{ "--defer-size": "48rem" } as React.CSSProperties} aria-labelledby="why-title"><div className={styles.shell}>
      <CategoryShowcase categories={categories} heading={<div><h2 id="why-title" className={styles.h2}>Why artists start with Soundfuel</h2><p className={styles.lead}>{lowestPrice ? `Licences from ${formatPrice(lowestPrice)}. ` : ""}Clear terms on every listing.</p></div>} />
      <ul className={styles.features}>{features.map(([Icon, title, text]) => <li key={title}><span className={styles.featureIcon} aria-hidden="true"><Icon size={18} strokeWidth={2.25} /></span><h3 className={styles.h3}>{title}</h3><p>{text}</p></li>)}</ul>
    </div></section>

    <section className={`${styles.band} ${styles.deferred}`} style={{ "--defer-size": "55rem" } as React.CSSProperties} aria-labelledby="ways-title"><div className={styles.shell}>
      <div className={styles.sectionHead}><div><h2 id="ways-title" className={styles.h2}>More ways to find your sound</h2><p className={`${styles.lead} ${styles.waysLead}`}>Follow the charts. Start with an instrument. Share your own.</p></div></div>
      <div className={styles.ways}>
        <Link href={spotlight.href} className={styles.spotlight}>
          <img src={spotlight.cover} alt="" loading="lazy" decoding="async" />
          <span className={styles.eyebrow}>{spotlight.eyebrow}</span>
          <span className={styles.spotlightText}>
            <h3 className={styles.spotlightTitle}>{spotlight.title}</h3>
            <span className={styles.wayText}>{spotlight.text}</span>
            <span className={`soundfuel-button ${styles.wayCta}`}>{spotlight.cta}<ArrowRight size={16} aria-hidden="true" /></span>
          </span>
        </Link>
        <ul className={styles.waysSide}>
          {ways.map((way) => <li key={way.title}><Link href={way.href} className={`${styles.spotlight} ${styles.compact}`}>
            <img src={way.cover} alt="" loading="lazy" decoding="async" />
            <span className={styles.eyebrow}>{way.eyebrow}</span>
            <span className={styles.spotlightText}>
              <h3 className={styles.wayTitle}>{way.title}</h3>
              <span className={styles.wayText}>{way.text.map((line, index) => <span key={line} className={styles.wayLine}>{index ? " " : ""}{line}</span>)}</span>
              <span className={`soundfuel-button ${styles.wayCta}`}>{way.cta}<ArrowRight size={16} aria-hidden="true" /></span>
            </span>
          </Link></li>)}
        </ul>
      </div>
    </div></section>

    {collections.length >= 2 && <section className={`${styles.band} ${styles.deferred}`} style={{ "--defer-size": "30rem" } as React.CSSProperties} aria-labelledby="collections-title"><div className={styles.shell}>
      <div className={styles.sectionHead}>
        <div><h2 id="collections-title" className={styles.h2}>Collections to get you started</h2></div>
        <RailArrows target="collections-rail" label="collections" />
      </div>
      <CollectionsRail id="collections-rail" collections={collections} />
    </div></section>}

    <section className={styles.light} aria-labelledby="faq-title">
      <div className={`${styles.shell} ${styles.faq}`}>
        <h2 id="faq-title" className={styles.h2}>FAQs</h2>
        <div>{faqs.map(([question, answer]) => <details key={question} className={styles.faqItem}><summary>{question}<ChevronDown size={22} aria-hidden="true" /></summary><p>{answer}</p></details>)}</div>
      </div>
    </section>

    <section className={styles.closing} aria-labelledby="closing-title">
      <span className={`${styles.shard} ${styles.shardLeft}`} aria-hidden="true"><img src={covers.sunset.src} alt="" loading="lazy" /></span>
      <span className={`${styles.shard} ${styles.shardRight}`} aria-hidden="true"><img src={covers.sunset.src} alt="" loading="lazy" /></span>
      <div className={styles.shell}>
        <div className={styles.sectionHead}><div><h2 id="closing-title" className={styles.h2}>Your next track starts here</h2><p className={styles.lead}>Everything you need for your next release.</p></div></div>
        <Link href="/beats" className={`soundfuel-button ${styles.cta} ${styles.wide}`}>Explore now</Link>
      </div>
    </section>
  </div>;
}
