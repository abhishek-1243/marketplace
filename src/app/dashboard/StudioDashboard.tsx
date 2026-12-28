"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, Ellipsis, X } from "lucide-react";
import EditListingForm from "./EditListingForm";
import PlayPauseIcon from "@/components/beats/PlayPauseIcon";
import { cardTrack } from "@/components/beats/BeatCard";
import { useAudioPlayer } from "@/store/audio-player";
import { formatPrice } from "@/lib/utils";
import type { ChecklistItem, ListingState, StudioGroup } from "@/lib/studio";
import styles from "./studio.module.css";

export type StudioItem = {
  id: string; kind: string; title: string; coverArt: string; hasArtwork: boolean; genre: string;
  bpm: number | null; musicalKey: string | null; sampleCount: number | null; plays: number;
  state: ListingState; tier: string; plans: { label: string; price: number; type: string }[]; checklist: ChecklistItem[];
  previewUrl: string | null; publicHref: string | null; rightsNote: string; reviewFeedback: string | null; suggestions: string[];
  editable: { title: string; description: string | null; region: string | null; instruments: string | null; tags: string[] } | null;
};

type Filter = "all" | StudioGroup;
const FILTERS: { id: Filter; label: string }[] = [{ id: "all", label: "All" }, { id: "published", label: "Published" }, { id: "private", label: "Private" }, { id: "sold", label: "Sold" }];
// The details panel sits beside the catalogue from this width; below it, choosing a release opens a sheet instead.
const PANEL_QUERY = "(min-width: 1200px)";
const kindName = (kind: string, plural = false) => (kind === "SOUND_PACK" ? (plural ? "sound packs" : "sound pack") : plural ? "beats" : "beat");

export default function StudioDashboard({ kind, items, producer, header, hero }: { kind: string; items: StudioItem[]; producer: { displayName: string; username: string }; header: React.ReactNode; hero: React.ReactNode }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.id ?? null);
  const [edit, setEdit] = useState<{ id: string; nonce: number } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number>(undefined);

  const counts = Object.fromEntries(FILTERS.map(({ id }) => [id, id === "all" ? items.length : items.filter((item) => item.state.group === id).length])) as Record<Filter, number>;
  const visible = filter === "all" ? items : items.filter((item) => item.state.group === filter);
  const selected = visible.find((item) => item.id === selectedId) ?? visible[0] ?? null;

  useEffect(() => {
    const wide = window.matchMedia(PANEL_QUERY);
    const close = () => { if (wide.matches) setSheetOpen(false); };
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  function select(id: string, editing = false) {
    setSelectedId(id);
    setMenuId(null);
    if (editing) setEdit((current) => ({ id, nonce: (current?.nonce ?? 0) + 1 }));
    if (!window.matchMedia(PANEL_QUERY).matches) setSheetOpen(true);
  }
  function notify(message: string) {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2200);
  }
  async function copyLink(item: StudioItem) {
    setMenuId(null);
    if (!item.publicHref) return;
    try { await navigator.clipboard.writeText(new URL(item.publicHref, window.location.origin).href); notify("Link copied"); }
    catch { notify("Could not copy the link"); }
  }

  const panel = (prefix: string) => <DetailsPanel item={selected} prefix={prefix} edit={edit} />;
  const heading = filter === "all" ? `Your ${kindName(kind, true)}` : `${FILTERS.find((entry) => entry.id === filter)?.label} ${kindName(kind, true)}`;

  return <>
    <div className={styles.workspace}>
      <div className={styles.mainColumn}>
        {header}
        <div className={styles.toolbar}>
          <div className={styles.chips} role="group" aria-label={`Filter your ${kindName(kind, true)}`}>
            {FILTERS.filter(({ id }) => id === "all" || counts[id] > 0).map(({ id, label }) => <button key={id} type="button" className={styles.chip} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}<span className={styles.chipCount}>{counts[id]}</span></button>)}
          </div>
          <nav className={styles.segmented} aria-label="Release type">
            <Link href="/dashboard?kind=BEAT" className={styles.segment} aria-current={kind === "BEAT" ? "page" : undefined}>Beats</Link>
            <Link href="/dashboard?kind=SOUND_PACK" className={styles.segment} aria-current={kind === "SOUND_PACK" ? "page" : undefined}>Sound packs</Link>
          </nav>
        </div>
        {hero && <div className={styles.heroSlot}>{hero}</div>}
        <section className={styles.catalogue} aria-labelledby="studio-catalogue">
          <div className={styles.sectionHead}><h2 id="studio-catalogue" className={styles.sectionTitle}>{heading}</h2><p className={styles.sectionCount}>{items.length} of 100</p></div>
          {visible.length ? <ul className={styles.grid}>
            {visible.map((item) => <li key={item.id}><StudioCard item={item} producer={producer} selected={item.id === selected?.id} menuOpen={menuId === item.id} setMenuId={setMenuId} onSelect={(editing) => select(item.id, editing)} onCopy={() => copyLink(item)} /></li>)}
          </ul> : <p className={styles.empty}>{items.length ? `No ${FILTERS.find((entry) => entry.id === filter)?.label.toLowerCase()} ${kindName(kind, true)}.` : `Your ${kindName(kind, true)} will appear here with their status, files and team feedback.`}</p>}
        </section>
      </div>
      <aside className={styles.panel} aria-labelledby="studio-panel-title">{panel("studio-panel")}</aside>
    </div>
    <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} labelledBy="studio-sheet-title">{panel("studio-sheet")}</Sheet>
    <p role="status" aria-live="polite" className={styles.toast} data-show={toast ? "" : undefined}>{toast}</p>
  </>;
}

