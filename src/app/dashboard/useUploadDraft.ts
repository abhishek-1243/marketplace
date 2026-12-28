"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { fallbackCover } from "@/lib/cover-art";
import { draftProgress, type DraftProgress } from "@/lib/studio";
import { fetchUploadSession } from "@/lib/upload-client";
import { loadUploadDraft } from "@/lib/upload-draft";
import { DEFAULT_UPLOAD_FORM } from "@/lib/upload-form";

export type UploadDraftSummary = { progress: DraftProgress; art: string; slots: string[] };

/**
 * The unfinished upload in this browser tab: its form lives in sessionStorage, its files in the server upload session.
 * undefined while loading, null when there is nothing worth resuming.
 */
export function useUploadDraft(enabled: boolean) {
  const userId = useSession().data?.user.id;
  const [draft, setDraft] = useState<UploadDraftSummary | null | undefined>(enabled ? undefined : null);

  useEffect(() => {
    if (!enabled || !userId) return;
    let active = true;
    const saved = loadUploadDraft(DEFAULT_UPLOAD_FORM, userId);
    if (!saved) { setDraft(null); return; }
    const show = (slots: string[], cover?: string | null) => {
      if (!active) return;
      const progress = draftProgress(saved.form, slots);
      setDraft(progress.started ? { progress, slots, art: cover || fallbackCover(`draft:${saved.sessionId ?? userId}`) } : null);
    };
    if (!saved.sessionId) { show([]); return; }
    fetchUploadSession(saved.sessionId)
      .then((session) => show(session.files.filter((file) => file.completed).map((file) => file.slot), session.files.find((file) => file.slot === "COVER" && file.completed)?.previewUrl))
      .catch(() => show([]));
    return () => { active = false; };
  }, [enabled, userId]);

  return draft;
}
