"use client";

import { Bookmark } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { currentPath, useSignIn } from "@/store/sign-in";
import { useSavedSounds } from "@/store/saved-sounds";

export default function SaveSoundButton({ listingId, initialSaved = false, compact = false, className = "" }: { listingId: string; initialSaved?: boolean; compact?: boolean; className?: string }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const showSignIn = useSignIn((state) => state.show);
  const state = useSavedSounds();
  const load = state.load;
  const [error, setError] = useState("");
  const errorId = useId();
  const userId = session?.user.id;
  const saved = Boolean(userId && (state.userId === userId && state.loaded ? state.ids[listingId] : initialSaved));
  const busy = state.userId === userId && Boolean(state.busy[listingId]);
  useEffect(() => { if (userId) void load(userId).catch(() => {}); }, [userId, load]);

  return <div className={`save-control ${compact ? "save-control-compact" : ""} ${className}`}>
    <button type="button" aria-label={compact ? `${saved ? "Unsave" : "Save"} sound` : undefined} title={saved ? "Remove from saved sounds" : "Save to your library"} aria-pressed={saved} aria-busy={busy} aria-describedby={error ? errorId : undefined} disabled={busy || status === "loading"} className={compact ? "bookmark-button" : "soundfuel-button-secondary"} onClick={async () => {
      setError("");
      if (!userId) { showSignIn(currentPath()); return; }
      try { await state.toggle(userId, listingId); router.refresh(); }
      catch (err) { setError(err instanceof Error ? err.message : "Could not save sound. Try again."); }
    }}><Bookmark aria-hidden="true" className={`h-4 w-4 ${saved ? "fill-current" : ""}`} />{!compact && (busy ? "Saving…" : saved ? "Saved" : "Save sound")}</button>
    {error && <p id={errorId} role="alert" className="save-error">{error}</p>}
  </div>;
}
