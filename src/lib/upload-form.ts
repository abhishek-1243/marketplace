import { listingSchema } from "./upload-schema";

export type UploadForm = {
  kind: string; title: string; genre: string; mood: string; bpm: number | ""; musicalKey: string;
  tags: string; description: string; region: string; instruments: string; sampleCount: number | "";
  aiDisclosure: string; sampleDisclosure: string; rightsEvidence: string; rightsWarranty: boolean;
  basicPrice: number; premiumPrice: number; exclusivePrice: number;
};

export const DEFAULT_UPLOAD_FORM: UploadForm = {
  kind: "BEAT", title: "", genre: "", mood: "", bpm: "", musicalKey: "", tags: "", description: "", region: "", instruments: "",
  sampleCount: "", aiDisclosure: "NONE", rightsEvidence: "", sampleDisclosure: "NO_SAMPLES", rightsWarranty: false,
  basicPrice: 999, premiumPrice: 2999, exclusivePrice: 25000,
};

// Use the same field constraints as publication, with messages suited to inline feedback.
export function getUploadErrors(form: UploadForm, assetTypes: readonly string[], hasArtwork: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  const pack = form.kind === "SOUND_PACK";
  if (!assetTypes.includes("PREVIEW")) errors.PREVIEW = pack ? "Add an MP3 demo of your pack." : "Add your tagged MP3 listening preview.";
  if (!assetTypes.includes(pack ? "PACK" : "MP3")) errors[pack ? "PACK" : "MP3"] = pack ? "Add the ZIP containing your original sounds." : "Add your untagged MP3 master.";
  const messages = {
    title: "Enter a title with 2–120 characters.", genre: "Choose a genre.", mood: "Choose a mood.",
    instruments: "Name the instruments or textures (up to 160 characters).",
    description: "Keep your description within 2,000 characters.", region: "Keep your regional influence within 80 characters.",
    aiDisclosure: "Choose how AI was used.", sampleDisclosure: "Choose a sample declaration.",
    rightsEvidence: "Keep your permissions within 3,000 characters.",
  };
  for (const name of Object.keys(messages) as (keyof typeof messages)[]) {
    if (!listingSchema.shape[name].safeParse(form[name]).success) errors[name] = messages[name];
  }
  const tags = form.tags.split(",").map((tag) => tag.trim()).filter(Boolean);
  if (!listingSchema.shape.tags.safeParse(tags).success) errors.tags = "Add 1–12 tags, separated by commas (up to 30 characters each).";
  if (pack) {
    if (form.sampleCount === "" || !listingSchema.shape.sampleCount.safeParse(form.sampleCount).success) errors.sampleCount = "Enter a whole number of sounds, from 1 to 100,000.";
  } else {
    if (form.bpm === "" || !listingSchema.shape.bpm.safeParse(form.bpm).success) errors.bpm = "Enter a whole-number BPM from 40 to 300.";
    if (!form.musicalKey.trim() || !listingSchema.shape.musicalKey.safeParse(form.musicalKey).success) errors.musicalKey = "Choose the musical key.";
  }
  if (!hasArtwork) errors.coverArt = "Add cover artwork for your release.";
  if (!listingSchema.shape.basicPrice.safeParse(form.basicPrice).success) errors.basicPrice = "Enter a whole-rupee price from ₹499 to ₹10,00,000.";
  if (!pack && assetTypes.includes("WAV")) {
    if (!listingSchema.shape.premiumPrice.safeParse(form.premiumPrice).success || form.premiumPrice < form.basicPrice) errors.premiumPrice = "Enter a Premium price at least equal to Basic, up to ₹10,00,000.";
    if (assetTypes.includes("STEMS") && (!listingSchema.shape.exclusivePrice.safeParse(form.exclusivePrice).success || form.exclusivePrice < form.premiumPrice)) errors.exclusivePrice = "Enter an Exclusive price at least equal to Premium, up to ₹1,00,00,000.";
  }
  if (form.sampleDisclosure !== "NO_SAMPLES" && form.rightsEvidence.trim().length < 20) errors.rightsEvidence = "Describe your sample sources and permissions in at least 20 characters.";
  if (pack && form.sampleDisclosure !== "NO_SAMPLES") errors.sampleDisclosure = "Sound packs must contain original recordings.";
  if (form.aiDisclosure === "GENERATED") errors.aiDisclosure = "Substantially generated audio is not accepted.";
  if (!form.rightsWarranty) errors.rightsWarranty = "Confirm that you hold the rights needed to publish.";
  return errors;
}
