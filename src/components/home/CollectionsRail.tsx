import Link from "next/link";
import styles from "./home.module.css";

export type Collection = { title: string; note: string; href: string; cover: string; thumbs: string[] };

/** Genre collections built from live listings. Paged by the section's RailArrows, like the other home rails. */
export default function CollectionsRail({ id, collections }: { id: string; collections: Collection[] }) {
  return <ul id={id} className={styles.rail} aria-label="Collections">
    {collections.map((collection) => <li key={collection.href}><Link href={collection.href} className={styles.collection}>
      <span className={styles.collectionHero}><img src={collection.cover} alt="" loading="lazy" decoding="async" /><span>{collection.title}<small>{collection.note}</small></span></span>
      <span className={styles.collectionThumbs}>{collection.thumbs.map((thumb, index) => <span key={index}><img src={thumb} alt="" loading="lazy" decoding="async" /></span>)}</span>
    </Link></li>)}
  </ul>;
}
