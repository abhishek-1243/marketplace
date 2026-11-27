"use client";

import BeatCard, { CatalogCardItem } from "@/components/beats/BeatCard";
import { AudioLines } from "lucide-react";

interface HomeBeatProps {
  beats: CatalogCardItem[];
}

export default function HomeBeats({ beats }: HomeBeatProps) {
  if (!beats.length) return <div className="empty-state !min-h-48"><AudioLines className="mb-4 h-8 w-8 text-secondary" aria-hidden="true" /><p className="text-lg font-medium">No sounds yet</p><p className="mt-2 max-w-md text-sm leading-6 text-secondary">New beats and sound packs from approved producers appear here as soon as they are published.</p></div>;
  return (
    <div className="catalog-grid">
      {beats.map((beat) => (
        <BeatCard key={beat.id} beat={beat} />
      ))}
    </div>
  );
}