function StatePill({ state }: { state: ListingState }) {
  return <span className={styles.pill} data-tone={state.tone}>{state.label}</span>;
}

function StudioCard({ item, producer, selected, menuOpen, setMenuId, onSelect, onCopy }: { item: StudioItem; producer: { displayName: string; username: string }; selected: boolean; menuOpen: boolean; setMenuId: (id: string | null) => void; onSelect: (editing?: boolean) => void; onCopy: () => void }) {
  const { currentTrack, isPlaying, setTrack, toggle } = useAudioPlayer();
  const playing = currentTrack?.listingId === item.id && isPlaying;
  const pack = item.kind === "SOUND_PACK";
  const meta = [item.genre, pack ? (item.sampleCount ? `${item.sampleCount} sounds` : null) : item.bpm ? `${item.bpm} BPM` : null].filter(Boolean).join(" · ");
  function play() {
    if (currentTrack?.listingId === item.id) { toggle(); return; }
    setTrack(cardTrack({ id: item.id, kind: item.kind, title: item.title, coverArt: item.coverArt, previewUrl: item.previewUrl, genre: item.genre, bpm: item.bpm, musicalKey: item.musicalKey, plays: item.plays, producer, licensePlans: item.plans }, false));
  }
  return <article className={styles.card} data-selected={selected ? "" : undefined}>
    <div className={`${styles.cardArt} card-art`}>
      <img src={item.coverArt} alt="" width={320} height={320} loading="lazy" />
      <button type="button" onClick={play} aria-label={`${playing ? "Pause" : "Play"} ${item.title}`} aria-pressed={playing} disabled={!item.previewUrl} className="card-play"><PlayPauseIcon playing={playing} /></button>
    </div>
    <div className={styles.cardBody}>
      <h3 className={styles.cardTitle}><button type="button" className={styles.cardSelect} aria-pressed={selected} aria-label={`${item.title}: show details`} onClick={() => onSelect()}>{item.title}</button></h3>
      {meta && <p className={styles.cardMeta}>{meta}</p>}
      <div className={styles.cardFoot}><StatePill state={item.state} /><CardMenu item={item} open={menuOpen} setMenuId={setMenuId} onSelect={onSelect} onCopy={onCopy} /></div>
    </div>
  </article>;
}

