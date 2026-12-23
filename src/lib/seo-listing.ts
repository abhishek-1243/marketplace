import { buildDescription, formatInr, SITE_NAME, TITLE_MAX } from "./seo";

// Titles and descriptions for generated pages (SEO plan, section 4.3), built only from facts on the listing.

export type ListingSeoInput = {
  kind: "BEAT" | "SOUND_PACK";
  title: string;
  genre: string;
  mood?: string | null;
  producer: string;
  description?: string | null;
  instruments?: string | null;
  bpm?: number | null;
  musicalKey?: string | null;
  sampleCount?: number | null;
  lowestPrice?: number | null;
  purchasable: boolean;
};

const firstSentence = (text?: string | null) => {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return null;
  const match = clean.match(/^(.{20,}?[.!?])(\s|$)/);
  return (match ? match[1] : clean).slice(0, 140);
};

/** "Monsoon Drill - Beat by Rhea Beats", like Apple Music's "Ö.2 - Album by Fcukers". */
export function listingTitle(input: Pick<ListingSeoInput, "kind" | "title" | "producer">) {
  const noun = input.kind === "SOUND_PACK" ? "Sound Pack" : "Beat";
  const candidates = [
    `${input.title} - ${noun} by ${input.producer}`,
    `${input.title} - ${noun}`,
    input.title,
  ];
  // The first candidate that fits; composeTitle() later adds "| Soundfuel" only if it still fits within 60.
  return candidates.find((candidate) => candidate.length <= TITLE_MAX) ?? input.title;
}

export function listingDescription(input: ListingSeoInput) {
  const pack = input.kind === "SOUND_PACK";
  const facts = pack
    ? [input.sampleCount ? `${input.sampleCount} sounds` : null, input.instruments].filter(Boolean).join(", ")
    : [input.bpm ? `${input.bpm} BPM` : null, input.musicalKey, input.mood].filter(Boolean).join(", ");
  const lead = `${input.genre} ${pack ? "sample pack" : "beat"} by ${input.producer}${facts ? `: ${facts}` : ""}`;
  const action = input.purchasable && input.lowestPrice
    ? `Licences from ${formatInr(input.lowestPrice)} on ${SITE_NAME}`
    : `Listen and compare licence options on ${SITE_NAME}`;
  return buildDescription([lead, action], [
    firstSentence(input.description),
    !pack && input.instruments ? `Features ${input.instruments}` : null,
    `Original ${input.genre.toLowerCase()} ${pack ? "sounds" : "music"} from an approved independent producer`,
    "Indian marketplace for original beats and sample packs with clear licence terms",
    "Made by an approved independent producer",
    "Clear licence terms",
  ]);
}

export function producerDescription(input: { name: string; bio?: string | null; beats: number; packs: number }) {
  const counts = [input.beats ? `${input.beats} beat${input.beats === 1 ? "" : "s"}` : null, input.packs ? `${input.packs} sample pack${input.packs === 1 ? "" : "s"}` : null].filter(Boolean).join(" and ");
  return buildDescription([firstSentence(input.bio) ?? `${input.name} is an independent producer on ${SITE_NAME}`], [
    counts ? `${counts} from ${input.name}, with clear licence terms` : null,
    `Listen to original beats and sounds by ${input.name} on ${SITE_NAME}`,
    "An Indian marketplace for original beats and sample packs",
    `Listen on ${SITE_NAME}`,
    "Approved independent producer",
  ]);
}
