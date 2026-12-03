"use client";

import BeatCard, { CatalogCardItem } from "@/components/beats/BeatCard";
import Link from "next/link";
import { AudioLines, Search } from "lucide-react";
import { catalogHref, type ListingKind } from "@/lib/listing-kind";

export default function SearchResults({ beats, kind = "BEAT", filtered = false }: { beats: CatalogCardItem[]; kind?: ListingKind; filtered?: boolean }) {
  const noun = kind === "SOUND_PACK" ? "sound packs" : "beats";
  if (beats.length === 0) {
    return filtered ? (
      <div className="empty-state">
        <Search aria-hidden="true" className="mb-4 h-7 w-7 text-muted" />
        <p className="text-[15px] font-medium text-secondary">No {noun} match these filters</p>
        <p className="text-[13px] text-muted mt-1">Try another search term or genre.</p>
        <Link href={catalogHref(kind)} className="soundfuel-button-secondary mt-5">Clear filters</Link>
      </div>
    ) : (
      <div className="empty-state">
        <AudioLines aria-hidden="true" className="mb-4 h-7 w-7 text-muted" />
        <p className="text-[15px] font-medium text-secondary">No {noun} yet</p>
        <p className="text-[13px] text-muted mt-1 max-w-sm">New {noun} from approved producers appear here as soon as they are published.</p>
        <Link href="/apply" className="landing-text-link mt-4">Are you a producer? Apply to publish</Link>
      </div>
    );
  }

  return (
    <div className="catalog-grid">
      {beats.map((beat) => (
        <BeatCard key={beat.id} beat={beat} queue={beats} />
      ))}
    </div>
  );
}