// setMenuId is the parent's state setter, so it is stable: the effect runs only when the menu opens or closes.
function CardMenu({ item, open, setMenuId, onSelect, onCopy }: { item: StudioItem; open: boolean; setMenuId: (id: string | null) => void; onSelect: (editing?: boolean) => void; onCopy: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const onOpenChange = (next: boolean) => setMenuId(next ? item.id : null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!wrap.current?.contains(event.target as Node)) setMenuId(null); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setMenuId(null); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    wrap.current?.querySelector<HTMLElement>("[role='menuitem']")?.focus();
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open, setMenuId]);
  function keys(event: React.KeyboardEvent) {
    const entries = [...(wrap.current?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? [])];
    const index = entries.indexOf(document.activeElement as HTMLElement);
    const next = event.key === "ArrowDown" ? (index + 1) % entries.length : event.key === "ArrowUp" ? (index - 1 + entries.length) % entries.length : event.key === "Home" ? 0 : event.key === "End" ? entries.length - 1 : -1;
    if (next >= 0) { event.preventDefault(); entries[next]?.focus(); }
    if (event.key === "Tab") onOpenChange(false);
  }
  return <div className={styles.menuWrap} ref={wrap}>
    <button ref={trigger} type="button" className={styles.menuButton} aria-haspopup="menu" aria-expanded={open} aria-label={`More for ${item.title}`} onClick={() => onOpenChange(!open)}><Ellipsis size={20} aria-hidden="true" /></button>
    <div role="menu" aria-label={item.title} className={styles.menu} data-open={open ? "" : undefined} onKeyDown={keys}>
      <button type="button" role="menuitem" className={styles.menuItem} onClick={() => onSelect()}>Show details</button>
      {item.editable && <button type="button" role="menuitem" className={styles.menuItem} onClick={() => onSelect(true)}>Edit details</button>}
      {item.publicHref && <Link role="menuitem" href={item.publicHref} className={styles.menuItem}>View listing</Link>}
      {item.publicHref && <button type="button" role="menuitem" className={styles.menuItem} onClick={onCopy}>Copy link</button>}
    </div>
  </div>;
}

function DetailsPanel({ item, prefix, edit }: { item: StudioItem | null; prefix: string; edit: { id: string; nonce: number } | null }) {
  const title = <h2 id={`${prefix}-title`} className={styles.panelTitle}>Listing details</h2>;
  const help = <>
    <hr className={styles.divider} />
    <p className={styles.panelNote}>Only upload files you have the rights to.</p>
    <hr className={styles.divider} />
    <p className={styles.helpTitle}>Need a hand?</p>
    <Link href="/contact" className={styles.helpLink}>Contact the team</Link>
  </>;
  if (!item) return <div className={styles.details}>{title}<p className={styles.panelText}>Choose a release to see its files, visibility and team feedback.</p>{help}</div>;
  const editing = edit?.id === item.id;
  return <div className={styles.details}>
    {title}
    <div className={styles.detailHead}>
      <img src={item.coverArt} alt="" width={72} height={72} />
      <div className="min-w-0"><p className={styles.detailName}>{item.title}</p><p className={styles.detailMeta}>{item.state.label} · {item.kind === "SOUND_PACK" ? "Sound pack" : "Beat"}</p></div>
    </div>

    <section className={styles.panelSection} aria-labelledby={`${prefix}-files`}>
      <h3 id={`${prefix}-files`} className={styles.panelHeading}>Release files</h3>
      <ul className={styles.checklist}>{item.checklist.map((entry) => <li key={entry.id} data-done={entry.done ? "" : undefined} data-optional={entry.optional ? "" : undefined}>
        <span className={styles.checkMark}>{entry.done && <Check size={13} strokeWidth={3} aria-hidden="true" />}</span>
        <span>{entry.label}<span className="sr-only">{entry.done ? ", added" : entry.optional ? ", optional, not added" : ", missing"}</span></span>
      </li>)}</ul>
      {item.checklist.some((entry) => !entry.done) && <p className={styles.panelText}>Files are fixed once published. To add or replace audio, contact the team.</p>}
    </section>

    <section className={styles.panelSection} aria-labelledby={`${prefix}-visibility`}>
      <h3 id={`${prefix}-visibility`} className={styles.panelHeading}>Visibility</h3>
      <StatePill state={item.state} />
      <p className={styles.panelText}>{item.state.detail}</p>
    </section>

    <section className={styles.panelSection} aria-labelledby={`${prefix}-licences`}>
      <h3 id={`${prefix}-licences`} className={styles.panelHeading}>Licences and plays</h3>
      <dl className={styles.facts}>
        {item.plans.map((plan) => <div key={plan.type}><dt>{plan.label}</dt><dd>{formatPrice(plan.price)}</dd></div>)}
        <div><dt>Plays</dt><dd>{item.plays.toLocaleString("en-IN")}</dd></div>
      </dl>
    </section>

    {item.reviewFeedback && <section className={styles.feedback} aria-labelledby={`${prefix}-feedback`}>
      <h3 id={`${prefix}-feedback`} className={styles.panelHeading}>Team feedback</h3>
      <p>{item.reviewFeedback}</p>
    </section>}

    {item.suggestions.length > 0 && <section className={styles.panelSection} aria-labelledby={`${prefix}-tips`}>
      <h3 id={`${prefix}-tips`} className={styles.panelHeading}>Improve placement</h3>
      <ul className={styles.tips}>{item.suggestions.map((tip) => <li key={tip}>{tip}</li>)}</ul>
      <p className={styles.panelText}>Marketplace ranking favours complete files and accurate details. Scores stay internal.</p>
    </section>}

    {item.editable && <div className={styles.panelSection}><EditListingForm key={`${item.id}-${edit && editing ? edit.nonce : 0}`} defaultOpen={editing} item={{ id: item.id, ...item.editable }} /></div>}

    <hr className={styles.divider} />
    <p className={styles.panelNote}>{item.rightsNote} Only upload files you have the rights to.</p>
    <hr className={styles.divider} />
    <p className={styles.helpTitle}>Need a hand?</p>
    <Link href="/contact" className={styles.helpLink}>Contact the team</Link>
  </div>;
}

