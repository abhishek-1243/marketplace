"use client";

import { Play, Pause, Download, FileText, ReceiptText } from "lucide-react";
import { useAudioPlayer, Track } from "@/store/audio-player";
import { formatPrice } from "@/lib/utils";
import { licenceName } from "@/lib/licence-display";
import styles from "./library.module.css";

interface LibraryBeatRowProps {
  order: {
    id: string;
    createdAt: string;
    beat: {
      id: string;
      title: string;
      coverArt: string | null;
      previewUrl: string | null;
      producer: { displayName: string; username: string };
    };
    licensePlan: {
      type: string;
      price: number;
      includesMp3: boolean;
      includesWav: boolean;
      includesStems: boolean;
    };
    agreement: { id: string; contentHash: string } | null;
  };
}

/** One licensed beat or pack: play, what you own, and every file and document one tap away. */
export default function LibraryBeatRow({ order }: LibraryBeatRowProps) {
  const { currentTrack, isPlaying, setTrack, toggle } = useAudioPlayer();
  const isCurrentTrack = currentTrack?.listingId === order.beat.id;
  const playing = isCurrentTrack && isPlaying;
  const pack = order.licensePlan.type === "SOUND_PACK";
  const files = pack
    ? [{ label: "Sound pack (ZIP)", href: `/api/orders/${order.id}/download/pack` }]
    : [order.licensePlan.includesMp3 && { label: "MP3", href: `/api/orders/${order.id}/download/mp3` }, order.licensePlan.includesWav && { label: "WAV", href: `/api/orders/${order.id}/download/wav` }, order.licensePlan.includesStems && { label: "Stems", href: `/api/orders/${order.id}/download/stems` }].filter(Boolean) as { label: string; href: string }[];

  const handlePlay = () => {
    if (isCurrentTrack) { toggle(); return; }
    const track: Track = {
      id: order.beat.id, title: order.beat.title, producer: order.beat.producer.displayName, producerUsername: order.beat.producer.username,
      coverArt: order.beat.coverArt || "", previewUrl: order.beat.previewUrl || "", price: order.licensePlan.price, listingId: order.beat.id,
    };
    setTrack(track);
  };

  return (
    <article className={styles.row} aria-labelledby={`licence-${order.id}`}>
      <div className={styles.art}>
        {order.beat.coverArt && <img src={order.beat.coverArt} alt="" />}
        {!pack && <button onClick={handlePlay} aria-label={`${playing ? "Pause" : "Play"} ${order.beat.title}`} aria-pressed={playing} disabled={!order.beat.previewUrl} className={styles.play}>
          {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        </button>}
      </div>

      <div className={styles.info}>
        <h3 id={`licence-${order.id}`} className={styles.title}>{order.beat.title}</h3>
        <p className={styles.meta}>{order.beat.producer.displayName}</p>
        <p className={styles.facts}>
          <span className={styles.badge}>{licenceName(order.licensePlan.type)}</span>
          <span>{formatPrice(order.licensePlan.price)}</span>
          <span>{new Date(order.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
          <span className={styles.id} title="Quote this licence ID for support or refund requests">ID {order.id}</span>
        </p>
      </div>

      <div className={styles.actions}>
        <div className={styles.files} role="group" aria-label={`Download files for ${order.beat.title}`}>
          {files.map((file) => <a key={file.href} href={file.href} className={styles.file}><Download size={15} aria-hidden="true" />{file.label}</a>)}
        </div>
        <div className={styles.docs}>
          {order.agreement && <a href={`/api/orders/${order.id}/agreement`} className={styles.doc}><FileText size={15} aria-hidden="true" />Agreement</a>}
          <a href={`/api/orders/${order.id}/receipt`} className={styles.doc}><ReceiptText size={15} aria-hidden="true" />Receipt</a>
        </div>
      </div>
    </article>
  );
}
