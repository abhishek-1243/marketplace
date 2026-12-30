"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, Check, ChevronDown, CircleAlert, CircleCheck, Ellipsis, Info, Link2, ListFilter, Music2, Package, PencilLine, Upload, X } from "lucide-react";
import EditListingForm, { type EditState } from "./EditListingForm";
import StudioHero from "./StudioHero";
import { useUploadDraft, type UploadDraftSummary } from "./useUploadDraft";
import PlayPauseIcon from "@/components/beats/PlayPauseIcon";
import { cardTrack } from "@/components/beats/BeatCard";
import { useAudioPlayer } from "@/store/audio-player";
import { formatPrice } from "@/lib/utils";
import { sameEditValues, tagList, validateListingEdit, type ChecklistItem, type EditField, type EditValues, type ListingState, type StudioGroup } from "@/lib/studio";
import styles from "./studio.module.css";

export type StudioItem = {
  id: string; kind: string; title: string; coverArt: string; hasArtwork: boolean; genre: string;
  bpm: number | null; musicalKey: string | null; sampleCount: number | null; plays: number;
  state: ListingState; tier: string; plans: { label: string; price: number; type: string }[]; checklist: ChecklistItem[];
  previewUrl: string | null; publicHref: string | null; rightsNote: string; reviewFeedback: string | null; suggestions: string[];
  editable: EditValues | null;
};

type Filter = "all" | StudioGroup;
const FILTERS: { id: Filter; label: string }[] = [{ id: "all", label: "All" }, { id: "published", label: "Published" }, { id: "draft", label: "Drafts" }, { id: "private", label: "Private" }, { id: "sold", label: "Sold" }];
const DRAFT_KEY = "upload-draft";
type Entry = { key: string; group: StudioGroup } & ({ type: "listing"; item: StudioItem } | { type: "draft"; draft: UploadDraftSummary });

// Details open only for a chosen release. From this width they slide in beside the catalogue; below it, the same
// inspector opens as a sheet. Only one is ever rendered, so there is a single form and a single scroll position.
const PANEL_QUERY = "(min-width: 1200px)";
const subscribeWide = (onChange: () => void) => { const query = window.matchMedia(PANEL_QUERY); query.addEventListener("change", onChange); return () => query.removeEventListener("change", onChange); };
const useWide = () => useSyncExternalStore(subscribeWide, () => window.matchMedia(PANEL_QUERY).matches, () => true);

const kindName = (kind: string, plural = false) => (kind === "SOUND_PACK" ? (plural ? "sound packs" : "sound pack") : plural ? "beats" : "beat");
const draftTitle = (draft: UploadDraftSummary) => draft.progress.title || `Untitled ${kindName(draft.progress.kind)}`;

