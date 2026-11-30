"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Check, CheckCircle2, ChevronRight, Disc3, FileArchive, Headphones, ImagePlus, Info, Loader2, LockKeyhole, Music2, Plus, ShieldCheck, Upload, X } from "lucide-react";
import { GENRES, MAX_ASSET_BYTES, MAX_PREVIEW_BYTES } from "@/lib/catalog-policy";
import styles from "./upload.module.css";

const MOODS = ["Dark", "Chill", "Energetic", "Smooth", "Aggressive", "Upbeat", "Emotional", "Groovy", "Relaxed"];
const KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B", "Cm", "C#m", "Dm", "D#m", "Em", "Fm", "F#m", "Gm", "G#m", "Am", "A#m", "Bm"];

type AssetType = "PREVIEW" | "MP3" | "WAV" | "STEMS" | "PACK";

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

function FileSlot({ type, title, hint, file, required, disabled, onSelect }: {
  type: AssetType; title: string; hint: string; file?: File; required: boolean; disabled: boolean;
  onSelect: (file: File | undefined) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const accept = type === "PACK" || type === "STEMS" ? ".zip,application/zip" : type === "WAV" ? ".wav,audio/wav,audio/x-wav" : ".mp3,audio/mpeg";
  const Icon = type === "PACK" || type === "STEMS" ? FileArchive : type === "PREVIEW" ? Headphones : Music2;
  return <div className={`${styles.fileSlot} ${file ? styles.fileSelected : ""} ${dragging ? styles.fileDragging : ""}`}
    onDragOver={(event) => { event.preventDefault(); if (!disabled) setDragging(true); }}
    onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); if (!disabled && event.dataTransfer.files[0]) onSelect(event.dataTransfer.files[0]); }}>
    <Icon size={21} className={styles.fileIcon} aria-hidden="true" />
    <div className={styles.fileCopy}><span>{title} <small>{required ? "Required" : "Optional"}</small></span><p>{file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : hint}</p></div>
    {file ? <button type="button" className={styles.fileAction} disabled={disabled} aria-label={`Remove ${title}`} onClick={() => onSelect(undefined)}><X size={17} /></button> : <Plus size={19} className={styles.fileAdd} aria-hidden="true" />}
    <input aria-label={title} type="file" accept={accept} disabled={disabled} tabIndex={file ? -1 : 0} className={styles.fileInput} onChange={(event) => { const selected = event.target.files?.[0]; if (selected) onSelect(selected); event.target.value = ""; }} />
  </div>;
}