// Apple's momentum projection (Designing Fluid Interfaces): where a flick would come to rest.
const project = (velocity: number, rate = 0.998) => ((velocity / 1000) * rate) / (1 - rate);
const rubberband = (overshoot: number, size: number, constant = 0.55) => (overshoot * size * constant) / (size + constant * Math.abs(overshoot));

/** Bottom sheet for phones and tablets: enters and leaves through the bottom edge, and follows the finger when dragged. */
function Sheet({ open, onClose, labelledBy, children }: { open: boolean; onClose: () => void; labelledBy: string; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ id: number; start: number; offset: number; samples: { y: number; t: number }[] } | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) { element.style.transform = ""; element.showModal(); }
    if (!open && element.open) element.close();
  }, [open]);

  function down(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, start: event.clientY, offset: 0, samples: [{ y: event.clientY, t: event.timeStamp }] };
    dialog.current?.setAttribute("data-dragging", "");
  }
  function move(event: React.PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    const element = dialog.current;
    if (!state || state.id !== event.pointerId || !element) return;
    const delta = event.clientY - state.start;
    state.offset = delta >= 0 ? delta : rubberband(delta, element.offsetHeight);
    state.samples = [...state.samples.slice(-4), { y: event.clientY, t: event.timeStamp }];
    element.style.transform = `translateY(${state.offset}px)`;
  }
  function up(event: React.PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    const element = dialog.current;
    if (!state || state.id !== event.pointerId || !element) return;
    drag.current = null;
    element.removeAttribute("data-dragging");
    const first = state.samples[0];
    const last = state.samples.at(-1) ?? first;
    const velocity = last.t > first.t ? ((last.y - first.y) / (last.t - first.t)) * 1000 : 0;
    // Decide from where the gesture is heading, not where it was released. The CSS transition then starts from the
    // current position, so the sheet continues from under the finger either way.
    element.style.transform = "";
    if (state.offset + project(velocity) > element.offsetHeight * 0.45) element.close();
  }

  return <dialog ref={dialog} className={styles.sheet} aria-labelledby={labelledBy} onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className={styles.sheetGrab} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <span className={styles.grabber} aria-hidden="true" />
      <button type="button" className={styles.sheetClose} onClick={onClose} aria-label="Close listing details"><X size={18} aria-hidden="true" /></button>
    </div>
    <div className={styles.sheetBody}>{children}</div>
  </dialog>;
}
