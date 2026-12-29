// Creator studio rules: what state a listing is in, which release files it has, and how far an unfinished upload has
// got. Pure, so the dashboard and its tests share one source of truth.
import { getUploadErrors, type UploadForm } from "./upload-form";
import { listingMetadataSchema } from "./listing-metadata";

export type StudioGroup = "published" | "draft" | "private" | "sold";
export type StudioTone = "live" | "neutral" | "warning" | "danger";
export type ListingState = { key: string; label: string; group: StudioGroup; tone: StudioTone; detail: string };

export function listingState(item: { status: string; rightsStatus: string; aiDisclosure: string; discoveryTier: string; producerStatus: string }): ListingState {
  if (item.status === "SOLD") return { key: "sold", label: "Sold", group: "sold", tone: "neutral", detail: "Sold under an exclusive licence. It no longer appears in the marketplace." };
  if (item.producerStatus === "SUSPENDED") return { key: "paused", label: "Paused", group: "private", tone: "warning", detail: "Publishing is paused for your account, so this listing is private." };
  if (item.rightsStatus === "REVIEW_REQUIRED") return { key: "hold", label: "On hold", group: "private", tone: "warning", detail: "Our team asked for rights evidence. This listing is private until it is resolved." };
  if (item.rightsStatus === "RESTRICTED") return { key: "restricted", label: "Restricted", group: "private", tone: "danger", detail: "There is a rights concern with this listing. Contact the team to resolve it." };
  if (item.aiDisclosure === "GENERATED") return { key: "declined", label: "Not accepted", group: "private", tone: "danger", detail: "Substantially generated audio is not accepted, so this listing is private." };
  if (item.status === "DRAFT") return { key: "draft", label: "Draft", group: "draft", tone: "neutral", detail: "A private draft. Only you and our team can see it." };
  if (item.status === "UNPUBLISHED") return { key: "unpublished", label: "Unpublished", group: "private", tone: "neutral", detail: "Unpublished. Contact the team to make it public again." };
  if (item.producerStatus !== "APPROVED") return { key: "pending", label: "Awaiting approval", group: "private", tone: "neutral", detail: "Goes live once your producer account is approved." };
  if (item.discoveryTier === "STOREFRONT") return { key: "storefront", label: "Storefront only", group: "published", tone: "live", detail: "Live on your storefront. Marketplace placement follows complete files and accurate details." };
  if (item.discoveryTier === "FEATURED") return { key: "featured", label: "Featured", group: "published", tone: "live", detail: "Live and featured in the marketplace and on your storefront." };
  return { key: "published", label: "Published", group: "published", tone: "live", detail: "Live in the marketplace and on your storefront." };
}

export type ChecklistItem = { id: string; label: string; done: boolean; optional: boolean };

/** The files a release carries. Beats need artwork, a tagged preview and an untagged MP3; WAV and stems are optional tiers. */
export function releaseChecklist(kind: string, assetTypes: readonly string[], hasArtwork: boolean): ChecklistItem[] {
  const has = (type: string) => assetTypes.includes(type);
  if (kind === "SOUND_PACK") return [
    { id: "artwork", label: "Artwork", done: hasArtwork, optional: false },
    { id: "preview", label: "Demo MP3", done: has("PREVIEW"), optional: false },
    { id: "pack", label: "Pack ZIP", done: has("PACK"), optional: false },
  ];
  return [
    { id: "artwork", label: "Artwork", done: hasArtwork, optional: false },
    { id: "preview", label: "Listening preview", done: has("PREVIEW"), optional: false },
    { id: "mp3", label: "Untagged MP3", done: has("MP3"), optional: false },
    { id: "wav", label: "WAV · Premium licence", done: has("WAV"), optional: true },
    { id: "stems", label: "Stems · Exclusive licence", done: has("STEMS"), optional: true },
  ];
}

export function joinList(items: readonly string[]) {
  return items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export type DraftStep = { id: "files" | "details" | "publish"; label: string; done: boolean };
export type DraftProgress = { title: string; kind: string; steps: DraftStep[]; current: number; message: string; started: boolean };

/** Progress of the unfinished upload in this browser: Files, then Details, then Publish. */
export function draftProgress(form: UploadForm, completedSlots: readonly string[]): DraftProgress {
  const pack = form.kind === "SOUND_PACK";
  const files = [
    { slot: "COVER", name: "artwork" },
    { slot: "PREVIEW", name: pack ? "demo MP3" : "preview" },
    { slot: pack ? "PACK" : "MP3", name: pack ? "pack ZIP" : "untagged MP3" },
  ];
  const added = files.filter((file) => completedSlots.includes(file.slot)).map((file) => file.name);
  const missing = files.filter((file) => !completedSlots.includes(file.slot)).map((file) => file.name);
  const fileKeys = new Set(["PREVIEW", "MP3", "PACK", "coverArt"]);
  const audio = completedSlots.filter((slot) => slot !== "COVER");
  const detailsDone = Object.keys(getUploadErrors(form, audio, completedSlots.includes("COVER"))).every((key) => fileKeys.has(key));
  const steps: DraftStep[] = [
    { id: "files", label: "Files", done: !missing.length },
    { id: "details", label: "Details", done: detailsDone },
    { id: "publish", label: "Publish", done: false },
  ];
  const message = missing.length
    ? `${added.length ? `${sentence(joinList(added))} added. ` : ""}Add the ${joinList(missing)} to finish your release.`
    : detailsDone ? "Everything is in place. Review it and publish when you are ready." : "Files are in. Add the remaining details to publish.";
  return { title: form.title.trim(), kind: pack ? "SOUND_PACK" : "BEAT", steps, current: steps.findIndex((step) => !step.done), message, started: Boolean(form.title.trim()) || completedSlots.length > 0 };
}

// ---------- Editing published listing info ----------

/** What producers can change after publishing. Artwork, BPM, key, prices and audio go through the team. */
export type EditValues = { title: string; description: string; region: string; instruments: string; tags: string };
export const EDIT_FIELDS = ["title", "description", "region", "instruments", "tags"] as const;
export type EditField = (typeof EDIT_FIELDS)[number];

export const tagList = (value: string) => value.split(",").map((tag) => tag.trim()).filter(Boolean);
export const sameEditValues = (a: EditValues, b: EditValues) => EDIT_FIELDS.every((field) => a[field] === b[field]);

const EDIT_MESSAGES: Record<EditField, string> = {
  title: "Enter a title with 2–120 characters.",
  description: "Keep the description within 2,000 characters.",
  region: "Keep the regional influence within 80 characters.",
  instruments: "Name the instruments or textures, up to 160 characters.",
  tags: "Add 1–12 tags separated by commas, each up to 30 characters.",
};

/** Field-level messages, using the same limits as the server (listingMetadataSchema). */
export function validateListingEdit(values: EditValues): Partial<Record<EditField, string>> {
  const shape = listingMetadataSchema.shape;
  const errors: Partial<Record<EditField, string>> = {};
  for (const field of EDIT_FIELDS) {
    const valid = field === "tags" ? shape.tags.safeParse(tagList(values.tags)).success : shape[field].safeParse(values[field]).success;
    if (!valid) errors[field] = EDIT_MESSAGES[field];
  }
  return errors;
}
