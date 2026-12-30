"use client";

import SaveSoundButton from "./SaveSoundButton";
import PlayPauseIcon from "./PlayPauseIcon";
import { fallbackCover } from "@/lib/cover-art";
import Link from "next/link";
import { useAudioPlayer, Track } from "@/store/audio-player";
import { listingHref } from "@/lib/listing-kind";
import { formatPrice } from "@/lib/utils";

export interface CatalogCardItem {
  id: string; kind?: string; title: string; coverArt: string | null; previewUrl: string | null;
  genre: string; bpm: number | null; musicalKey: string | null; plays: number; sampleCount?: number | null;
  producer: { displayName: string; username: string };
  licensePlans: { price: number; type: string }[];
}

const lowestPrice = (item: CatalogCardItem) => item.licensePlans.length ? Math.min(...item.licensePlans.map((plan) => plan.price)) : 0;
export function cardTrack(item: CatalogCardItem, canSave = true): Track {
  return { id: item.id, title: item.title, producer: item.producer.displayName, producerUsername: item.producer.username, coverArt: item.coverArt || "", previewUrl: item.previewUrl || "", price: lowestPrice(item), canSave, listingId: item.id, kind: item.kind === "SOUND_PACK" ? "SOUND_PACK" : "BEAT" };
}

/** `artworkOnly` shows just the cover and play button, for pages that already show the title, producer and price.
 * `hideProducer` drops the producer line, for the producer's own storefront. */
export default function BeatCard({ beat, allowSave = true, showKind = false, queue, artworkOnly = false, hideProducer = false }: { beat: CatalogCardItem; allowSave?: boolean; showKind?: boolean; queue?: CatalogCardItem[]; artworkOnly?: boolean; hideProducer?: boolean }) {
  const { currentTrack, isPlaying, setTrack, setQueue, toggle } = useAudioPlayer();
  const playing = currentTrack?.listingId === beat.id && isPlaying;
  const pack = beat.kind === "SOUND_PACK";
  const price = lowestPrice(beat);
  const details = [beat.genre, ...(pack ? [beat.sampleCount ? `${beat.sampleCount} sounds` : null] : [beat.bpm ? `${beat.bpm} BPM` : null, beat.musicalKey])].filter(Boolean).join(" · ");
  function play() {
    if (currentTrack?.listingId === beat.id) { toggle(); return; }
    const playable = queue?.filter((item) => item.previewUrl) ?? [];
    const index = playable.findIndex((item) => item.id === beat.id);
    if (index >= 0) setQueue(playable.map((item) => cardTrack(item, allowSave)), index);
    else setTrack(cardTrack(beat, allowSave));
  }
  if (artworkOnly) return <div className="catalog-art card-art">
    <img src={beat.coverArt || fallbackCover(beat.id)} alt={beat.coverArt ? `${beat.title} artwork` : ""} className="h-full w-full object-cover" width={400} height={400} />
    <button type="button" onClick={play} aria-label={`${playing ? "Pause" : "Play"} ${beat.title}`} aria-pressed={playing} disabled={!beat.previewUrl} className="card-play"><PlayPauseIcon playing={playing} /></button>
  </div>;
  return <article className="catalog-card">
    <div className="catalog-art card-art">
      <Link href={listingHref(beat)} aria-label={`Open ${beat.title}`} className="block h-full w-full"><img src={beat.coverArt || fallbackCover(beat.id)} alt={beat.coverArt ? `${beat.title} artwork` : ""} className="h-full w-full object-cover" loading="lazy" width={400} height={400} /></Link>
      {showKind && <span className="catalog-kind">{pack ? "Sound pack" : "Beat"}</span>}
      <button type="button" onClick={play} aria-label={`${playing ? "Pause" : "Play"} ${beat.title}`} aria-pressed={playing} disabled={!beat.previewUrl} className="card-play"><PlayPauseIcon playing={playing} /></button>
    </div>
    <div className="catalog-title-row"><h3 className="catalog-title"><Link href={listingHref(beat)} className="rounded-sm hover:underline underline-offset-4">{beat.title}</Link></h3>{allowSave && <SaveSoundButton listingId={beat.id} compact className="catalog-save" />}</div>
    {!hideProducer && <Link href={`/${beat.producer.username}?kind=${pack ? "SOUND_PACK" : "BEAT"}`} className="catalog-producer">{beat.producer.displayName}</Link>}
    <p className="catalog-details"><span>{details}</span>{price > 0 && <span className="catalog-price">{beat.licensePlans.length > 1 ? `From ${formatPrice(price)}` : formatPrice(price)}</span>}</p>
  </article>;
}