export default function StudioDashboard({ kind, items, producer, header, fallbackHero, drafts, prioritizeHero = false }: { kind: string; items: StudioItem[]; producer: { displayName: string; username: string }; header: React.ReactNode; fallbackHero: React.ReactNode; drafts: boolean; prioritizeHero?: boolean }) {
  const router = useRouter();
  const wide = useWide();
  const draft = useUploadDraft(drafts);
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [menuKey, setMenuKey] = useState<string | null>(null);
  const [edit, setEdit] = useState<EditState | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number>(undefined);
  const leaving = useRef(false);
  const asideRef = useRef<HTMLElement>(null);
  const sheetBodyRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const entries: Entry[] = [
    ...(draft && draft.progress.kind === kind ? [{ key: DRAFT_KEY, type: "draft" as const, group: "draft" as const, draft }] : []),
    ...items.map((item) => ({ key: item.id, type: "listing" as const, group: item.state.group, item })),
  ];
  const counts = Object.fromEntries(FILTERS.map(({ id }) => [id, entries.filter((entry) => id === "all" || entry.group === id).length])) as Record<Filter, number>;
  const visible = entries.filter((entry) => filter === "all" || entry.group === filter);
  // The selection survives filtering, so narrowing the list never swaps the inspector (or its edits).
  const selected = entries.find((entry) => entry.key === selectedKey) ?? null;
  const paneOpen = wide && selected !== null;
  const dirty = Boolean(edit && !sameEditValues(edit.values, edit.initial));
  const errors = edit ? validateListingEdit(edit.values) : {};

  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  // Crossing the 1200 px line: the sheet gives way to the pane; going narrower, a pane without edits simply closes.
  useEffect(() => {
    if (wide) setSheetOpen(false);
    else if (!dirtyRef.current) { setSelectedKey(null); setClosing(false); }
  }, [wide]);
  // Unmount after the exit transition; the timer covers browsers that skip transitionend (e.g. hidden tabs).
  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(() => { setClosing(false); setSelectedKey(null); }, 450);
    return () => window.clearTimeout(timer);
  }, [closing]);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);
  // A new selection (or switching between panel and sheet, or opening the editor) starts at the top, heading in view.
  const selectedEntryKey = selected?.key;
  const editingId = edit?.id;
  useEffect(() => { (wide ? asideRef.current : sheetBodyRef.current)?.scrollTo({ top: 0 }); }, [selectedEntryKey, editingId, wide, sheetOpen]);

  // Unsaved edits: confirm before any link leaves the page (header, sidebar, kind switch) and before unloading.
  useEffect(() => {
    if (!dirty) return;
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin === window.location.origin && url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault();
      setPending(() => () => {
        leaving.current = true;
        setEdit(null);
        if (url.origin === window.location.origin) router.push(`${url.pathname}${url.search}${url.hash}`);
        else window.location.assign(url.href);
      });
    };
    const unload = (event: BeforeUnloadEvent) => { if (leaving.current) return; event.preventDefault(); event.returnValue = ""; };
    document.addEventListener("click", click, true);
    window.addEventListener("beforeunload", unload);
    return () => { document.removeEventListener("click", click, true); window.removeEventListener("beforeunload", unload); };
  }, [dirty, router]);

  function notify(message: string) {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2400);
  }
  // `trigger` is the card button that asked: focus goes back to it when the details close (Safari never focuses on click).
  function show(key: string, editing = false, trigger?: HTMLElement) {
    const switching = key !== selected?.key;
    if (trigger) triggerRef.current = trigger;
    const run = () => {
      if (switching) { setEdit(null); setSaved(null); }
      setClosing(false);
      setSelectedKey(key);
      const item = items.find((entry) => entry.id === key);
      if (editing && item?.editable) {
        const values = item.editable;
        setSaved(null);
        setEdit((current) => (current?.id === key ? current : { id: key, title: item.title, initial: values, values, touched: {}, submitted: false, status: "idle" }));
      }
      // Read the width now, not from the last render, so a click straight after a resize opens the right surface.
      if (!window.matchMedia(PANEL_QUERY).matches) setSheetOpen(true);
    };
    if (switching && dirty) setPending(() => run);
    else run();
  }
  /** Close the details. The pane slides back out to the right (the way it came) before it unmounts; focus returns to the card. */
  function closeDetails() {
    const run = () => {
      setEdit(null);
      setSaved(null);
      if (window.matchMedia(PANEL_QUERY).matches) setClosing(true);
      else { setSheetOpen(false); setSelectedKey(null); }
      const trigger = triggerRef.current;
      if (trigger?.isConnected) requestAnimationFrame(() => trigger.focus({ preventScroll: true }));
    };
    if (dirty) setPending(() => run);
    else run();
  }
  function finishClosing(event: React.TransitionEvent<HTMLElement>) {
    if (event.target !== event.currentTarget || event.propertyName !== "opacity" || !closing) return;
    setClosing(false);
    setSelectedKey(null);
  }
  // Escape closes the pane, like any non-modal inspector (dialogs handle their own Escape).
  useEffect(() => {
    if (!paneOpen || closing) return;
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector("dialog[open]")) closeDetails(); };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  });

  function change(field: EditField, value: string) {
    setEdit((current) => current && { ...current, values: { ...current.values, [field]: value }, serverFields: current.serverFields && { ...current.serverFields, [field]: undefined } });
  }
  async function save() {
    if (!edit) return;
    const invalid = Object.keys(errors);
    if (invalid.length) {
      setEdit({ ...edit, submitted: true });
      requestAnimationFrame(() => document.getElementById(`edit-${invalid[0]}`)?.focus());
      return;
    }
    const { id, values } = edit;
    setEdit({ ...edit, status: "saving", error: undefined, serverFields: undefined });
    try {
      const response = await fetch(`/api/listings/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...values, tags: tagList(values.tags) }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setEdit((current) => current && { ...current, status: "error", submitted: true, error: result.error || "Could not save your changes.", serverFields: result.fields });
        return;
      }
      setEdit(null);
      setSaved(id);
      notify("Changes saved");
      router.refresh();
    } catch {
      setEdit((current) => current && { ...current, status: "error", error: "Could not reach Soundfuel. Check your connection." });
    }
  }
  async function copyLink(item: StudioItem) {
    if (!item.publicHref) return;
    try { await navigator.clipboard.writeText(new URL(item.publicHref, window.location.origin).href); notify("Link copied"); }
    catch { notify("Could not copy the link"); }
  }

  const hero = prioritizeHero ? fallbackHero : draft === undefined ? null : draft
    ? <StudioHero headline="Almost ready to drop." title={draftTitle(draft)} text={draft.progress.message} steps={draft.progress.steps} cta={{ href: "/dashboard/upload", label: "Continue draft" }} />
    : fallbackHero;
  const filterLabel = FILTERS.find((entry) => entry.id === filter)?.label ?? "All";
  const heading = filter === "all" ? `Your ${kindName(kind, true)}` : `${filterLabel} · ${kindName(kind, true)}`;
  const inspector = <Inspector entry={selected} edit={edit} errors={errors} dirty={dirty} saved={saved} onClose={closeDetails}
    onEdit={(key) => show(key, true)} onChange={change} onBlur={(field) => setEdit((current) => current && { ...current, touched: { ...current.touched, [field]: true } })}
    onSave={save} onCancel={() => setEdit(null)} onCopy={copyLink} />;

  return <>
    <div className={styles.workspace} data-pane={paneOpen ? "" : undefined}>
      <div className={styles.mainColumn}>
        {header}
        {/* One filter on the left, the release-type toggle (same pills as the homepage showcase) on the right. */}
        <div className={styles.toolbar}>
          <label className={styles.filter}>
            <ListFilter size={16} aria-hidden="true" />
            <span className="sr-only">Show</span>
            <select value={filter} onChange={(event) => setFilter(event.target.value as Filter)}>
              {FILTERS.filter(({ id }) => id === "all" || id === filter || counts[id] > 0).map(({ id, label }) => <option key={id} value={id}>{id === "all" ? `All ${kindName(kind, true)}` : label} ({counts[id]})</option>)}
            </select>
          </label>
          <nav className={styles.kindTabs} aria-label="Release type">
            <Link href="/dashboard?kind=BEAT" className={styles.kindTab} aria-current={kind === "BEAT" ? "page" : undefined}><Music2 size={15} aria-hidden="true" />Beats</Link>
            <Link href="/dashboard?kind=SOUND_PACK" className={styles.kindTab} aria-current={kind === "SOUND_PACK" ? "page" : undefined}><Package size={15} aria-hidden="true" />Sound packs</Link>
          </nav>
        </div>
        {hero && <div className={styles.heroSlot}>{hero}</div>}
        <section className={styles.catalogue} aria-labelledby="studio-catalogue">
          <div className={styles.sectionHead}><h2 id="studio-catalogue" className={styles.sectionTitle}>{heading}</h2><p className={styles.sectionCount}>{items.length} of 100</p></div>
          {visible.length ? <ul className={styles.grid}>
            {visible.map((entry) => <li key={entry.key}>{entry.type === "draft"
              ? <DraftCard draft={entry.draft} selected={entry.key === selected?.key} menuOpen={menuKey === entry.key} setMenuKey={setMenuKey} onDetails={(trigger) => show(entry.key, false, trigger)} />
              : <StudioCard item={entry.item} producer={producer} selected={entry.key === selected?.key} menuOpen={menuKey === entry.key} setMenuKey={setMenuKey} onDetails={(trigger) => show(entry.key, false, trigger)} onEdit={(trigger) => show(entry.key, true, trigger)} />}</li>)}
          </ul> : <div className={styles.empty}>
            <p>{entries.length ? `No ${filterLabel.toLowerCase()} ${kindName(kind, true)}.` : `Your ${kindName(kind, true)} will appear here with their status, files and team feedback.`}</p>
            {filter !== "all" && entries.length > 0 && <button type="button" className={styles.emptyAction} onClick={() => setFilter("all")}>Show all {kindName(kind, true)}</button>}
          </div>}
        </section>
      </div>
      {paneOpen && <aside ref={asideRef} id="studio-inspector" data-inspector-scroll="" className={styles.panel} data-closing={closing ? "" : undefined} aria-labelledby="studio-inspector-title" onTransitionEnd={finishClosing}>{inspector}</aside>}
    </div>
    {/* Dismissing the sheet (drag, Escape, backdrop) never discards typing: with unsaved edits the release stays selected. */}
    {!wide && <Sheet open={sheetOpen} bodyRef={sheetBodyRef} onClose={() => { setSheetOpen(false); if (!dirtyRef.current) { setSelectedKey(null); setEdit(null); } }}>{selected && inspector}</Sheet>}
    <ConfirmDialog title={edit?.title ?? ""} open={pending !== null} onKeep={() => setPending(null)} onDiscard={() => { const proceed = pending; setPending(null); setEdit(null); proceed?.(); }} />
    <p role="status" aria-live="polite" className={styles.toast} data-show={toast ? "" : undefined}>{toast}</p>
  </>;
}

function StatePill({ state }: { state: Pick<ListingState, "label" | "tone"> }) {
  return <span className={styles.pill} data-tone={state.tone}>{state.label}</span>;
}

type MenuEntry = { label: string; icon: React.ReactNode } & ({ onSelect: (trigger: HTMLElement) => void } | { href: string });

function StudioCard({ item, producer, selected, menuOpen, setMenuKey, onDetails, onEdit }: { item: StudioItem; producer: { displayName: string; username: string }; selected: boolean; menuOpen: boolean; setMenuKey: (key: string | null) => void; onDetails: (trigger: HTMLElement) => void; onEdit: (trigger: HTMLElement) => void }) {
  const { currentTrack, isPlaying, setTrack, toggle } = useAudioPlayer();
  const playing = currentTrack?.listingId === item.id && isPlaying;
  const pack = item.kind === "SOUND_PACK";
  const meta = [item.genre, pack ? (item.sampleCount ? `${item.sampleCount} sounds` : null) : item.bpm ? `${item.bpm} BPM` : null].filter(Boolean).join(" · ");
  function play() {
    if (currentTrack?.listingId === item.id) { toggle(); return; }
    setTrack(cardTrack({ id: item.id, kind: item.kind, title: item.title, coverArt: item.coverArt, previewUrl: item.previewUrl, genre: item.genre, bpm: item.bpm, musicalKey: item.musicalKey, plays: item.plays, producer, licensePlans: item.plans }, false));
  }
  const entries: MenuEntry[] = [
    { label: "Show details", icon: <Info size={16} aria-hidden="true" />, onSelect: onDetails },
    ...(item.editable ? [{ label: "Edit details", icon: <PencilLine size={16} aria-hidden="true" />, onSelect: onEdit }] : []),
    ...(item.publicHref ? [{ label: "View listing", icon: <ArrowUpRight size={16} aria-hidden="true" />, href: item.publicHref }] : []),
  ];
  return <article className={styles.card} data-selected={selected ? "" : undefined} aria-labelledby={`card-${item.id}`}>
    <div className={`${styles.cardArt} card-art`}>
      <img src={item.coverArt} alt="" width={320} height={320} loading="lazy" />
      <button type="button" onClick={play} aria-label={`${playing ? "Pause" : "Play"} ${item.title}`} aria-pressed={playing} disabled={!item.previewUrl} className="card-play"><PlayPauseIcon playing={playing} /></button>
    </div>
    <div className={styles.cardBody}>
      <h3 id={`card-${item.id}`} className={styles.cardTitle}>{item.title}</h3>
      {meta && <p className={styles.cardMeta}>{meta}</p>}
      <div className={styles.cardFoot}><StatePill state={item.state} /><CardMenu id={item.id} title={item.title} open={menuOpen} setMenuKey={setMenuKey} entries={entries} /></div>
    </div>
  </article>;
}

function DraftCard({ draft, selected, menuOpen, setMenuKey, onDetails }: { draft: UploadDraftSummary; selected: boolean; menuOpen: boolean; setMenuKey: (key: string | null) => void; onDetails: (trigger: HTMLElement) => void }) {
  const title = draftTitle(draft);
  const files = draft.progress.steps[0].done ? "Files added" : "Files missing";
  const entries: MenuEntry[] = [
    { label: "Show details", icon: <Info size={16} aria-hidden="true" />, onSelect: onDetails },
    { label: "Continue upload", icon: <Upload size={16} aria-hidden="true" />, href: "/dashboard/upload" },
  ];
  return <article className={styles.card} data-selected={selected ? "" : undefined} aria-labelledby="card-upload-draft">
    <div className={styles.cardArt}><img src={draft.art} alt="" width={320} height={320} /></div>
    <div className={styles.cardBody}>
      <h3 id="card-upload-draft" className={styles.cardTitle}>{title}</h3>
      <p className={styles.cardMeta}>Unfinished upload · {files}</p>
      <div className={styles.cardFoot}><StatePill state={{ label: "Draft", tone: "neutral" }} /><CardMenu id={DRAFT_KEY} title={title} open={menuOpen} setMenuKey={setMenuKey} entries={entries} /></div>
    </div>
  </article>;
}

/**
 * The card's actions in one place: a ⋯ button whose menu grows from the button (anchored origin) and reverses smoothly if
 * closed mid-way. Arrow keys move through items, Escape and outside clicks close it, and focus returns to the button.
 */
function CardMenu({ id, title, open, setMenuKey, entries }: { id: string; title: string; open: boolean; setMenuKey: (key: string | null) => void; entries: MenuEntry[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ x: "start" | "end"; y: "above" | "below" }>({ x: "end", y: "above" });
  // Open toward the room on screen: hang from the right edge of the button unless that would cross the left edge of the
  // viewport (left-hand cards on phones), and drop below the button when there is no room above it (under the header).
  function toggle() {
    if (open) { setMenuKey(null); return; }
    const button = trigger.current?.getBoundingClientRect();
    const menu = menuRef.current;
    if (button && menu) {
      const gutter = 12;
      const width = Math.min(menu.scrollWidth || 192, window.innerWidth - gutter * 2);
      const height = entries.length * 44 + 12;
      const header = document.querySelector("body > header")?.getBoundingClientRect().bottom ?? 0;
      setPlace({
        x: button.right - width >= gutter || button.left + width > window.innerWidth - gutter ? "end" : "start",
        y: button.top - height - 6 >= header + gutter ? "above" : "below",
      });
    }
    setMenuKey(id);
  }
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!wrap.current?.contains(event.target as Node)) setMenuKey(null); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); setMenuKey(null); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    // Capture phase: this Escape closes only the menu, before the details pane hears it.
    document.addEventListener("keydown", escape, true);
    wrap.current?.querySelector<HTMLElement>("[role='menuitem']")?.focus();
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape, true); };
  }, [open, setMenuKey]);
  function keys(event: React.KeyboardEvent) {
    const items = [...(wrap.current?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? [])];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = event.key === "ArrowDown" ? (index + 1) % items.length : event.key === "ArrowUp" ? (index - 1 + items.length) % items.length : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : -1;
    if (next >= 0) { event.preventDefault(); items[next]?.focus(); }
    if (event.key === "Tab") setMenuKey(null);
  }
  return <div className={styles.menuWrap} ref={wrap}>
    <button ref={trigger} type="button" className={styles.menuButton} aria-haspopup="menu" aria-expanded={open} aria-controls={`menu-${id}`} aria-label={`More for ${title}`} onClick={toggle}><Ellipsis size={20} aria-hidden="true" /></button>
    <div ref={menuRef} id={`menu-${id}`} role="menu" aria-label={title} className={styles.menu} data-open={open ? "" : undefined} data-x={place.x} data-y={place.y} onKeyDown={keys}>
      {entries.map((entry) => "href" in entry
        ? <Link key={entry.label} role="menuitem" href={entry.href} className={styles.menuItem} onClick={() => setMenuKey(null)}>{entry.icon}{entry.label}</Link>
        : <button key={entry.label} type="button" role="menuitem" className={styles.menuItem} onClick={() => { setMenuKey(null); if (trigger.current) entry.onSelect(trigger.current); }}>{entry.icon}{entry.label}</button>)}
    </div>
  </div>;
}

type InspectorProps = {
  entry: Entry | null; onClose: () => void; edit: EditState | null; errors: Partial<Record<EditField, string>>; dirty: boolean; saved: string | null;
  onEdit: (key: string) => void; onChange: (field: EditField, value: string) => void; onBlur: (field: EditField) => void;
  onSave: () => void; onCancel: () => void; onCopy: (item: StudioItem) => void;
};

function Inspector(props: InspectorProps) {
  const { entry } = props;
  if (!entry) return null;
  return entry.type === "draft" ? <DraftInspector key={entry.key} draft={entry.draft} onClose={props.onClose} /> : <ListingInspector key={entry.key} item={entry.item} {...props} />;
}

/**
 * Apple's large-title pattern: the big title sits under the artwork; once it scrolls under the pinned bar, the bar shows
 * the name instead of its label, so the pane always says what it is showing.
 */
function useCollapsedTitle() {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    const title = titleRef.current;
    const root = title?.closest<HTMLElement>("[data-inspector-scroll]");
    if (!title || !root) return;
    const observer = new IntersectionObserver(([entry]) => setCollapsed(!entry.isIntersecting), { root, rootMargin: "-56px 0px 0px 0px" });
    observer.observe(title);
    return () => observer.disconnect();
  }, []);
  return [titleRef, collapsed] as const;
}

function InspectorBar({ label, title, collapsed, onClose }: { label: string; title: string; collapsed: boolean; onClose: () => void }) {
  return <div className={styles.inspectorBar} data-collapsed={collapsed ? "" : undefined}>
    <div className={styles.barText}>
      <p className={styles.barLabel} aria-hidden={collapsed}>{label}</p>
      <p className={styles.barTitle} aria-hidden={!collapsed}>{title}</p>
    </div>
    <button type="button" className={styles.inspectorClose} onClick={onClose} aria-label="Close details" title="Close"><X size={18} aria-hidden="true" /></button>
  </div>;
}

function ListingInspector({ item, edit, errors, dirty, saved, onClose, onEdit, onChange, onBlur, onSave, onCancel, onCopy }: InspectorProps & { item: StudioItem }) {
  const [titleRef, collapsed] = useCollapsedTitle();
  const editing = edit?.id === item.id;
  const required = item.checklist.filter((entry) => !entry.optional);
  const optional = item.checklist.filter((entry) => entry.optional);
  const missingRequired = required.some((entry) => !entry.done);
  const attention = item.state.tone === "warning" || item.state.tone === "danger";
  const pack = item.kind === "SOUND_PACK";
  const facts = [pack ? "Sound pack" : "Beat", item.genre, pack ? (item.sampleCount ? `${item.sampleCount} sounds` : null) : item.bpm ? `${item.bpm} BPM` : null].filter(Boolean).join(" · ");
  return <div className={styles.inspector}>
    <InspectorBar label="Listing details" title={item.title} collapsed={collapsed} onClose={onClose} />
    <div className={styles.inspectorBody}>
      <div>
        <img src={item.coverArt} alt="" className={styles.inspectorArt} width={352} height={352} />
        <h2 ref={titleRef} id="studio-inspector-title" className={styles.inspectorTitle}>{item.title}</h2>
        <p className={styles.inspectorMeta}><StatePill state={item.state} /><span>{facts}</span></p>
        <div className={styles.inspectorActions}>
          {item.editable && <button type="button" className={styles.actionPrimary} disabled={editing} onClick={() => onEdit(item.id)}><PencilLine size={16} aria-hidden="true" />{editing ? "Editing" : "Edit info"}</button>}
          {item.publicHref && <Link href={item.publicHref} className={styles.actionSecondary}>View listing<ArrowUpRight size={16} aria-hidden="true" /></Link>}
          {item.publicHref && <button type="button" className={styles.actionIcon} onClick={() => onCopy(item)} aria-label="Copy listing link" title="Copy link"><Link2 size={16} aria-hidden="true" /></button>}
        </div>
      </div>

      {saved === item.id && !editing && <div role="status" className={styles.alertSuccess}><CircleCheck size={18} aria-hidden="true" /><p><span className={styles.alertTitle}>Changes saved.</span> Your listing keeps its visibility.</p></div>}
      {editing && edit && <EditListingForm edit={edit} errors={errors} dirty={dirty} onChange={onChange} onBlur={onBlur} onSave={onSave} onCancel={onCancel} />}

      {attention && <section className={styles.notice} data-tone={item.state.tone} aria-labelledby="inspector-status"><h3 id="inspector-status" className={styles.cardHeading}>{item.state.label}</h3><p>{item.state.detail}</p></section>}
      {item.reviewFeedback && <section className={styles.notice} data-tone="feedback" aria-labelledby="inspector-feedback"><h3 id="inspector-feedback" className={styles.cardHeading}>Team feedback</h3><p>{item.reviewFeedback}</p></section>}

      <section className={styles.paneCard} aria-labelledby="inspector-required">
        <h3 id="inspector-required" className={styles.cardHeading}>Required to publish</h3>
        <FileList entries={required} />
        <p className={styles.cardText} data-tone={missingRequired ? "warning" : undefined}>{missingRequired ? "A required file is missing. Files are fixed once published, so the team adds it for you." : "All required files are in."}</p>
        {missingRequired && <Link href="/contact" className={styles.inlineLink}>Contact the team</Link>}
      </section>

      {optional.length > 0 && <section className={styles.paneCard} aria-labelledby="inspector-optional">
        <h3 id="inspector-optional" className={styles.cardHeading}>Optional licence upgrades</h3>
        <FileList entries={optional} />
        <p className={styles.cardText}>Not needed to sell. A WAV adds a Premium licence; stems add Exclusive.</p>
        {optional.some((entry) => !entry.done) && <Link href="/contact" className={styles.inlineLink}>Add upgrade files</Link>}
      </section>}

      <div className={`${styles.paneCard} ${styles.disclosures}`}>
        {!attention && <Disclosure title="Visibility" summary={item.state.label}><p>{item.state.detail}</p></Disclosure>}
        <Disclosure title="Licences and plays" summary={`${item.plans.length} ${item.plans.length === 1 ? "licence" : "licences"} · ${item.plays.toLocaleString("en-IN")} plays`}>
          <dl className={styles.facts}>
            {item.plans.map((plan) => <div key={plan.type}><dt>{plan.label}</dt><dd>{formatPrice(plan.price)}</dd></div>)}
            <div><dt>Plays</dt><dd>{item.plays.toLocaleString("en-IN")}</dd></div>
          </dl>
        </Disclosure>
        {item.suggestions.length > 0 && <Disclosure title="Improve placement" summary={`${item.suggestions.length} ${item.suggestions.length === 1 ? "tip" : "tips"}`}>
          <ul className={styles.tips}>{item.suggestions.map((tip) => <li key={tip}>{tip}</li>)}</ul>
          <p>Marketplace ranking favours complete files and accurate details. Scores stay internal.</p>
        </Disclosure>}
        <Disclosure title="Rights" summary={item.state.group === "published" ? "Declared" : item.state.label}><p>{item.rightsNote} Only upload files you have the rights to.</p></Disclosure>
      </div>
      <HelpCard />
    </div>
  </div>;
}

function DraftInspector({ draft, onClose }: { draft: UploadDraftSummary; onClose: () => void }) {
  const [titleRef, collapsed] = useCollapsedTitle();
  const { progress, slots } = draft;
  const pack = progress.kind === "SOUND_PACK";
  const files: ChecklistItem[] = [
    { id: "artwork", label: "Artwork", done: slots.includes("COVER"), optional: false },
    { id: "preview", label: pack ? "Demo MP3" : "Listening preview", done: slots.includes("PREVIEW"), optional: false },
    { id: "master", label: pack ? "Pack ZIP" : "Untagged MP3", done: slots.includes(pack ? "PACK" : "MP3"), optional: false },
  ];
  return <div className={styles.inspector}>
    <InspectorBar label="Draft details" title={draftTitle(draft)} collapsed={collapsed} onClose={onClose} />
    <div className={styles.inspectorBody}>
      <div>
        <img src={draft.art} alt="" className={styles.inspectorArt} width={352} height={352} />
        <h2 ref={titleRef} id="studio-inspector-title" className={styles.inspectorTitle}>{draftTitle(draft)}</h2>
        <p className={styles.inspectorMeta}><StatePill state={{ label: "Draft", tone: "neutral" }} /><span>Unfinished upload</span></p>
        <div className={styles.inspectorActions}><Link href="/dashboard/upload" className={styles.actionPrimary}>Continue upload</Link></div>
      </div>
      <section className={styles.paneCard} aria-labelledby="inspector-progress">
        <h3 id="inspector-progress" className={styles.cardHeading}>Progress</h3>
        <FileList entries={progress.steps.map((step) => ({ id: step.id, label: step.label, done: step.done, optional: false }))} />
        <p className={styles.cardText}>{progress.message}</p>
      </section>
      <section className={styles.paneCard} aria-labelledby="inspector-draft-files">
        <h3 id="inspector-draft-files" className={styles.cardHeading}>Required to publish</h3>
        <FileList entries={files} />
        <p className={styles.cardText}>Saved in this browser tab until you publish it or sign out.</p>
      </section>
      <HelpCard />
    </div>
  </div>;
}

function FileList({ entries }: { entries: ChecklistItem[] }) {
  return <ul className={styles.checklist}>{entries.map((entry) => <li key={entry.id} data-state={entry.done ? "done" : entry.optional ? "optional" : "missing"}>
    <span className={styles.checkMark}>{entry.done ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : !entry.optional && <CircleAlert size={14} aria-hidden="true" />}</span>
    <span>{entry.label}<span className="sr-only">{entry.done ? ", done" : entry.optional ? ", not added" : ", missing"}</span></span>
  </li>)}</ul>;
}

function Disclosure({ title, summary, children }: { title: string; summary: string; children: React.ReactNode }) {
  return <details className={styles.disclosure}>
    <summary><span className={styles.disclosureTitle}>{title}</span><span className={styles.disclosureSummary}>{summary}</span><ChevronDown size={16} aria-hidden="true" className={styles.chevron} /></summary>
    <div className={styles.disclosureBody}>{children}</div>
  </details>;
}

function HelpCard() {
  return <section className={`${styles.paneCard} ${styles.helpCard}`} aria-labelledby="inspector-help">
    <h3 id="inspector-help" className={styles.helpTitle}>Need a hand?</h3>
    <p className={styles.cardText}>Questions about files, rights or payouts go to the team.</p>
    <Link href="/contact" className={styles.inlineLink}>Contact the team</Link>
  </section>;
}

/** Losing typed work is destructive, so it is the one place the studio asks for confirmation. */
function ConfirmDialog({ open, title, onKeep, onDiscard }: { open: boolean; title: string; onKeep: () => void; onDiscard: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);
  return <dialog ref={dialog} className={styles.confirm} aria-labelledby="studio-confirm-title" aria-describedby="studio-confirm-text" onClose={onKeep}>
    <h2 id="studio-confirm-title">Discard unsaved changes?</h2>
    <p id="studio-confirm-text">Your edits to “{title}” have not been saved.</p>
    <div className={styles.confirmActions}>
      <button type="button" className="soundfuel-button-secondary" autoFocus onClick={onKeep}>Keep editing</button>
      <button type="button" className={styles.destructive} onClick={onDiscard}>Discard changes</button>
    </div>
  </dialog>;
}

// Apple's momentum projection (Designing Fluid Interfaces): where a flick would come to rest.
const project = (velocity: number, rate = 0.998) => ((velocity / 1000) * rate) / (1 - rate);
const rubberband = (overshoot: number, size: number, constant = 0.55) => (overshoot * size * constant) / (size + constant * Math.abs(overshoot));

/** Bottom sheet below 1200 px: enters and leaves through the bottom edge, and follows the finger when dragged. */
function Sheet({ open, onClose, bodyRef, children }: { open: boolean; onClose: () => void; bodyRef: React.RefObject<HTMLDivElement | null>; children: React.ReactNode }) {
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
    // Decide from where the gesture is heading, not where it was released; the transition continues from the finger.
    element.style.transform = "";
    if (state.offset + project(velocity) > element.offsetHeight * 0.45) element.close();
  }

  return <dialog ref={dialog} className={styles.sheet} aria-labelledby="studio-inspector-title" onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className={styles.sheetGrab} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <span className={styles.grabber} aria-hidden="true" />
    </div>
    <div ref={bodyRef} data-inspector-scroll="" className={styles.sheetBody}>{children}</div>
  </dialog>;
}
