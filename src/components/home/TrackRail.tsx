"use client";

import SaveSoundButton from "@/components/beats/SaveSoundButton";
import Link from "next/link";
import { Pause, Play } from "lucide-react";
import type { CatalogCardItem } from "@/components/beats/BeatCard";
import { useAudioPlayer, type Track } from "@/store/audio-player";
import { listingHref } from "@/lib/listing-kind";
import { fallbackCover } from "@/lib/cover-art";
import { formatPrice } from "@/lib/utils";
import styles from "./home.module.css";

const lowestPrice = (item: CatalogCardItem) => item.licensePlans.length ? Math.min(...item.licensePlans.map((plan) => plan.price)) : 0;
function toTrack(item: CatalogCardItem): Track {
  return { id: item.id, listingId: item.id, kind: item.kind === "SOUND_PACK" ? "SOUND_PACK" : "BEAT", title: item.title, producer: item.producer.displayName, producerUsername: item.producer.username, coverArt: item.coverArt || "", previewUrl: item.previewUrl || "", price: lowestPrice(item) };
}

/** A swipeable row of listings; play buttons queue the row's playable previews in the site-wide player. */
export default function TrackRail({ id, label, items, ranked, isNew }: { id?: string; label: string; items: CatalogCardItem[]; ranked?: boolean; isNew?: boolean }) {
  const { currentTrack, isPlaying, setQueue, toggle } = useAudioPlayer();
  const playable = items.filter((item) => item.previewUrl);
  function listen(item: CatalogCardItem) {
    if (!item.previewUrl) return;
    if (currentTrack?.listingId === item.id) { toggle(); return; }
    setQueue(playable.map(toTrack), playable.findIndex((entry) => entry.id === item.id));
  }
  return <ul id={id} className={`${styles.rail} ${styles.trackRail}`} aria-label={label}>
    {items.map((item, index) => {
      const playing = currentTrack?.listingId === item.id && isPlaying;
      const pack = item.kind === "SOUND_PACK";
      const price = lowestPrice(item);
      return <li key={item.id} className={styles.trackCard}>
        <div className={styles.trackArt}>
          <Link href={listingHref(item)} aria-label={`Open ${item.title}`}><img src={item.coverArt || fallbackCover(item.id)} alt="" loading="lazy" width={400} height={400} /></Link>
          {ranked && <span className={styles.rank} aria-label={`Rank ${index + 1}`}>{index + 1}</span>}
          {isNew && <span className={styles.newTag}>New</span>}
          <button type="button" className={`preview-play ${styles.trackPlay}`} onClick={() => listen(item)} aria-pressed={playing} aria-label={`${playing ? "Pause" : "Play"} ${item.title}`} disabled={!item.previewUrl}>{playing ? <Pause size={18} fill="currentColor" aria-hidden="true" /> : <Play size={18} fill="currentColor" aria-hidden="true" style={{ marginLeft: 2 }} />}</button>
        </div>
        <div className={styles.trackTitle}>
          <div className="catalog-title-row"><Link href={listingHref(item)} className={styles.truncate}><strong>{item.title}</strong></Link><SaveSoundButton listingId={item.id} compact className="catalog-save" /></div>
          <span className={styles.truncate}><Link href={`/${item.producer.username}`} className={styles.trackProducer}>{item.producer.displayName}</Link> · {pack ? `Sound pack · ${item.genre}` : [item.genre, item.bpm ? `${item.bpm} BPM` : null].filter(Boolean).join(" · ")}</span>
        </div>
        <p className={styles.trackFoot}>{price ? <strong>From {formatPrice(price)}</strong> : <strong>{pack ? "Sound pack" : "Beat"}</strong>}<span>{item.plays.toLocaleString("en-IN")} plays</span></p>
      </li>;
    })}
  </ul>;
}
