"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronDown, ListMusic, Pause, Play, SkipBack, SkipForward, Volume2, X } from "lucide-react";
import Link from "next/link";
import { listingHref } from "@/lib/listing-kind";
import { fallbackCover } from "@/lib/cover-art";
import { formatPrice } from "@/lib/utils";
import { addListened, qualifiesAsListen } from "@/lib/listen-policy";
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
  const listenRef = useRef({ listingId: "", last: 0, listened: 0, reported: false });
  const [playbackError, setPlaybackError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [volumeControllable, setVolumeControllable] = useState(true);
  const { currentTrack, isPlaying, progress, duration, volume, queue, queueIndex, toggle, pause, setProgress, setDuration, setVolume, setPlays, next, previous, playAt, close } = useAudioPlayer();

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (currentTrack?.previewUrl) {
      const nextSource = new URL(currentTrack.previewUrl, window.location.href).href;
      if (audio.src !== nextSource || loadedTrackRef.current !== currentTrack.listingId) {
        setPlaybackError("");
        loadedTrackRef.current = currentTrack.listingId;
        listenRef.current = { listingId: currentTrack.listingId, last: 0, listened: 0, reported: false };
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

  useEffect(() => {
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setVolumeControllable(!ios);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const collapse = (event: KeyboardEvent) => { if (event.key === "Escape") setExpanded(false); };
    window.addEventListener("keydown", collapse);
    return () => window.removeEventListener("keydown", collapse);
  }, [expanded]);

  useEffect(() => { if (!currentTrack) setExpanded(false); }, [currentTrack]);

  if (!currentTrack) return null;
  const href = listingHref({ id: currentTrack.listingId, kind: currentTrack.kind });

  return <>
    <audio
      ref={audioRef}
      preload="none"
      onTimeUpdate={() => {
        const audio = audioRef.current;
        if (!audio) return;
        setProgress(audio.currentTime || 0);
        const listen = listenRef.current;
        listen.listened = addListened(listen.listened, listen.last, audio.currentTime);
        listen.last = audio.currentTime;
        if (listen.reported || !listen.listingId || !qualifiesAsListen(listen.listened, Number.isFinite(audio.duration) ? audio.duration : 0)) return;
        listen.reported = true;
        const listingId = listen.listingId;
        fetch(`/api/listings/${encodeURIComponent(listingId)}/listens`, { method: "POST", keepalive: true })
          .then((response) => (response.ok ? response.json() : null))
          .then((result: { plays?: number } | null) => { if (typeof result?.plays === "number") setPlays(listingId, result.plays); })
          .catch(() => undefined);
      }}
      onLoadedMetadata={() => setDuration(Number.isFinite(audioRef.current?.duration) ? audioRef.current!.duration : 0)}
      onDurationChange={() => setDuration(Number.isFinite(audioRef.current?.duration) ? audioRef.current!.duration : 0)}
      onEnded={next}
      onError={() => { pause(); setPlaybackError("Preview unavailable. Please try again later."); }}
    />
    <div className={`player-chrome ${styles.player}`} role="region" aria-label="Sound preview player" data-expanded={expanded}
      style={{ "--progress": `${duration > 0 ? Math.min(100, progress / duration * 100) : 0}%` } as CSSProperties}>
      {playbackError && <p role="status" className={styles.error}>{playbackError}</p>}
      <div className={styles.row}>
        <Link href={href} className={styles.art} aria-label={`Open ${currentTrack.title}`}><img src={currentTrack.coverArt || fallbackCover(currentTrack.listingId)} alt="" /></Link>
        <button type="button" className={styles.expand} onClick={() => setExpanded(true)} aria-expanded={expanded} aria-label={`Show player controls for ${currentTrack.title}`} />
        <button type="button" className={`player-play ${styles.collapse}`} onClick={() => setExpanded(false)} aria-label="Minimise player"><ChevronDown size={22} aria-hidden="true" /></button>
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
          {volumeControllable && <label className={styles.volume}>
            <Volume2 size={16} aria-hidden="true" />
            <span className="sr-only">Volume</span>
            <input type="range" min={0} max={1} step={0.05} value={volume} aria-valuetext={`${Math.round(volume * 100)}%`} onChange={(event) => setVolume(parseFloat(event.target.value))} style={{ "--played": `${volume * 100}%` } as CSSProperties} />
          </label>}
          <button type="button" popoverTarget="player-queue" disabled={queue.length < 2} aria-label={`Up next, ${queue.length} sounds`} className={`player-play ${styles.queueButton}`}><ListMusic size={19} aria-hidden="true" /></button>
          {currentTrack.canSave !== false && <SaveSoundButton key={currentTrack.listingId} listingId={currentTrack.listingId} compact />}
          <Link href={href} className={`soundfuel-button ${styles.buy}`} aria-label={currentTrack.price ? `Buy ${currentTrack.title} from ${formatPrice(currentTrack.price)}` : `View ${currentTrack.title}`}>{currentTrack.price ? <><span className={styles.buyWord}>Buy </span>{formatPrice(currentTrack.price)}</> : "View"}</Link>
          <button type="button" onClick={close} aria-label="Close player" className={`player-play ${styles.close}`}><X size={18} aria-hidden="true" /></button>
        </div>
      </div>
      <div id="player-queue" popover="auto" className={styles.queue} aria-label="Up next">
        <p className={styles.queueTitle}>Up next</p>
        <ol>{queue.map((track, index) => <li key={`${track.listingId}-${index}`}>
          <button type="button" className={styles.queueItem} aria-current={index === queueIndex ? "true" : undefined} onClick={() => playAt(index)}>
            <img src={track.coverArt || fallbackCover(track.listingId)} alt="" />
            <span className={styles.queueMeta}><strong>{track.title}</strong><small>{track.producer}</small></span>
            {index === queueIndex && <span className={styles.queueNow}>{isPlaying ? "Playing" : "Paused"}</span>}
          </button>
        </li>)}</ol>
      </div>
      <span className={styles.miniProgress} aria-hidden="true" />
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
