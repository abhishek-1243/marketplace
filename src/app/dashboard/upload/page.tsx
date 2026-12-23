"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, ArrowUpRight, Check, CheckCircle2, ChevronRight, Disc3, FileArchive, Headphones, ImagePlus, Info, Loader2, LockKeyhole, Music2, Plus, ShieldCheck, Upload, X } from "lucide-react";
import { GENRES, KEYS, MAX_ASSET_BYTES, MAX_PREVIEW_BYTES, MOODS } from "@/lib/catalog-policy";
import { getUploadErrors, type UploadForm } from "@/lib/upload-form";
import { createUploadSession, fetchUploadSession, isUploadCancelled, publishListing, resumePoint, uploadAudio, uploadCover, UploadRequestError, type RemoteFile, type ResumePoint } from "@/lib/upload-client";
import { clearUploadDraft, loadUploadDraft, saveUploadDraft } from "@/lib/upload-draft";
import styles from "./upload.module.css";

const AUDIO_SLOTS = ["PREVIEW", "MP3", "WAV", "STEMS", "PACK"] as const;

type AssetType = (typeof AUDIO_SLOTS)[number];
type Slot = AssetType | "COVER";
type UploadState = { status: "uploading" | "done" | "error"; progress: number; error?: string };
type UploadTask = { file: File; promise: Promise<void>; controller: AbortController };

const DEFAULT_FORM: UploadForm = {
  kind: "BEAT", title: "", genre: "", mood: "", bpm: "", musicalKey: "", tags: "", description: "", region: "", instruments: "",
  sampleCount: "", aiDisclosure: "NONE", rightsEvidence: "", sampleDisclosure: "NO_SAMPLES", rightsWarranty: false,
  basicPrice: 999, premiumPrice: 2999, exclusivePrice: 25000,
};

function uploadLabel(upload?: UploadState) {
  if (upload?.status === "uploading") return ` · Uploading ${Math.round(upload.progress * 100)}%`;
  if (upload?.status === "done") return " · Uploaded";
  if (upload?.status === "error") return ` · Upload failed: ${upload.error}. It retries when you publish.`;
  return "";
}

function useFileUrl(file: File | null | undefined) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file) { setUrl(""); return; }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}

