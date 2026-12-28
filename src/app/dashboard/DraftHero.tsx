"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { fallbackCover } from "@/lib/cover-art";
import { draftProgress, type DraftProgress } from "@/lib/studio";
import { fetchUploadSession } from "@/lib/upload-client";
import { loadUploadDraft } from "@/lib/upload-draft";
import { DEFAULT_UPLOAD_FORM } from "@/lib/upload-form";
import StudioHero from "./StudioHero";

type Draft = { progress: DraftProgress; art: string };

// An unfinished upload lives in this browser tab (form) and on the server (files). When one exists, finishing it is the
// next step; otherwise the server-chosen card (children) shows.
export default function DraftHero({ children }: { children: React.ReactNode }) {
  const userId = useSession().data?.user.id;
  const [draft, setDraft] = useState<Draft | null | undefined>(undefined);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const saved = loadUploadDraft(DEFAULT_UPLOAD_FORM, userId);
    if (!saved) { setDraft(null); return; }
    const art = fallbackCover(`draft:${saved.sessionId ?? userId}`);
    const show = (slots: string[], cover?: string | null) => {
      if (!active) return;
      const progress = draftProgress(saved.form, slots);
      setDraft(progress.started ? { progress, art: cover || art } : null);
    };
    if (!saved.sessionId) { show([]); return; }
    fetchUploadSession(saved.sessionId)
      .then((session) => show(session.files.filter((file) => file.completed).map((file) => file.slot), session.files.find((file) => file.slot === "COVER" && file.completed)?.previewUrl))
      .catch(() => show([]));
    return () => { active = false; };
  }, [userId]);

  if (draft === undefined) return null;
  if (!draft) return children;
  const { progress, art } = draft;
  return <StudioHero
    art={art}
    title={progress.title ? `Finish “${progress.title}”` : `Finish your ${progress.kind === "SOUND_PACK" ? "sound pack" : "beat"}`}
    text={progress.message}
    steps={progress.steps}
    cta={{ href: "/dashboard/upload", label: "Continue draft" }}
  />;
}
