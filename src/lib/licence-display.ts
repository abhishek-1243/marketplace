// How a licence is described to buyers: one wording for the listing, checkout and library. Pure, so it is tested.

export type DisplayPlan = {
  type: string; price: number; includesMp3?: boolean; includesWav?: boolean; includesStems?: boolean;
  termMonths?: number | null; territory?: string | null; masterRecordingLimit?: number | string | null;
  streamingLimit?: number | null; videoLimit?: number | null; youtubeMonetization?: boolean; contentIdAllowed?: boolean;
  livePerformance?: boolean; producerPublishingPct?: number | null; isExclusive?: boolean;
};

const NAMES: Record<string, string> = { BASIC: "Basic", PREMIUM: "Premium", EXCLUSIVE: "Exclusive", SOUND_PACK: "Sound pack" };
const count = (value: number) => value.toLocaleString("en-IN");
const plural = (value: number, one: string, many = `${one}s`) => `${count(value)} ${value === 1 ? one : many}`;

/** "Premium licence", "Sound pack licence". */
export const licenceName = (type: string) => `${NAMES[type] ?? type.charAt(0) + type.slice(1).toLowerCase()} licence`;
export const licenceShortName = (type: string) => NAMES[type] ?? type.charAt(0) + type.slice(1).toLowerCase();

export function licenceFiles(plan: DisplayPlan) {
  if (plan.type === "SOUND_PACK") return ["Pack ZIP"];
  return [plan.includesMp3 && "MP3", plan.includesWav && "WAV", plan.includesStems && "Stems"].filter(Boolean) as string[];
}

export function termLabel(termMonths?: number | null) {
  if (!termMonths) return "Perpetual";
  return termMonths % 12 === 0 ? plural(termMonths / 12, "year") : plural(termMonths, "month");
}

export function territoryLabel(territory?: string | null) {
  if (!territory) return "Worldwide";
  return territory.toLowerCase().replace(/(^|[\s_-])(\w)/g, (_, gap: string, letter: string) => `${gap === "_" ? " " : gap}${letter.toUpperCase()}`);
}

/** Three or four plain-language lines: what the buyer can do with this licence. */
export function licenceHighlights(plan: DisplayPlan): string[] {
  if (plan.type === "SOUND_PACK") return ["Royalty-free in your own productions", "Unlimited releases", "No publishing share to the producer"];
  if (plan.isExclusive) return ["Unlimited releases and streams", "The beat is withdrawn from sale", "Content ID for your finished track"];
  const releases = typeof plan.masterRecordingLimit === "number" ? plural(plan.masterRecordingLimit, "release") : "Unlimited releases";
  return [
    plan.streamingLimit ? `${releases} · ${count(plan.streamingLimit)} streams each` : `${releases} · unlimited streams`,
    plan.videoLimit ? plural(plan.videoLimit, "music video") : "Unlimited music videos",
    plan.youtubeMonetization ? "Monetise on YouTube" : "No YouTube monetisation",
  ];
}

/** Label/value rows for the agreement step. Every value is short and human, never an enum. */
export function rightsSummary(plan: DisplayPlan): [string, string][] {
  const rows: [string, string][] = [["Files", licenceFiles(plan).join(", ") || "—"], ["Term", termLabel(plan.termMonths)], ["Territory", territoryLabel(plan.territory)]];
  if (plan.type === "SOUND_PACK") return [...rows, ["Use", "Royalty-free in your own productions"], ["Producer publishing share", "None"]];
  return [
    ...rows,
    ["Releases", plan.isExclusive ? "Unlimited" : typeof plan.masterRecordingLimit === "number" ? count(plan.masterRecordingLimit) : "Unlimited"],
    ["Streams per release", plan.isExclusive || !plan.streamingLimit ? "Unlimited" : count(plan.streamingLimit)],
    ["Music videos", plan.isExclusive || !plan.videoLimit ? "Unlimited" : count(plan.videoLimit)],
    ["YouTube monetisation", plan.youtubeMonetization ? "Allowed" : "Not allowed"],
    ["Content ID", plan.isExclusive || plan.contentIdAllowed ? "Allowed for your finished track" : "Not allowed"],
    ["Producer publishing share", `${plan.producerPublishingPct ?? 0}%`],
  ];
}
