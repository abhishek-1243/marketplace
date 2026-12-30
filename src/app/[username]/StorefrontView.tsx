import ProducerAvatar from "@/components/producer/ProducerAvatar";
import type { CatalogCardItem } from "@/components/beats/BeatCard";
import { formatNumber } from "@/lib/utils";
import StorefrontActions from "./StorefrontActions";
import StorefrontBeats from "./StorefrontBeats";
import styles from "./storefront.module.css";

export type StorefrontProducer = { id: string; username: string; displayName: string; bio: string | null; followers: number; beats: number; packs: number };

/** The storefront without data access, so it renders the same from the database or from review fixtures. */
export default function StorefrontView({ producer, banner, profileImage, isFollowing, kind, listings }: {
  producer: StorefrontProducer; banner: string | null; profileImage: string | null; isFollowing: boolean;
  kind: "BEAT" | "SOUND_PACK"; listings: CatalogCardItem[];
}) {
  const plural = (count: number, one: string, many: string) => `${formatNumber(count)} ${count === 1 ? one : many}`;
  return <div className="min-h-screen">
    <section className={styles.hero} data-plain={banner ? undefined : ""}>
      {banner && <img src={banner} alt="" className={styles.banner} />}
      <div className={`site-shell ${styles.heroInner}`}>
        <ProducerAvatar username={producer.username} displayName={producer.displayName} profileImage={profileImage} className={styles.avatar} />
        <div className={styles.identity}>
          <p className={styles.eyebrow}>Producer</p>
          <h1 className={styles.name}>{producer.displayName}</h1>
          <p className={styles.meta}>
            <span>@{producer.username}</span>
            {(producer.beats > 0 || !producer.packs) && <span>{plural(producer.beats, "beat", "beats")}</span>}
            {producer.packs > 0 && <span>{plural(producer.packs, "sound pack", "sound packs")}</span>}
            <span>{plural(producer.followers, "follower", "followers")}</span>
          </p>
          {producer.bio && <p className={styles.bio}>{producer.bio}</p>}
          <StorefrontActions producerId={producer.id} producerName={producer.displayName} isFollowing={isFollowing} />
        </div>
      </div>
    </section>
    <div className={`site-shell ${styles.footer}`}>
      <StorefrontBeats beats={listings} username={producer.username} kind={kind} />
    </div>
  </div>;
}