function FileSlot({ type, title, hint, file, upload, required, disabled, error, onSelect }: {
  type: AssetType; title: string; hint: string; file?: { name: string; size: number }; upload?: UploadState; required: boolean; disabled: boolean;
  error?: string; onSelect: (file: File | undefined) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const accept = type === "PACK" || type === "STEMS" ? ".zip,application/zip" : type === "WAV" ? ".wav,audio/wav,audio/x-wav" : ".mp3,audio/mpeg";
  const Icon = type === "PACK" || type === "STEMS" ? FileArchive : type === "PREVIEW" ? Headphones : Music2;
  return <div><div className={`${styles.fileSlot} ${file ? styles.fileSelected : ""} ${dragging ? styles.fileDragging : ""}`}
    onDragOver={(event) => { event.preventDefault(); if (!disabled) setDragging(true); }}
    onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); if (!disabled && event.dataTransfer.files[0]) onSelect(event.dataTransfer.files[0]); }}>
    <Icon size={21} className={styles.fileIcon} aria-hidden="true" />
    <div className={styles.fileCopy}><span>{title} <small>{required ? "Required" : "Optional"}</small></span><p>{file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB${uploadLabel(upload)}` : hint}</p></div>
    {file && upload?.status === "uploading" && <span className={styles.uploadBar} style={{ transform: `scaleX(${upload.progress})` }} aria-hidden="true" />}
    {file ? <button type="button" className={styles.fileAction} disabled={disabled} aria-label={`Remove ${title}`} onClick={() => onSelect(undefined)}><X size={17} /></button> : <Plus size={19} className={styles.fileAdd} aria-hidden="true" />}
    <input id={`upload-${type}`} name={type} aria-label={title} aria-required={required} aria-invalid={Boolean(error)} aria-describedby={error ? `upload-${type}-error` : undefined} type="file" accept={accept} disabled={disabled} tabIndex={file ? -1 : 0} className={styles.fileInput} onChange={(event) => { const selected = event.target.files?.[0]; if (selected) onSelect(selected); event.target.value = ""; }} />
  </div>{error && <p id={`upload-${type}-error`} className={styles.fieldError}>{error}</p>}</div>;
}

function Field({ name, title, hint, error, children }: { name: string; title: string; hint?: string; error?: string; children: React.ReactNode }) {
  return <div className={styles.fieldLabel}><label htmlFor={`upload-${name}`}>{title}{hint && <span>{hint}</span>}</label>{children}{error && <p id={`upload-${name}-error`} className={styles.fieldError}>{error}</p>}</div>;
}

const FIELD_NAMES: Record<string, string> = { title: "Title", genre: "Genre", mood: "Mood", bpm: "BPM", musicalKey: "Musical key", tags: "Tags", instruments: "Instruments & textures", sampleCount: "Number of sounds", description: "Description", region: "Regional influence", basicPrice: "Basic price in INR", premiumPrice: "Premium price in INR", exclusivePrice: "Exclusive price in INR", aiDisclosure: "AI usage", sampleDisclosure: "Third-party samples", rightsEvidence: "Sources and permissions", rightsWarranty: "Rights declaration", coverArt: "Cover artwork", PREVIEW: "Listening audio", MP3: "MP3 master", PACK: "Sound pack ZIP" };

export default function UploadPage() {
  const router = useRouter();
  const userId = useSession().data?.user.id;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [cover, setCover] = useState<File | null>(null);
  const [files, setFiles] = useState<Partial<Record<AssetType, File>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [fileErrors, setFileErrors] = useState<Record<string, string>>({});
  const [keyboardNavigation, setKeyboardNavigation] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const artworkInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<UploadForm>(DEFAULT_FORM);

  const [uploads, setUploads] = useState<Partial<Record<Slot, UploadState>>>({});
  const [remote, setRemote] = useState<Partial<Record<Slot, RemoteFile>>>({});
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [restored, setRestored] = useState(false);
  const sessionRef = useRef<Promise<string> | null>(null);
  const tasksRef = useRef(new Map<Slot, UploadTask>());

  useEffect(() => {
    const tasks = tasksRef.current;
    return () => { for (const task of tasks.values()) task.controller.abort(); };
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const draft = loadUploadDraft(DEFAULT_FORM, userId);
    if (draft) setForm(draft.form);
    if (!draft?.sessionId) {
      setDraftReady(true);
      return;
    }
    const id = draft.sessionId;
    fetchUploadSession(id).then((session) => {
      if (!active || sessionRef.current) return;
      sessionRef.current = Promise.resolve(id);
      setSessionId(id);
      setRemote(Object.fromEntries(session.files.map((file) => [file.slot, file])));
      if (session.files.length) setRestored(true);
    }).catch(() => undefined).finally(() => { if (active) setDraftReady(true); });
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    if (draftReady && userId) saveUploadDraft({ ownerId: userId, sessionId, form });
  }, [draftReady, userId, sessionId, form]);

  const busy = loading || Object.values(uploads).some((upload) => upload?.status === "uploading");
  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const present = (slot: AssetType) => Boolean(files[slot]) || Boolean(remote[slot]?.completed);
  const shown = (slot: AssetType) => files[slot] ?? (remote[slot]?.completed ? { name: remote[slot]!.fileName, size: remote[slot]!.sizeBytes } : undefined);
  const slotUpload = (slot: AssetType): UploadState | undefined => uploads[slot] ?? (remote[slot]?.completed ? { status: "done", progress: 1 } : undefined);
  const interrupted = (slot: AssetType) => (!files[slot] && remote[slot] && !remote[slot]!.completed ? `Upload of ${remote[slot]!.fileName} was interrupted. Choose the same file again to continue.` : undefined);

  const forgetRemote = (slot?: Slot) => setRemote((current) => {
    if (!slot) return {};
    const next = { ...current };
    delete next[slot];
    return next;
  });

  const resetSession = (expired: Promise<string> | null) => {
    if (sessionRef.current !== expired) return;
    sessionRef.current = null;
    setSessionId(null);
    forgetRemote();
  };

  const setUpload = (slot: Slot, state: UploadState | undefined) => setUploads((current) => {
    const next = { ...current };
    if (state) next[slot] = state;
    else delete next[slot];
    return next;
  });

  const getSession = () => {
    if (!sessionRef.current) {
      const session = createUploadSession().then((result) => {
        if (sessionRef.current === session) setSessionId(result.sessionId);
        return result.sessionId;
      });
      session.catch(() => { if (sessionRef.current === session) sessionRef.current = null; });
      sessionRef.current = session;
    }
    return sessionRef.current;
  };

  const startUpload = (slot: Slot, file: File, resume?: ResumePoint) => {
    tasksRef.current.get(slot)?.controller.abort();
    forgetRemote(slot);
    const controller = new AbortController();
    const session = getSession();
    setUpload(slot, { status: "uploading", progress: 0 });
    const promise = session.then((id) => slot === "COVER"
      ? uploadCover({ sessionId: id, file, signal: controller.signal })
      : uploadAudio({ sessionId: id, slot, file, resume, signal: controller.signal, onProgress: (progress) => { if (tasksRef.current.get(slot) === task) setUpload(slot, { status: "uploading", progress }); } }));
    const task: UploadTask = { file, promise, controller };
    tasksRef.current.set(slot, task);
    promise.then(
      () => { if (tasksRef.current.get(slot) === task) setUpload(slot, { status: "done", progress: 1 }); },
      (err) => {
        if (isUploadCancelled(err) || tasksRef.current.get(slot) !== task) return;
        if (err instanceof UploadRequestError && err.status === 410) {
          resetSession(session);
          startUpload(slot, file);
          return;
        }
        setUpload(slot, { status: "error", progress: 0, error: err instanceof Error ? err.message : "Upload failed" });
      },
    );
  };

  const cancelUpload = (slot: Slot) => {
    tasksRef.current.get(slot)?.controller.abort();
    tasksRef.current.delete(slot);
    setUpload(slot, undefined);
  };

  const waitForUploads = async (slots: Slot[]) => {
    for (;;) {
      const current = slots.map((slot) => tasksRef.current.get(slot));
      const results = await Promise.allSettled(current.map((task) => task?.promise));
      if (slots.some((slot, index) => tasksRef.current.get(slot) !== current[index])) continue;
      const failed = results.find((result): result is PromiseRejectedResult => result.status === "rejected");
      if (failed) throw failed.reason;
      return;
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(allErrors).length) {
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setLoading(true);
    setError("");
    const slots: Slot[] = [...AUDIO_SLOTS.filter(present), "COVER"];
    const fileFor = (slot: Slot) => (slot === "COVER" ? cover : files[slot]);
    try {
      for (const slot of slots) {
        const file = fileFor(slot);
        if (file && (!tasksRef.current.has(slot) || uploads[slot]?.status === "error")) startUpload(slot, file);
      }
      setStatus("uploading");
      await waitForUploads(slots);
      setStatus("Publishing…");
      await publishListing(await getSession(), {
        ...form,
        bpm: form.kind === "BEAT" && form.bpm !== "" ? form.bpm : undefined,
        musicalKey: form.kind === "BEAT" ? form.musicalKey || undefined : undefined,
        premiumPrice: form.kind === "BEAT" && present("WAV") ? form.premiumPrice : undefined,
        exclusivePrice: form.kind === "BEAT" && present("WAV") && present("STEMS") ? form.exclusivePrice : undefined,
        sampleCount: form.kind === "SOUND_PACK" ? form.sampleCount : undefined,
        tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
        slots: slots.filter((slot) => slot !== "COVER"),
      });
      clearUploadDraft();
      router.push(`/dashboard?kind=${form.kind}`);
      router.refresh();
    } catch (err) {
      if (err instanceof UploadRequestError && err.status === 410) {
        resetSession(sessionRef.current);
        for (const slot of slots) {
          const file = fileFor(slot);
          if (file) startUpload(slot, file);
        }
        setError(slots.every(fileFor)
          ? "Your upload session expired, so your files are uploading again. Publish once they finish."
          : "Your upload session expired. Choose the missing files again, then publish.");
      } else {
        setError(err instanceof Error ? err.message : "Upload failed");
      }
      setLoading(false);
      setStatus("");
    }
  };

  const localCoverUrl = useFileUrl(cover);
  const localAudioUrl = useFileUrl(files.PREVIEW);
  const coverUrl = localCoverUrl || remote.COVER?.previewUrl || "";
  const audioUrl = localAudioUrl || remote.PREVIEW?.previewUrl || "";
  const hasArtwork = Boolean(cover) || Boolean(remote.COVER?.completed);
  const isPack = form.kind === "SOUND_PACK";
  const label = isPack ? "sound pack" : "beat";
  const assetTypes = AUDIO_SLOTS.filter(present);
  const uploadBytes = AUDIO_SLOTS.reduce((total, slot) => total + (files[slot]?.size ?? 0), 0);
  const uploadedBytes = AUDIO_SLOTS.reduce((total, slot) => total + (files[slot]?.size ?? 0) * (uploads[slot]?.progress ?? 0), 0);
  const uploadPercent = uploadBytes ? Math.floor(uploadedBytes / uploadBytes * 100) : 100;
  const allErrors = getUploadErrors(form, assetTypes, hasArtwork);
  const errors = { ...Object.fromEntries(Object.entries(allErrors).filter(([name]) => submitted || touched[name])), ...fileErrors };
  const checks = [
    { title: "Audio files", complete: !allErrors.PREVIEW && !allErrors[isPack ? "PACK" : "MP3"], href: "#audio" },
    { title: "Release details", complete: !["title", "genre", "mood", "bpm", "musicalKey", "tags", "instruments", "sampleCount", "description", "region"].some((name) => allErrors[name]), href: "#details" },
    { title: "Cover artwork", complete: hasArtwork, href: "#artwork" },
    { title: "Pricing", complete: !["basicPrice", "premiumPrice", "exclusivePrice"].some((name) => allErrors[name]), href: "#pricing" },
    { title: "Rights declaration", complete: !["rightsWarranty", "rightsEvidence", "sampleDisclosure", "aiDisclosure"].some((name) => allErrors[name]), href: "#rights" },
  ];
  const completeCount = checks.filter((check) => check.complete).length;
  const inputClass = "soundfuel-input";
  const field = (name: string) => ({ id: `upload-${name}`, name, "aria-label": FIELD_NAMES[name], "aria-invalid": Boolean(errors[name]), "aria-describedby": errors[name] ? `upload-${name}-error` : undefined });
  const clearFileError = (name: string) => setFileErrors((current) => { const next = { ...current }; delete next[name]; return next; });
  const selectFile = (type: AssetType, file: File | undefined) => {
    if (file) {
      const extension = type === "PACK" || type === "STEMS" ? ".zip" : type === "WAV" ? ".wav" : ".mp3";
      const max = type === "PREVIEW" ? MAX_PREVIEW_BYTES : MAX_ASSET_BYTES;
      if (!file.name.toLowerCase().endsWith(extension) || file.size === 0 || file.size > max) {
        setFileErrors((current) => ({ ...current, [type]: `Choose a non-empty ${extension.toUpperCase()} file up to ${max / 1024 / 1024} MB.` }));
        return;
      }
    }
    clearFileError(type);
    setFiles((current) => ({ ...current, [type]: file }));
    if (file) startUpload(type, file, resumePoint(remote[type], file));
    else {
      cancelUpload(type);
      forgetRemote(type);
    }
  };
  const selectArtwork = (file: File | undefined) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) {
      setFileErrors((current) => ({ ...current, coverArt: "Choose a JPG, PNG or WebP image up to 5 MB." }));
      return;
    }
    clearFileError("coverArt");
    setCover(file);
    startUpload("COVER", file);
  };
  const focusField = (name: string) => {
    const element = document.getElementById(`upload-${name}`);
    element?.closest("details")?.setAttribute("open", "");
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: "center", behavior: "auto" });
  };

  return <div className={styles.workspace} data-keyboard={keyboardNavigation}
    onPointerDownCapture={() => setKeyboardNavigation(false)}
    onKeyDownCapture={(event) => { if (event.key === "Tab" || event.key.startsWith("Arrow")) setKeyboardNavigation(true); }}>
    <Link href="/dashboard" className={styles.backLink}><ArrowLeft size={16} /> Creator studio</Link>
    <header className={styles.header}><p className={styles.eyebrow}>YOUR NEXT RELEASE</p><h1>Share your sound.</h1><p className={styles.intro}>Made by you. Ready to be heard.</p></header>
    <form noValidate onSubmit={handleSubmit} className={styles.layout}
      onBlurCapture={(event) => { const target = event.target; if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) { const name = target.name; if (name) setTouched((current) => ({ ...current, [name]: true })); } }}>
      <div className={styles.editor}>
        {restored && <p role="status" className={styles.privateNote}><Info size={15} /> We restored your draft. Files that finished uploading are kept; choose any interrupted file again to continue.</p>}
        {submitted && Object.keys(allErrors).length > 0 && <div ref={summaryRef} tabIndex={-1} role="alert" className={styles.validationSummary}>
          <Info size={20} /><div><h2>A few things to finish</h2><p>Check the {Object.keys(allErrors).length} highlighted {Object.keys(allErrors).length === 1 ? "field" : "fields"} before publishing.</p><button type="button" onClick={() => focusField(Object.keys(allErrors)[0])}>Go to the first field <ChevronRight size={15} /></button></div>
        </div>}
        <fieldset className={styles.typePicker} disabled={loading}><legend className="sr-only">Listing type</legend>
          {[{ value: "BEAT", title: "Beat", subtitle: "A track for the next great song", icon: Disc3 }, { value: "SOUND_PACK", title: "Sound pack", subtitle: "Original sounds to create with", icon: FileArchive }].map(({ value, title, subtitle, icon: Icon }) => <label key={value} className={`${styles.typeOption} ${form.kind === value ? styles.typeActive : ""}`}>
            <input type="radio" name="kind" value={value} checked={form.kind === value} onChange={() => { AUDIO_SLOTS.forEach((slot) => { cancelUpload(slot); forgetRemote(slot); }); setFiles({}); setFileErrors({}); setError(""); setForm({ ...form, kind: value, sampleDisclosure: "NO_SAMPLES" }); }} />
            <Icon size={24} aria-hidden="true" /><span><strong>{title}</strong><small>{subtitle}</small></span><span className={styles.radioMark}>{form.kind === value && <Check size={12} />}</span>
          </label>)}
        </fieldset>
        <nav className={styles.sectionNav} aria-label="Upload sections"><a href="#audio">Audio</a><ChevronRight size={12} /><a href="#details">Details</a><ChevronRight size={12} /><a href="#pricing">Pricing</a><ChevronRight size={12} /><a href="#rights">Rights</a></nav>
        <fieldset className={styles.fields} disabled={loading}>
          <section id="audio" className={styles.section} aria-labelledby="audio-title">
            <div className={styles.sectionHeading}><span className={styles.sectionNumber}>01</span><div><h2 id="audio-title">Start with the sound</h2><p>Drop a file onto a row, or click to browse.</p></div><Upload size={20} className={styles.headingIcon} /></div>
            <div className={styles.fileList}>
              <FileSlot key={`${form.kind}-preview`} type="PREVIEW" title={isPack ? "Pack demo" : "Tagged preview"} hint="MP3 · up to 20 MB · public listening audio" file={shown("PREVIEW")} upload={slotUpload("PREVIEW")} required disabled={loading} error={errors.PREVIEW ?? interrupted("PREVIEW")} onSelect={(file) => selectFile("PREVIEW", file)} />
              {isPack ? <FileSlot type="PACK" title="Sound pack" hint="ZIP · up to 500 MB · original recordings" file={shown("PACK")} upload={slotUpload("PACK")} required disabled={loading} error={errors.PACK ?? interrupted("PACK")} onSelect={(file) => selectFile("PACK", file)} /> : <>
                <FileSlot type="MP3" title="MP3 master" hint="MP3 · up to 500 MB · untagged audio" file={shown("MP3")} upload={slotUpload("MP3")} required disabled={loading} error={errors.MP3 ?? interrupted("MP3")} onSelect={(file) => selectFile("MP3", file)} />
                <details className={styles.optionalDetails}><summary>Add WAV or stems <span>Optional · unlock additional licence tiers</span></summary><div className={styles.fileList}>
                  <FileSlot type="WAV" title="WAV master" hint="WAV · up to 500 MB · full-quality audio" file={shown("WAV")} upload={slotUpload("WAV")} required={false} disabled={loading} error={errors.WAV ?? interrupted("WAV")} onSelect={(file) => selectFile("WAV", file)} />
                  <FileSlot type="STEMS" title="Track stems" hint="ZIP · up to 500 MB · individual tracks" file={shown("STEMS")} upload={slotUpload("STEMS")} required={false} disabled={loading} error={errors.STEMS ?? interrupted("STEMS")} onSelect={(file) => selectFile("STEMS", file)} />
                </div></details>
              </>}
            </div>
            <p className={styles.privateNote}><LockKeyhole size={15} /> Only your listening audio is public. Production files stay private.</p>
          </section>
          <section id="details" className={styles.section} aria-labelledby="details-title">
            <div className={styles.sectionHeading}><span className={styles.sectionNumber}>02</span><div><h2 id="details-title">Give it an identity</h2><p>Help artists find the sound they have in mind.</p></div></div>
            <div className={styles.formStack}>
              <Field name="title" title="Title" hint="Required" error={errors.title}><input {...field("title")} required minLength={2} maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} placeholder={isPack ? "Name your sound pack" : "Name your beat"} /></Field>
              <div className={isPack ? styles.twoColumns : undefined}>
                <Field name="genre" title="Genre" hint="Required" error={errors.genre}><select {...field("genre")} required value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })} className={inputClass}><option value="" disabled>Select a genre</option>{GENRES.map((value) => <option key={value}>{value}</option>)}</select></Field>
                {isPack && <Field name="sampleCount" title="Number of sounds" hint="Required" error={errors.sampleCount}><input {...field("sampleCount")} required type="number" min={1} max={100000} value={form.sampleCount} onChange={(e) => setForm({ ...form, sampleCount: e.target.value === "" ? "" : Number(e.target.value) })} placeholder="e.g. 50" className={inputClass} /></Field>}
              </div>
              <div className={isPack ? undefined : styles.threeColumns}>
                <Field name="mood" title="Mood" hint="Required" error={errors.mood}><select {...field("mood")} required value={form.mood} onChange={(e) => setForm({ ...form, mood: e.target.value })} className={inputClass}><option value="" disabled>Select a mood</option>{MOODS.map((value) => <option key={value}>{value}</option>)}</select></Field>
                {!isPack && <>
                  <Field name="musicalKey" title="Musical key" hint="Required" error={errors.musicalKey}><select {...field("musicalKey")} required value={form.musicalKey} onChange={(e) => setForm({ ...form, musicalKey: e.target.value })} className={inputClass}><option value="" disabled>Select a key</option>{KEYS.map((value) => <option key={value}>{value}</option>)}</select></Field>
                  <Field name="bpm" title="BPM" hint="Required" error={errors.bpm}><input {...field("bpm")} required type="number" min={40} max={300} value={form.bpm} onChange={(e) => setForm({ ...form, bpm: e.target.value === "" ? "" : Number(e.target.value) })} placeholder="e.g. 140" className={inputClass} /></Field>
                </>}
              </div>
              <Field name="tags" title="Tags" hint="Required · 1–12, separated by commas" error={errors.tags}><input {...field("tags")} required value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} className={inputClass} maxLength={500} placeholder="dark, melodic, 808" /></Field>
              <Field name="instruments" title="Instruments & textures" hint="Required" error={errors.instruments}><input {...field("instruments")} required maxLength={160} value={form.instruments} onChange={(e) => setForm({ ...form, instruments: e.target.value })} placeholder="Dhol, bansuri, analog synth…" className={inputClass} /></Field>
              <details className={styles.optionalDetails}><summary>More details <span>Optional · description and regional influence</span></summary><div className={styles.formStack}>
                <Field name="description" title="Description" hint="Up to 2,000 characters" error={errors.description}><textarea {...field("description")} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} maxLength={2000} placeholder="Describe the sound, musicians and what makes it yours." rows={4} /></Field>
                <Field name="region" title="Regional influence" error={errors.region}><input {...field("region")} maxLength={80} value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} placeholder="Punjab, contemporary fusion…" className={inputClass} /></Field>
              </div></details>
            </div>
          </section>
          <section id="pricing" className={styles.section} aria-labelledby="pricing-title">
            <div className={styles.sectionHeading}><span className={styles.sectionNumber}>03</span><div><h2 id="pricing-title">Set your pricing</h2><p>Your prices in Indian rupees.</p></div><span className={styles.quietBadge}>INR ₹</span></div>
            <div className={isPack || !present("WAV") ? styles.packPrice : styles.threeColumns}>
              {(isPack ? [["basicPrice", "Sound pack", "Complete collection"]] as const : [["basicPrice", "Basic", "MP3"], ...(present("WAV") ? [["premiumPrice", "Premium", "WAV"]] as const : []), ...(present("WAV") && present("STEMS") ? [["exclusivePrice", "Exclusive", "WAV + stems"]] as const : [])] as const).map(([name, title, subtitle]) => <div key={name}><label className={styles.priceField} htmlFor={`upload-${name}`}><strong>{title}</strong><small>{subtitle}</small><span><span aria-hidden="true">₹</span><input {...field(name)} type="number" min={name === "basicPrice" ? 499 : name === "premiumPrice" ? form.basicPrice : form.premiumPrice} max={name === "exclusivePrice" ? 10000000 : 1000000} required value={form[name]} onChange={(e) => setForm({ ...form, [name]: Number(e.target.value) })} /></span></label>{errors[name] && <p id={`upload-${name}-error`} className={styles.fieldError}>{errors[name]}</p>}</div>)}
            </div>
            {!isPack && <p className={styles.helper}>Add a WAV master for Premium pricing. Add WAV and stems for Exclusive pricing.</p>}
            <p className={styles.helper}>Buyers pay the price you set. Soundfuel keeps a 15% commission on each sale, with no cap, and your share is paid out through Cashfree. See <Link href="/pricing" className="underline underline-offset-4">Pricing</Link>.</p>
          </section>
          <section id="rights" className={styles.section} aria-labelledby="rights-title">
            <div className={styles.sectionHeading}><span className={styles.sectionNumber}>04</span><div><h2 id="rights-title">Keep it original</h2><p>A few details about the work behind your sound.</p></div><ShieldCheck size={21} className={styles.headingIcon} /></div>
            <div className={styles.formStack}>
              {!isPack && <Field name="sampleDisclosure" title="Third-party samples" error={errors.sampleDisclosure}><select {...field("sampleDisclosure")} value={form.sampleDisclosure} onChange={(e) => setForm({ ...form, sampleDisclosure: e.target.value })} className={inputClass}><option value="NO_SAMPLES">No third-party samples</option><option value="ROYALTY_FREE_OR_LICENSED">Royalty-free or licensed samples</option><option value="INDIVIDUALLY_CLEARED">Individually cleared samples</option></select></Field>}
              <Field name="aiDisclosure" title="AI usage" error={errors.aiDisclosure}><select {...field("aiDisclosure")} value={form.aiDisclosure} onChange={(e) => setForm({ ...form, aiDisclosure: e.target.value })} className={inputClass}><option value="NONE">No generative AI</option><option value="ASSISTED">AI-assisted tools (mixing, cleanup or sound design)</option></select></Field>
              <details className={styles.optionalDetails} open={form.sampleDisclosure !== "NO_SAMPLES" ? true : undefined}><summary>Sources & permissions <span>{form.sampleDisclosure === "NO_SAMPLES" ? "Optional" : "Required for third-party samples"}</span></summary><Field name="rightsEvidence" title="Sources, collaborators and permissions" error={errors.rightsEvidence}><textarea {...field("rightsEvidence")} value={form.rightsEvidence} onChange={(e) => setForm({ ...form, rightsEvidence: e.target.value })} required={form.sampleDisclosure !== "NO_SAMPLES"} minLength={form.sampleDisclosure !== "NO_SAMPLES" ? 20 : undefined} maxLength={3000} placeholder="Name sample sources, collaborators and licence permissions. Private to the Soundfuel team. Never include passwords or payment details." className={inputClass} rows={4} /></Field></details>
              <p className={styles.helper}>Substantially AI-generated audio is not accepted. Sound packs must contain original recordings you may redistribute. Keep evidence for third-party samples; listings may be removed if a rights concern is reported.</p>
              <div><label className={styles.declaration}><input {...field("rightsWarranty")} type="checkbox" checked={form.rightsWarranty} onChange={(e) => setForm({ ...form, rightsWarranty: e.target.checked })} required /><span>I control the composition, master, performance, sample and artwork rights needed for this listing. My declarations and collaborator permissions are accurate.</span></label>{errors.rightsWarranty && <p id="upload-rightsWarranty-error" className={styles.fieldError}>{errors.rightsWarranty}</p>}</div>
              <p className={styles.privateNote}><ShieldCheck size={15} /> Your declaration is stored with this listing version.</p>
            </div>
          </section>
        </fieldset>
      </div>
      <aside className={styles.sidebar} aria-label="Release artwork and checklist"><div className={styles.stickyPane}>
        <div className={styles.releaseCard}>
          <div className={styles.artworkHeading}><h2>Cover artwork</h2><span>Required</span></div>
          <label id="artwork" className={styles.cover} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!loading) selectArtwork(e.dataTransfer.files[0]); }}>
            {coverUrl ? <Image src={coverUrl} alt="Your release artwork" fill unoptimized sizes="(min-width: 1100px) 320px, 280px" /> : <span className={styles.emptyCover}><ImagePlus size={38} strokeWidth={1.3} /><strong>Add your artwork</strong><span>Drop an image here<br />or click to choose</span></span>}
            {hasArtwork && <span className={styles.coverAction}><ImagePlus size={16} /> Change artwork</span>}
            <input {...field("coverArt")} ref={artworkInputRef} type="file" required={!hasArtwork} disabled={loading} accept="image/jpeg,image/png,image/webp" className={styles.fileInput} onChange={(e) => { selectArtwork(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {errors.coverArt && <p id="upload-coverArt-error" className={styles.fieldError}>{errors.coverArt}</p>}
          <p className={styles.artworkHelp}>{uploads.COVER?.status === "uploading" ? "Uploading artwork…" : uploads.COVER?.status === "error" ? `Artwork upload failed: ${uploads.COVER.error}. It retries when you publish.` : <>Square artwork works best.<br />JPG, PNG or WebP · up to 5 MB</>}</p>
          {hasArtwork && <button type="button" disabled={loading} className={styles.textButton} onClick={() => { setCover(null); cancelUpload("COVER"); forgetRemote("COVER"); clearFileError("coverArt"); }}>Remove artwork</button>}
          <div className={styles.releaseInfo}><span className={styles.releaseKind}>{isPack ? "SOUND PACK" : "BEAT"}</span><h3>{form.title.trim() || (isPack ? "Untitled sound pack" : "Untitled beat")}</h3><p>{[form.genre, form.mood].filter(Boolean).join(" · ") || "Your next release"}</p><div className={styles.releaseMeta}>{isPack ? <span>{form.sampleCount || "—"} sounds</span> : <>{form.bpm !== "" && <span>{form.bpm} BPM</span>}{form.musicalKey && <span>{form.musicalKey}</span>}</>}<strong>₹{form.basicPrice.toLocaleString("en-IN")}</strong></div></div>
          {audioUrl && <div className={styles.audioPlayer}><audio key={audioUrl} controls preload="metadata" src={audioUrl} aria-label="Listen to your selected audio" /></div>}
        </div>
        <div className={styles.checklist}><div className={styles.checklistHeading}><h3>Before you publish</h3><span>{completeCount}/{checks.length}</span></div><div className={styles.progressTrack}><span style={{ width: `${completeCount / checks.length * 100}%` }} /></div><ul>{checks.map((check) => <li key={check.title}><a href={check.href}>{check.complete ? <CheckCircle2 size={17} className={styles.checkComplete} /> : <span className={styles.checkEmpty} />}<span>{check.title}</span><ChevronRight size={14} /></a></li>)}</ul></div>
      </div></aside>
      {/* After the sidebar in the DOM so phones show artwork and checklist before Publish; desktop places it under the editor. */}
      <div className={styles.publishArea}>
        <div className={styles.publishBar}><div><strong>Ready for its first listen?</strong><p>Your listing goes live after file validation.</p></div><button type="submit" disabled={loading} aria-busy={loading} className="soundfuel-button">{loading ? <Loader2 size={17} className="animate-spin" /> : <ArrowUpRight size={18} />}{loading ? "Publishing…" : `Publish ${label}`}</button></div>
        <div aria-live="polite" aria-atomic="true">{loading && <p className={styles.status}><Loader2 size={17} className="animate-spin" />{status === "uploading" ? `Finishing your uploads… ${uploadPercent}%` : status}</p>}{error && <p role="alert" className={styles.serverError}><Info size={18} /><span>{error}</span></p>}</div>
      </div>
    </form>
  </div>;
}