export default function UploadPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [cover, setCover] = useState<File | null>(null);
  const [files, setFiles] = useState<Partial<Record<AssetType, File>>>({});
  const [form, setForm] = useState({
    kind: "BEAT",
    title: "",
    genre: "",
    mood: "",
    bpm: "" as number | "",
    musicalKey: "",
    tags: "",
    description: "",
    region: "",
    instruments: "",
    sampleCount: "" as number | "",
    aiDisclosure: "NONE",
    rightsEvidence: "",
    sampleDisclosure: "NO_SAMPLES",
    rightsWarranty: false,
    basicPrice: 999,
    premiumPrice: 2999,
    exclusivePrice: 25000,
  });

  const uploadAsset = async (type: AssetType, file: File) => {
    if (file.size > (type === "PREVIEW" ? MAX_PREVIEW_BYTES : MAX_ASSET_BYTES)) throw new Error(`${type} exceeds the upload size limit`);
    const contentType = type === "PACK" || type === "STEMS" ? "application/zip" : type === "WAV" ? "audio/wav" : "audio/mpeg";
    const response = await fetch("/api/assets/upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assetType: type, fileName: file.name, contentType, sizeBytes: file.size }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Could not upload ${type}`);
    const upload = await fetch(data.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": contentType, "x-amz-server-side-encryption": "AES256", "if-none-match": "*" },
      body: file,
    });
    if (!upload.ok) throw new Error(`${type} upload failed`);
    return { type, objectKey: data.objectKey };
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!cover) { setError("Add cover artwork before publishing."); return; }
    const tags = form.tags.split(",").map((tag) => tag.trim()).filter(Boolean);
    if (!tags.length || tags.length > 12 || tags.some((tag) => tag.length > 30)) { setError("Add 1–12 tags, with up to 30 characters per tag."); return; }
    if (!files.PREVIEW || (form.kind === "SOUND_PACK" ? !files.PACK : !files.MP3)) {
      setError(form.kind === "SOUND_PACK" ? "An MP3 demo and a complete sound-pack ZIP are required." : "A tagged preview MP3 and untagged MP3 master are required.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      setStatus("Uploading private audio…");
      const assets = await Promise.all(
        (Object.entries(files) as [AssetType, File][]).filter(([, file]) => Boolean(file)).map(([type, file]) => uploadAsset(type, file)),
      );
      let coverArt: string | undefined;
      if (cover) {
        setStatus("Uploading artwork…");
        const data = new FormData();
        data.append("file", cover);
        const result = await fetch("/api/upload", { method: "POST", body: data });
        const uploaded = await result.json();
        if (!result.ok) throw new Error(uploaded.error || "Artwork upload failed");
        coverArt = uploaded.url;
      }
      setStatus("Saving your listing…");
      const response = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          bpm: form.kind === "BEAT" && form.bpm !== "" ? form.bpm : undefined,
          musicalKey: form.kind === "BEAT" ? form.musicalKey || undefined : undefined,
          premiumPrice: form.kind === "BEAT" && files.WAV ? form.premiumPrice : undefined,
          exclusivePrice: form.kind === "BEAT" && files.WAV && files.STEMS ? form.exclusivePrice : undefined,
          sampleCount: form.kind === "SOUND_PACK" ? form.sampleCount : undefined,
          tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
          coverArt,
          assets,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not publish listing");
      router.push(`/dashboard?kind=${form.kind}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setLoading(false);
      setStatus("");
    }
  };

  const coverUrl = useFileUrl(cover);
  const audioUrl = useFileUrl(files.PREVIEW);
  const isPack = form.kind === "SOUND_PACK";
  const label = isPack ? "sound pack" : "beat";
  const requiredAudio = Boolean(files.PREVIEW && (isPack ? files.PACK : files.MP3));
  const tags = form.tags.split(",").map((tag) => tag.trim()).filter(Boolean);
  const detailsComplete = form.title.trim().length >= 2 && Boolean(form.genre && form.mood && form.instruments.trim()) && tags.length >= 1 && tags.length <= 12 && tags.every((tag) => tag.length <= 30) && (isPack ? form.sampleCount !== "" && form.sampleCount >= 1 && form.sampleCount <= 100000 : form.bpm !== "" && form.bpm >= 40 && form.bpm <= 300 && Boolean(form.musicalKey));
  const checks = [
    { title: "Required audio files", complete: requiredAudio, href: "#audio" },
    { title: "Listing details", complete: detailsComplete, href: "#details" },
    { title: "Cover artwork", complete: Boolean(cover), href: "#artwork" },
    { title: "Pricing", complete: form.basicPrice >= 499 && form.basicPrice <= 1000000 && (!files.WAV || (form.premiumPrice >= form.basicPrice && form.premiumPrice <= 1000000)) && (!(files.WAV && files.STEMS) || (form.exclusivePrice >= form.premiumPrice && form.exclusivePrice <= 10000000)), href: "#pricing" },
    { title: "Rights declaration", complete: form.rightsWarranty && (form.sampleDisclosure === "NO_SAMPLES" || form.rightsEvidence.trim().length >= 20), href: "#rights" },
  ];
  const completeCount = checks.filter((check) => check.complete).length;
  const inputClass = "soundfuel-input";
  const selectFile = (type: AssetType, file: File | undefined) => {
    if (file) {
      const extension = type === "PACK" || type === "STEMS" ? ".zip" : type === "WAV" ? ".wav" : ".mp3";
      const max = type === "PREVIEW" ? MAX_PREVIEW_BYTES : MAX_ASSET_BYTES;
      if (!file.name.toLowerCase().endsWith(extension)) { setError(`Choose a ${extension.toUpperCase()} file for ${type.toLowerCase()}.`); return; }
      if (file.size > max || file.size === 0) { setError(`Choose a non-empty file under ${max / 1024 / 1024} MB.`); return; }
    }
    setError("");
    setFiles((current) => ({ ...current, [type]: file }));
  };

  return <div className={styles.workspace}>
    <Link href="/dashboard" className={styles.backLink}><ArrowLeft size={15} /> Creator studio</Link>
    <header className={styles.header}>
      <div><p className={styles.eyebrow}>YOUR NEXT RELEASE</p><h1>Share your sound.</h1><p className={styles.intro}>Made by you. Ready to be heard.</p></div>
      <span className={styles.previewBadge}><span /> Catalog preview</span>
    </header>

    <form onSubmit={handleSubmit} className={styles.layout}>
      <div className={styles.editor}>
        <fieldset className={styles.typePicker} disabled={loading}>
          <legend className="sr-only">Listing type</legend>
          {[{ value: "BEAT", title: "Beat", subtitle: "A track for the next great song", icon: Disc3 }, { value: "SOUND_PACK", title: "Sound pack", subtitle: "Original sounds to create with", icon: FileArchive }].map(({ value, title, subtitle, icon: Icon }) => <label key={value} className={`${styles.typeOption} ${form.kind === value ? styles.typeActive : ""}`}>
            <input type="radio" name="kind" value={value} checked={form.kind === value} onChange={() => { setFiles({}); setError(""); setForm({ ...form, kind: value, sampleDisclosure: "NO_SAMPLES" }); }} />
            <Icon size={24} aria-hidden="true" /><span><strong>{title}</strong><small>{subtitle}</small></span><span className={styles.radioMark}>{form.kind === value && <Check size={12} />}</span>
          </label>)}
        </fieldset>
        <nav className={styles.sectionNav} aria-label="Upload sections"><a href="#audio">Audio</a><ChevronRight size={12} /><a href="#details">Details</a><ChevronRight size={12} /><a href="#pricing">Pricing</a><ChevronRight size={12} /><a href="#rights">Rights</a></nav>

        <fieldset className={styles.fields} disabled={loading}>
          <section id="audio" className={styles.section} aria-labelledby="audio-title">
            <div className={styles.sectionHeading}><span className={styles.sectionNumber}>01</span><div><h2 id="audio-title">Start with the sound</h2><p>Drop a file onto a row, or click to browse.</p></div><Upload size={19} className={styles.headingIcon} /></div>
            <div className={styles.fileList}>
              <FileSlot key={`${form.kind}-preview`} type="PREVIEW" title={isPack ? "Pack demo" : "Tagged preview"} hint="MP3 · up to 20 MB · public listening preview" file={files.PREVIEW} required disabled={loading} onSelect={(file) => selectFile("PREVIEW", file)} />
              {isPack ? <FileSlot type="PACK" title="Sound pack" hint="ZIP · up to 500 MB · original recordings" file={files.PACK} required disabled={loading} onSelect={(file) => selectFile("PACK", file)} /> : <>
                <FileSlot type="MP3" title="MP3 master" hint="MP3 · up to 500 MB · untagged audio" file={files.MP3} required disabled={loading} onSelect={(file) => selectFile("MP3", file)} />
                <details className={styles.optionalDetails}><summary>Add WAV or stems <span>Optional · unlock additional licence tiers</span></summary><div className={styles.fileList}>
                <FileSlot type="WAV" title="WAV master" hint="WAV · up to 500 MB · full-quality audio" file={files.WAV} required={false} disabled={loading} onSelect={(file) => selectFile("WAV", file)} />
                <FileSlot type="STEMS" title="Track stems" hint="ZIP · up to 500 MB · individual tracks" file={files.STEMS} required={false} disabled={loading} onSelect={(file) => selectFile("STEMS", file)} />
                </div></details>
              </>}
            </div>
            <p className={styles.privateNote}><LockKeyhole size={13} /> Only your listening preview is public. Production files stay private.</p>
          </section>

          <section id="details" className={styles.section} aria-labelledby="details-title">
            <div className={styles.sectionHeading}><span className={styles.sectionNumber}>02</span><div><h2 id="details-title">Give it an identity</h2><p>The details that help artists find their next sound.</p></div></div>
            <div className={styles.formStack}>
              <label className={styles.fieldLabel}>Title <span>Required</span><input aria-label="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} required minLength={2} maxLength={120} placeholder={isPack ? "Name your sound pack" : "Name your beat"} /></label>
              <div className={isPack ? styles.twoColumns : undefined}>
                <label className={styles.fieldLabel}>Genre <span>Required</span><select required value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })} className={inputClass}><option value="" disabled>Select a genre</option>{GENRES.map((value) => <option key={value}>{value}</option>)}</select></label>
                {isPack && <label className={styles.fieldLabel}>Number of sounds <span>Required</span><input type="number" min={1} max={100000} required value={form.sampleCount} onChange={(e) => setForm({ ...form, sampleCount: e.target.value === "" ? "" : Number(e.target.value) })} placeholder="e.g. 50" className={inputClass} /></label>}
              </div>
              <div className={isPack ? undefined : styles.threeColumns}>
                <label className={styles.fieldLabel}>Mood <span>Required</span><select required value={form.mood} onChange={(e) => setForm({ ...form, mood: e.target.value })} className={inputClass}><option value="" disabled>Select a mood</option>{MOODS.map((value) => <option key={value}>{value}</option>)}</select></label>
                {!isPack && <><label className={styles.fieldLabel}>Musical key <span>Required</span><select required value={form.musicalKey} onChange={(e) => setForm({ ...form, musicalKey: e.target.value })} className={inputClass}><option value="" disabled>Select a key</option>{KEYS.map((value) => <option key={value}>{value}</option>)}</select></label><label className={styles.fieldLabel}>BPM <span>Required</span><input required type="number" min={40} max={300} value={form.bpm} onChange={(e) => setForm({ ...form, bpm: e.target.value === "" ? "" : Number(e.target.value) })} placeholder="e.g. 140" className={inputClass} /></label></>}
              </div>
                <label className={styles.fieldLabel}>Tags <span>Required · 1–12, separated with commas</span><input required value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} className={inputClass} maxLength={500} placeholder="dark, melodic, 808" /></label>
                <label className={styles.fieldLabel}>Instruments & textures <span>Required</span><input required maxLength={160} value={form.instruments} onChange={(e) => setForm({ ...form, instruments: e.target.value })} placeholder="Dhol, bansuri, analog synth…" className={inputClass} /></label>
              <details className={styles.optionalDetails}><summary>More details <span>Optional · description and regional influence</span></summary><div className={styles.formStack}>
              <label className={styles.fieldLabel}>Description <span>Up to 2,000 characters</span><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} maxLength={2000} placeholder={isPack ? "What’s inside? Describe the recordings, textures and ways to use them." : "Set the scene. Describe the sound, musicians and what makes this beat yours."} rows={4} /></label>
              <div className={styles.twoColumns}>
                <label className={styles.fieldLabel}>Regional influence<input maxLength={80} value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} placeholder="Punjab, contemporary fusion…" className={inputClass} /></label>
              </div>
              </div></details>
              <div id="artwork" className={styles.artworkRow}>
                <label className={styles.artworkPicker}>
                  {coverUrl ? <Image src={coverUrl} alt="Selected cover artwork" fill unoptimized sizes="96px" /> : <ImagePlus size={25} aria-hidden="true" />}
                  <input aria-label="Cover artwork" required={!cover} type="file" accept="image/jpeg,image/png,image/webp" className={styles.fileInput} onChange={(e) => { const file = e.target.files?.[0]; if (!file) return; if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) { setError("Choose a JPG, PNG or WebP image under 5 MB."); e.target.value = ""; return; } setCover(file); setError(""); e.target.value = ""; }} />
                </label>
                <div><h3>Cover artwork <span>Required</span></h3><p>A square image looks best.<br />JPG, PNG or WebP · up to 5 MB</p>{cover && <button type="button" className={styles.textButton} onClick={() => setCover(null)}>Remove artwork</button>}</div>
              </div>
            </div>
          </section>

          <section id="pricing" className={styles.section} aria-labelledby="pricing-title">
            <div className={styles.sectionHeading}><span className={styles.sectionNumber}>03</span><div><h2 id="pricing-title">Set your pricing</h2><p>Indicative prices in Indian rupees.</p></div><span className={styles.quietBadge}>INR ₹</span></div>
            <div className={isPack || !files.WAV ? styles.packPrice : styles.threeColumns}>
              {(isPack ? [["basicPrice", "Sound pack", "Complete collection"]] as const : [["basicPrice", "Basic", "MP3"], ...(files.WAV ? [["premiumPrice", "Premium", "WAV"]] as const : []), ...(files.WAV && files.STEMS ? [["exclusivePrice", "Exclusive", "WAV + stems"]] as const : [])] as const).map(([field, title, subtitle]) => <label key={field} className={styles.priceField}><strong>{title}</strong><small>{subtitle}</small><span><span aria-hidden="true">₹</span><input aria-label={`${title} price in INR`} type="number" min={field === "basicPrice" ? 499 : field === "premiumPrice" ? form.basicPrice : form.premiumPrice} max={field === "exclusivePrice" ? 10000000 : 1000000} required value={form[field]} onChange={(e) => setForm({ ...form, [field]: Number(e.target.value) })} /></span></label>)}
            </div>
            {!isPack && <p className={styles.helper}>Add a WAV master for Premium pricing. Add WAV and stems for Exclusive pricing. Only tiers with their required files are enabled.</p>}
            <p className={styles.helper}>Preview prices only. Purchases and downloads are disabled. Final contracts, commission and taxes will be confirmed before commerce launches.</p>
          </section>

          <section id="rights" className={styles.section} aria-labelledby="rights-title">
            <div className={styles.sectionHeading}><span className={styles.sectionNumber}>04</span><div><h2 id="rights-title">Keep it original</h2><p>A few details about the work behind your sound.</p></div><ShieldCheck size={20} className={styles.headingIcon} /></div>
            <div className={styles.formStack}>
              <label className={styles.fieldLabel}>Third-party samples<select value={form.sampleDisclosure} onChange={(e) => setForm({ ...form, sampleDisclosure: e.target.value })} className={inputClass}><option value="NO_SAMPLES">No third-party samples</option>{!isPack && <><option value="ROYALTY_FREE_OR_LICENSED">Royalty-free or licensed samples</option><option value="INDIVIDUALLY_CLEARED">Individually cleared samples</option></>}</select></label>
              <label className={styles.fieldLabel}>AI usage<select value={form.aiDisclosure} onChange={(e) => setForm({ ...form, aiDisclosure: e.target.value })} className={inputClass}><option value="NONE">No generative AI</option><option value="ASSISTED">AI-assisted tools (mixing, cleanup or sound design)</option></select></label>
              <details className={styles.permissions} open={form.sampleDisclosure !== "NO_SAMPLES" ? true : undefined}><summary>Sources, collaborators & permissions <span>{form.sampleDisclosure === "NO_SAMPLES" ? "Optional" : "Required"}</span></summary><label className={styles.fieldLabel}><span className="sr-only">Sources, collaborators and permissions</span><textarea value={form.rightsEvidence} onChange={(e) => setForm({ ...form, rightsEvidence: e.target.value })} required={form.sampleDisclosure !== "NO_SAMPLES"} minLength={form.sampleDisclosure !== "NO_SAMPLES" ? 20 : undefined} maxLength={3000} placeholder="Name sample sources, collaborators and licence permissions. Private to the Soundfuel team. Never include passwords or payment details." className={inputClass} rows={4} /></label></details>
              <p className={styles.helper}>Substantially AI-generated audio is not accepted. Sound packs must contain original recordings you may redistribute. Keep evidence for third-party samples; listings may be removed if a rights concern is reported.</p>
              <label className={styles.declaration}><input aria-label="Rights declaration" type="checkbox" checked={form.rightsWarranty} onChange={(e) => setForm({ ...form, rightsWarranty: e.target.checked })} required /><span>I control the composition, master, performance, sample and artwork rights needed for this listing. My declarations and collaborator permissions are accurate.</span></label>
              <p className={styles.privateNote}><ShieldCheck size={14} /> Your declaration is stored with this listing version.</p>
            </div>
          </section>
        </fieldset>
        <div className={styles.publishBar}>
          <div><strong>Ready for its first listen?</strong><p>Your listing goes live after file validation.</p></div>
          <button type="submit" disabled={loading} aria-busy={loading} className="soundfuel-button">{loading ? <Loader2 size={16} className="animate-spin" /> : <ArrowUpRight size={17} />}{loading ? "Publishing…" : `Publish ${label}`}</button>
        </div>
      </div>

      <aside className={styles.sidebar} aria-label="Listing preview and checklist">
        <div className={styles.stickyPreview}>
          <div className={styles.previewHeading}><span>YOUR RELEASE</span><span className={styles.quietBadge}>Live preview</span></div>
          <div className={styles.releaseCard}>
            <div className={styles.cover}>
              {coverUrl ? <Image src={coverUrl} alt="Your release cover" fill unoptimized sizes="(min-width: 1100px) 320px, 280px" /> : <div className={styles.emptyCover}><Disc3 size={64} strokeWidth={1} /><span>Your sound. Your artwork.</span><a href="#artwork"><Plus size={14} /> Add a cover</a></div>}
              <span className={styles.coverBadge}>{isPack ? "SOUND PACK" : "BEAT"}</span>
            </div>
            <div className={styles.releaseInfo}><h2>{form.title.trim() || (isPack ? "Untitled sound pack" : "Untitled beat")}</h2><p>{[form.genre, form.mood].filter(Boolean).join(" · ") || "Your release preview"}</p><div className={styles.releaseMeta}>{isPack ? <span>{form.sampleCount || "—"} sounds</span> : <>{form.bpm !== "" && <span>{form.bpm} BPM</span>}{form.musicalKey && <span>{form.musicalKey}</span>}</>}<strong>₹{form.basicPrice.toLocaleString("en-IN")}</strong></div></div>
            {audioUrl && <div className={styles.audioPlayer}><audio key={audioUrl} controls preload="metadata" src={audioUrl} aria-label="Listen to your selected preview" /></div>}
          </div>
          <div className={styles.checklist}><div className={styles.checklistHeading}><h3>Before you publish</h3><span>{completeCount}/{checks.length}</span></div><div className={styles.progressTrack}><span style={{ width: `${completeCount / checks.length * 100}%` }} /></div><ul>{checks.map((check) => <li key={check.title}><a href={check.href}>{check.complete ? <CheckCircle2 size={16} className={styles.checkComplete} /> : <span className={styles.checkEmpty} />}<span>{check.title}</span><ChevronRight size={13} /></a></li>)}</ul></div>
          <div className={styles.catalogNote}><Info size={16} /><p>This is a catalog preview. Purchases and downloads are currently disabled. Marketplace discovery is selected separately.</p></div>
        </div>
      </aside>
      <div className={styles.feedback} aria-live="polite" aria-atomic="true">{loading && <p className={styles.status}><Loader2 size={17} className="animate-spin" />{status}</p>}{error && <p role="alert" className={styles.error}><Info size={18} /><span>{error}</span><button type="button" aria-label="Dismiss error" onClick={() => setError("")}><X size={16} /></button></p>}</div>
    </form>
  </div>;
}
