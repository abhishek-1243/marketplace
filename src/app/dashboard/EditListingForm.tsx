"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./studio.module.css";

type Listing = { id: string; title: string; description: string | null; region: string | null; instruments: string | null; tags: string[] };
export default function EditListingForm({ item, defaultOpen = false }: { item: Listing; defaultOpen?: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState({ title: item.title, description: item.description || "", region: item.region || "", instruments: item.instruments || "", tags: item.tags.join(", ") });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const titleRef = useRef<HTMLInputElement>(null);
  // Opened from a card's "Edit details": put the cursor in the first field.
  useEffect(() => { if (defaultOpen) titleRef.current?.focus(); }, [defaultOpen]);
  const input = "soundfuel-input mt-2";
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/listings/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save changes");
      setMessage("Saved. Your listing stays live; rights restrictions stay in place."); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save changes"); }
    finally { setBusy(false); }
  }
  return <details className={styles.edit} open={defaultOpen || undefined}><summary className={styles.editSummary}>Edit details</summary><form onSubmit={save} className="mt-4 space-y-3 text-sm text-secondary">
    <p className="text-xs leading-5">Edits keep the listing&apos;s visibility. Contact the team to change audio, rights declarations or pricing.</p>
    <label className="block">Title<input ref={titleRef} required minLength={2} maxLength={120} className={input} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
    <label className="block">Description (optional)<textarea maxLength={2000} className={input} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
    <label className="block">Regional influence (optional)<input maxLength={80} className={input} value={form.region} onChange={(event) => setForm({ ...form, region: event.target.value })} /></label>
    <label className="block">Instruments / textures<input required maxLength={160} className={input} value={form.instruments} onChange={(event) => setForm({ ...form, instruments: event.target.value })} /></label>
    <label className="block">Tags, separated by commas<input required className={input} value={form.tags} onChange={(event) => setForm({ ...form, tags: event.target.value })} /></label>
    <button disabled={busy} aria-busy={busy} className="soundfuel-button-secondary">{busy ? "Saving…" : "Save changes"}</button><p role="status" className="text-xs">{message}</p>
  </form></details>;
}
