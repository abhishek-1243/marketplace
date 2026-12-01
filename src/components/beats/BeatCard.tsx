"use client";

import SaveSoundButton from "./SaveSoundButton";
import { Play, Pause, ArrowRight } from "lucide-react";
import { fallbackCover } from "@/lib/cover-art";
import Link from "next/link";
import { useAudioPlayer, Track } from "@/store/audio-player";
import { listingHref } from "@/lib/listing-kind";
import { formatPrice } from "@/lib/utils";

export interface CatalogCardItem {
  id: string; kind?: string; title: string; coverArt: string | null; previewUrl: string | null;
  genre: string; bpm: number | null; musicalKey: string | null; plays: number;
  producer: { displayName: string; username: string };
  licensePlans: { price: number; type: string }[];
}

export default function BeatCard({ beat, allowSave = true }: { beat: CatalogCardItem; allowSave?: boolean }) {
  const { currentTrack, isPlaying, setTrack, toggle } = useAudioPlayer();
  const playing = currentTrack?.listingId === beat.id && isPlaying;
  const pack = beat.kind === "SOUND_PACK";
  const lowestPrice = beat.licensePlans.length ? Math.min(...beat.licensePlans.map((plan) => plan.price)) : 0;
  function play() {
    if (currentTrack?.listingId === beat.id) { toggle(); return; }
    const track: Track = { id: beat.id, title: beat.title, producer: beat.producer.displayName, producerUsername: beat.producer.username, coverArt: beat.coverArt || "", previewUrl: beat.previewUrl || "", price: lowestPrice, canSave: allowSave, listingId: beat.id, kind: beat.kind === "SOUND_PACK" ? "SOUND_PACK" : "BEAT" };
    setTrack(track);
  }
  return <article className="catalog-card group">
    <div className="catalog-art">
      <Link href={listingHref(beat)} aria-label={`Open ${beat.title}`} className="block h-full w-full"><img src={beat.coverArt || fallbackCover(beat.id)} alt={beat.coverArt ? `${beat.title} artwork` : ""} className="h-full w-full object-cover" loading="lazy" width={400} height={400} /></Link>
      <span className="catalog-kind">{pack ? "Sound pack" : "Beat"}</span>
      <button type="button" onClick={play} aria-label={`${playing ? "Pause" : "Play"} ${beat.title}`} aria-pressed={playing} disabled={!beat.previewUrl} className="preview-play">{playing ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="ml-0.5 h-4 w-4" fill="currentColor" />}</button>
    </div>
    <div className="catalog-title-row"><h3 className="catalog-title"><Link href={listingHref(beat)} className="rounded-sm hover:underline underline-offset-4">{beat.title}</Link></h3>{allowSave && <SaveSoundButton listingId={beat.id} compact className="catalog-save" />}</div>
    <Link href={`/${beat.producer.username}?kind=${pack ? "SOUND_PACK" : "BEAT"}`} className="catalog-producer">{beat.producer.displayName}</Link>
    <div className="catalog-meta"><span>{beat.genre}</span>{!pack && beat.bpm && <span>{beat.bpm} BPM</span>}{!pack && beat.musicalKey && <span>{beat.musicalKey}</span>}</div>
    <div className="catalog-card-footer"><span className="text-xs font-medium">{lowestPrice ? `From ${formatPrice(lowestPrice)}` : "Catalog preview"}</span><Link href={listingHref(beat)} className="inline-flex min-h-11 items-center gap-1 rounded-md px-1 text-xs text-secondary hover:text-accent-300" aria-label={`Details for ${beat.title}`}>Details<ArrowRight aria-hidden="true" className="h-3.5 w-3.5" /></Link></div>
  </article>;
}
