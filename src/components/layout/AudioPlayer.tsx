"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import Link from "next/link";
import { listingHref } from "@/lib/listing-kind";
import { fallbackCover } from "@/lib/cover-art";
import { formatPrice } from "@/lib/utils";
import { useAudioPlayer } from "@/store/audio-player";
import SaveSoundButton from "@/components/beats/SaveSoundButton";
import styles from "./player.module.css";

const formatTime = (seconds: number) => {
  if (!seconds || !Number.isFinite(seconds)) return "0:00";
  return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;
};

/** Apple Music-style mini player: artwork, title, previous / play-pause / next, a buy button and close. */
export default function AudioPlayer() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const loadedTrackRef = useRef<string | null>(null);
  const [playbackError, setPlaybackError] = useState("");
  const { currentTrack, isPlaying, progress, duration, volume, queue, queueIndex, toggle, pause, setProgress, setDuration, next, previous, close } = useAudioPlayer();

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (currentTrack?.previewUrl) {
      const nextSource = new URL(currentTrack.previewUrl, window.location.href).href;
      if (audio.src !== nextSource || loadedTrackRef.current !== currentTrack.listingId) {
        setPlaybackError("");
        loadedTrackRef.current = currentTrack.listingId;
        audio.src = nextSource;
        audio.load();
      }
    }
    if (isPlaying) audio.play().catch((error) => {
      if (error?.name !== "AbortError") {
        pause();
        setPlaybackError("Preview unavailable. Try playing again.");
      }
    });
    else audio.pause();
  }, [currentTrack?.previewUrl, currentTrack?.listingId, isPlaying, pause]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  if (!currentTrack) return null;
  const href = listingHref({ id: currentTrack.listingId, kind: currentTrack.kind });

  return <>
    <audio
      ref={audioRef}
      preload="none"
      onTimeUpdate={() => setProgress(audioRef.current?.currentTime || 0)}
      onLoadedMetadata={() => setDuration(Number.isFinite(audioRef.current?.duration) ? audioRef.current!.duration : 0)}
      onDurationChange={() => setDuration(Number.isFinite(audioRef.current?.duration) ? audioRef.current!.duration : 0)}
      onEnded={next}
      onError={() => { pause(); setPlaybackError("Preview unavailable. Please try again later."); }}
    />
    <div className={`player-chrome ${styles.player}`} role="region" aria-label="Sound preview player">
      {playbackError && <p role="status" className={styles.error}>{playbackError}</p>}
      <div className={styles.row}>
        <Link href={href} className={styles.art} aria-label={`Open ${currentTrack.title}`}><img src={currentTrack.coverArt || fallbackCover(currentTrack.listingId)} alt="" /></Link>
        <div className={styles.meta}>
          <Link href={href} className={styles.title}>{currentTrack.title}</Link>
          <Link href={`/${currentTrack.producerUsername}`} className={styles.producer}>{currentTrack.producer}</Link>
        </div>
        <div className={styles.controls}>
          <button type="button" onClick={previous} disabled={queueIndex <= 0} aria-label="Previous sound" className={`player-play ${styles.skip} ${styles.prev}`}><SkipBack size={20} fill="currentColor" aria-hidden="true" /></button>
          <button
            type="button"
            onClick={toggle}
            aria-label={isPlaying ? "Pause preview" : "Play preview"}
            aria-pressed={isPlaying}
            className="player-play"
          >
            {isPlaying ? <Pause size={24} fill="currentColor" aria-hidden="true" /> : <Play size={24} fill="currentColor" aria-hidden="true" style={{ marginLeft: 2 }} />}
          </button>
          <button type="button" onClick={next} disabled={queueIndex >= queue.length - 1} aria-label="Next sound" className={`player-play ${styles.skip}`}><SkipForward size={20} fill="currentColor" aria-hidden="true" /></button>
        </div>
        <div className={styles.side}>
          {currentTrack.canSave !== false && <SaveSoundButton key={currentTrack.listingId} listingId={currentTrack.listingId} compact />}
          <Link href={href} className={`soundfuel-button ${styles.buy}`} aria-label={currentTrack.price ? `Buy ${currentTrack.title} from ${formatPrice(currentTrack.price)}` : `View ${currentTrack.title}`}>{currentTrack.price ? <><span className={styles.buyWord}>Buy </span>{formatPrice(currentTrack.price)}</> : "View"}</Link>
          <button type="button" onClick={close} aria-label="Close player" className={`player-play ${styles.close}`}><X size={18} aria-hidden="true" /></button>
        </div>
      </div>
      <div className={styles.scrub}>
        <span>{formatTime(progress)}</span>
        <input
          type="range"
          aria-label="Playback position"
          min={0}
          max={duration || 1}
          step={0.1}
          disabled={!duration}
          value={Math.min(progress, duration || 0)}
          aria-valuetext={`${formatTime(progress)} of ${formatTime(duration)}`}
          style={{ "--played": `${duration > 0 ? Math.min(100, progress / duration * 100) : 0}%` } as CSSProperties}
          onChange={(event) => {
            const value = parseFloat(event.target.value);
            setProgress(value);
            if (audioRef.current) audioRef.current.currentTime = value;
          }}
        />
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  </>;
}
