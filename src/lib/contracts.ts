import { createHash } from "crypto";
import type { AiDisclosure, BeatLicensePlan, SampleDisclosure, SoundPackLicensePlan } from "@prisma/client";
import { LICENCE_VERSION } from "./commerce-policy";
import { legalValues } from "./legal-config";
import { singleLine } from "./text";

// Mirrors legal-documents/04-beat-licence-agreement.md and 05-sound-pack-licence-agreement.md. Keep them in step.
export const LICENCE_TEMPLATE_VERSION = LICENCE_VERSION;

export function licenseSnapshot(plan: BeatLicensePlan) {
  return {
    type: plan.type,
    price: plan.price,
    currency: plan.currency,
    files: {
      mp3: plan.includesMp3,
      wav: plan.includesWav,
      stems: plan.includesStems,
    },
    rights: {
      termMonths: plan.termMonths,
      territory: plan.territory,
      masterRecordingLimit: plan.masterRecordingLimit,
      streamingLimit: plan.streamingLimit,
      videoLimit: plan.videoLimit,
      commercialUse: plan.commercialUse,
      livePerformance: plan.livePerformance,
      youtubeMonetization: plan.youtubeMonetization,
      contentIdAllowed: plan.contentIdAllowed,
      producerPublishingPct: plan.producerPublishingPct,
      exclusive: plan.isExclusive,
    },
    templateVersion: LICENCE_TEMPLATE_VERSION,
  };
}

export type PriorLicence = { licensee: string; tier: string; effective: Date; expires: Date | null };

type Parties = {
  orderId: string;
  buyerName: string;
  producerName: string;
  producerDisplayName: string;
  sampleDisclosure: SampleDisclosure;
  aiDisclosure: AiDisclosure;
};

const inr = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;
const yesNo = (value: boolean) => (value ? "permitted" : "not permitted");
const day = (date: Date) => date.toISOString().slice(0, 10);
const territory = (value: string) => (value === "WORLDWIDE" ? "the whole world" : value);

export const sampleStatement: Record<SampleDisclosure, string> = {
  NO_SAMPLES: "no samples or other third-party material",
  ROYALTY_FREE_OR_LICENSED: "royalty-free or licensed samples, declared by the Licensor as licensed for the uses granted here (source details are held on the Platform and available on request)",
  INDIVIDUALLY_CLEARED: "samples individually cleared with their owners (clearance documents are held by the Licensor and available on request)",
};

export const aiStatement: Record<AiDisclosure, string> = {
  NONE: "no generative AI was used to create the audio",
  ASSISTED: "AI-assisted: AI tools were used for parts of the process, and the musical content is substantially the Licensor's own work",
  GENERATED: "AI-generated (not permitted on Soundfuel)",
};

// Names and titles come from user input; even legacy values with line breaks must not add lines to the record.
const cleanParties = <T extends Parties>(input: T): T => ({
  ...input, buyerName: singleLine(input.buyerName), producerName: singleLine(input.producerName), producerDisplayName: singleLine(input.producerDisplayName),
});

function finish(lines: (string | false | undefined)[]) {
  const content = lines.filter((line): line is string => typeof line === "string").join("\n");
  return { content, hash: createHash("sha256").update(content).digest("hex") };
}

function platformPreamble() {
  const legal = legalValues();
  return {
    company: legal["COMPANY LEGAL NAME"] || "the company operating Soundfuel",
    domain: legal.DOMAIN,
    seat: legal.CITY || "the city of Soundfuel's registered office",
  };
}

export function renderAgreement(raw: Parties & { beatTitle: string; snapshot: ReturnType<typeof licenseSnapshot>; priorLicences?: PriorLicence[]; priorOffPlatformLicences?: string }) {
  const input = { ...cleanParties(raw), beatTitle: singleLine(raw.beatTitle) };
  const { snapshot } = input;
  const r = snapshot.rights;
  const exclusive = r.exclusive;
  const platform = platformPreamble();
  const files = [snapshot.files.mp3 && "MP3", snapshot.files.wav && "WAV", snapshot.files.stems && "track stems"].filter(Boolean).join(", ");
  const term = exclusive || !r.termMonths ? "perpetual" : `${r.termMonths % 12 === 0 ? `${r.termMonths / 12} years` : `${r.termMonths} months`} from the Effective Date`;
  const share = r.producerPublishingPct;
  const prior = (input.priorLicences ?? []).map((licence) => ({ ...licence, licensee: singleLine(licence.licensee) }));
  return finish([
    `SOUNDFUEL BEAT LICENCE AGREEMENT — ${snapshot.type} (${exclusive ? "EXCLUSIVE" : "NON-EXCLUSIVE"})`,
    `Licence ID: ${input.orderId}`,
    `Template: ${snapshot.templateVersion}`,
    "Effective Date: the date and time the Licence Fee is captured, as recorded on this order.",
    "",
    `This Beat Licence Agreement (the "Agreement") is made between ${input.producerName}, known as "${input.producerDisplayName}" on Soundfuel (the "Licensor"), and ${input.buyerName} (the "Licensee"), each including their legal heirs, successors and permitted assigns. The Licensee is licensing the instrumental titled "${input.beatTitle}" (the "Beat") for a licence fee of ${inr(snapshot.price)} (the "Licence Fee"), through Soundfuel, the marketplace at ${platform.domain} operated by ${platform.company} ("Soundfuel"). The Licensee confirms having read this Agreement before purchase. This Agreement is an electronic record under the Information Technology Act, 2000 and needs no physical or digital signature.`,
    "",
    "RIGHTS SUMMARY",
    `Files: ${files}`,
    `Term: ${term}`,
    `Territory: ${territory(r.territory)}`,
    `New Masters: ${exclusive ? "unlimited" : r.masterRecordingLimit}`,
    `Streams/downloads per New Master: ${exclusive || r.streamingLimit === null ? "unlimited" : r.streamingLimit.toLocaleString("en-IN")}`,
    `Music videos: ${exclusive || r.videoLimit === null ? "unlimited" : r.videoLimit}`,
    `Commercial use: ${yesNo(r.commercialUse)} · Live performance: ${yesNo(r.livePerformance)} · YouTube monetisation: ${yesNo(r.youtubeMonetization)}`,
    `Content ID registration of a New Master: ${exclusive || r.contentIdAllowed ? "permitted, as a whole recording only" : "not permitted"}`,
    `Licensor's writer's share in each New Composition: ${share}%`,
    "",
    "1. DEFINITIONS",
    `1.1 Terms such as "adaptation", "author", "communication to the public", "musical work", "performer" and "sound recording" have the meanings given in the Copyright Act, 1957, unless defined here.`,
    `1.2 "Beat" includes its sound recording, the musical works embodied in it ("Underlying Works") and the recorded performances of the Licensor and any performer it engaged ("Performances"). A "New Composition" is a new musical work by the Licensee (alone or with collaborators) that incorporates the Beat with the Licensee's own original material. A "New Master" is one finished sound recording of a New Composition; its clean, explicit, radio, instrumental, a cappella, sped-up and slowed edits are the same New Master. "Derivative Works" are remixes, edits, compilations, live or acoustic versions, translations and audio-visual works based on a New Master or New Composition.`,
    "",
    "2. LICENCE GRANTED",
    exclusive
      ? `2.1 In return for the Licence Fee, the Licensor grants the Licensee the exclusive right, in perpetuity and throughout the Territory, to use, reproduce, record and incorporate the Beat, including the Underlying Works and Performances, in an unlimited number of New Compositions and New Masters, and to exploit them and their Derivative Works in any medium and format now known or later devised, including distribution, sale, streaming, communication to the public, public performance, broadcast, synchronisation and monetisation. The Licensee may change the Beat's arrangement, length, tempo and pitch.`
      : `2.1 In return for the Licence Fee, the Licensor grants the Licensee a limited, non-exclusive, non-transferable licence, for the Term and in the Territory: (a) to use, reproduce, record and incorporate the Beat, including the Underlying Works and Performances, to create up to ${r.masterRecordingLimit} New Composition(s) and the same number of New Master(s), changing the Beat's arrangement, length, tempo and pitch as needed; (b) to reproduce, distribute, sell, stream, communicate to the public and perform each New Master and New Composition, physically and digitally, as a single or on a mixtape, EP or album, within the limits in the Rights Summary; (c) to synchronise each New Master with music videos and promotional audio-visual content within the video limit; and (d) to create Derivative Works, which count toward those limits.`,
    exclusive
      ? "2.2 From the Effective Date the Licensor must not license, sell or otherwise make the Beat available to anyone else, on or off Soundfuel. The listing is withdrawn from sale."
      : "2.2 Not included without a separate written agreement with the Licensor: synchronisation in films, series, advertisements, games or brand campaigns, and use of the Beat on its own without a New Composition.",
    exclusive
      ? `2.3 Non-exclusive licences of the Beat may have been granted before the Effective Date. Recordings made under them remain authorised until those licences expire or end, and the Licensee must not claim ownership of, or seek the takedown of, those recordings while they subsist. Earlier licences recorded on Soundfuel are listed in Schedule 2. The Licensor confirms it has granted no other licence of the Beat outside Soundfuel except as listed there.`
      : "2.3 This licence is non-exclusive. The Licensor may license the Beat to others, including exclusively, without affecting this Agreement. This Agreement gives no rights in works created by other licensees.",
    "",
    "3. RESTRICTIONS",
    `The Licensee must not: (a) transfer this licence except under clause 12.2; (b) sell, license, sublicense, share or distribute the Beat or its files on their own or in a substantially similar form, including as samples, loops, stems, beats, sample packs or library content, or upload them to file-sharing services, databases or AI training datasets, although the files may be sent to musicians, engineers, studios and collaborators working on the New Masters; (c) register the Beat itself with any content identification system, collecting society, distributor, label or aggregator as if the Licensee owned it; (d) exceed any limit in the Rights Summary without buying an upgrade or a new licence; (e) use the Beat in unlawful, defamatory, hateful or obscene material, or suggest the Licensor endorses anything; or (f) release recordings made with tagged preview files.`,
    "",
    "4. LICENCE FEE AND PAYMENT",
    `4.1 The Licence Fee is a one-time payment of ${inr(snapshot.price)}, inclusive of applicable taxes, made through Soundfuel. The order receipt forms part of this Agreement.`,
    "4.2 Payment of the Licence Fee to Soundfuel or its payment partner is payment to the Licensor.",
    "4.3 The licence starts when the Licence Fee is captured. If the payment is reversed, charged back or refunded under Soundfuel's Refund and Cancellation Policy, this licence ends automatically and the Licensee must stop using the Beat unless a new licence is bought.",
    "",
    "5. OWNERSHIP AND WRITER'S SHARE",
    "5.1 The Licensor keeps all rights in the Beat, the Underlying Works and the Performances. Nothing in this Agreement transfers ownership of the Beat. New Compositions and New Masters are derivative works based on the Beat, not joint works of the Parties.",
    exclusive
      ? "5.2 The Licensee owns 100% of the sound-recording copyright in each New Master. To the extent the Licensor might otherwise hold any right in a New Master's sound recording, the Licensor assigns that right to the Licensee under section 18 of the Copyright Act, 1957, for the Territory and the full term of copyright, excluding the underlying musical work."
      : "5.2 The Licensee owns the sound-recording copyright in each New Master, subject to the Licensor's rights in the Beat. The Licensor has no ownership of, and no share of income from, the sound recording of the New Masters.",
    `5.3 In each New Composition the Licensor, ${input.producerName} ("${input.producerDisplayName}"), holds a writer's share of ${share}%; the Licensee and its co-writers hold the remaining ${100 - share}%. Each Party administers and collects its own share. Neither Party may register more than its share with any collecting society (for example IPRS), publisher or distributor.`,
    "5.4 Apart from the writer's share and any statutory royalty that flows to the Licensor through a copyright society as author of the Underlying Works, the Licensee owes the Licensor no further royalties for uses within this licence.",
    "",
    "6. DELIVERY, SAMPLES AND AI",
    `6.1 On the Effective Date the files (${files}) are made available in the Licensee's Soundfuel library. Files must be of release quality (WAV at 44.1 kHz/16-bit or higher where WAV is included), free from clipping, distortion, corruption and audible tags, and, for stems, clearly labelled.`,
    `6.2 The Licensor declares that the Beat contains ${sampleStatement[input.sampleDisclosure]}. Beats with uncleared samples may not be listed on Soundfuel.`,
    `6.3 The Licensor declares that ${aiStatement[input.aiDisclosure]}.`,
    "",
    "7. CREDIT",
    `7.1 The Licensee will use best efforts to credit the Licensor as producer and, where applicable, writer, as "Prod. by ${input.producerDisplayName}", wherever such credits are customarily shown, including streaming metadata, video descriptions, physical releases and liner notes, and will correct a missing or wrong credit going forward within a reasonable time of being told.`,
    "7.2 Each Party may use the other's approved professional name and approved biographical material only to identify and promote the New Masters and the collaboration.",
    "",
    "8. ACCOUNTING",
    "8.1 The Licensee will instruct its distributors, publishers and collecting societies to account to the Licensor directly for the Licensor's writer's share where they support split registration.",
    "8.2 Amounts due to the Licensor's co-writers, collaborators or performers in respect of the Beat are the Licensor's sole responsibility and come out of the Licensor's share.",
    "",
    "9. PROMISES",
    "9.1 Both Parties confirm they are at least 18 years old, have the capacity and authority to enter into this Agreement, and will not make any agreement that conflicts with it.",
    "9.2 The Licensor promises that: (a) the Beat is its original work, or it holds all rights needed to grant this licence, and the Beat infringes no copyright, performer's right, trademark or other right; (b) any third-party material is disclosed in clause 6.2 and lawfully licensed for the uses granted here; (c) every co-author, performer and collaborator has agreed to terms consistent with this Agreement; (d) no copyright society membership or other agreement of the Licensor conflicts with this licence, and the Licensor will obtain any clearance a society requires; and (e) the information about the Beat on Soundfuel is accurate.",
    "9.3 The Licensee promises that its own contributions to each New Composition and New Master are original or licensed and infringe no one's rights.",
    "9.4 Sample clearance is the Licensor's responsibility. If the Beat contains undisclosed or unlicensed third-party material, or the Licensor's promises are otherwise untrue, the Licensee is entitled to a full refund of the Licence Fee and to its other remedies, including damages and the indemnity in clause 10.",
    "9.5 Otherwise the Beat is licensed as delivered; the Licensor does not promise that it suits any particular creative purpose.",
    "",
    "10. INDEMNITY",
    "10.1 The Licensor will indemnify the Licensee against third-party claims, losses, damages and reasonable legal costs arising from a breach of clause 9.2, including claims by co-writers, performers, sample owners or collecting societies.",
    "10.2 The Licensee will indemnify the Licensor against third-party claims, losses, damages and reasonable legal costs arising from a breach of clause 9.3 or from use outside this licence.",
    "10.3 The indemnified Party must notify the other promptly, let it take part in the defence, and not settle without its consent, which must not be unreasonably withheld.",
    "",
    "11. BREACH AND TERMINATION",
    "11.1 If the Licensee materially breaches this Agreement and does not remedy the breach within seven (7) business days of written notice (through Soundfuel or by email), the Licensor may terminate this licence.",
    "11.2 If the Licensee exploits the Beat, a New Master or a New Composition beyond this licence, it must pay the Licensor all amounts received from that unlicensed exploitation, in addition to the Licensor's other remedies.",
    !exclusive && "11.3 When the Term ends, the Licensee must not create new New Masters, distribute existing ones to new services or begin new monetisation. New Masters lawfully released during the Term may remain available where already distributed, unless the Parties agree otherwise. The Licensee may renew by buying a new licence where offered.",
    "11.4 Clauses 3, 5, 7, 8, 9, 10, 11.2 and 13 survive termination.",
    "",
    "12. SOUNDFUEL'S ROLE AND ASSIGNMENT",
    "12.1 Soundfuel presents this Agreement, collects the Licence Fee on the Licensor's behalf and keeps records. Soundfuel is not a party to this Agreement, does not give legal advice and is not responsible for either Party's breach or for information supplied by the Licensor. The Parties have had the opportunity to take their own legal advice. Their dealings with Soundfuel are governed by the Soundfuel Terms of Service and, for the Licensor, the Producer Agreement.",
    "12.2 The Licensee may assign this Agreement only together with all its rights in the New Masters (for example to a label or distributor), with notice to the Licensor through Soundfuel. The Licensor may assign it together with its rights in the Beat.",
    "",
    "13. GENERAL",
    "13.1 This Agreement, its Schedules and the order receipt are the entire agreement about the Beat. Amendments must be in writing; an exchange of emails or acceptance of a change by both Parties on Soundfuel is enough. If any provision is invalid, the rest continues in effect.",
    `13.2 This Agreement is governed by the laws of India. The Parties will first try to resolve any dispute in good faith for 30 days, after which it is referred to arbitration under the Arbitration and Conciliation Act, 1996, by a sole arbitrator seated in ${platform.seat}, in English. Either Party may seek urgent injunctive relief to protect its intellectual property. Consumer rights under the Consumer Protection Act, 2019 are not affected.`,
    "13.3 Soundfuel's records of acceptance, payment, delivery and this Agreement's content hash are evidence of its terms and performance.",
    exclusive && "",
    exclusive && "SCHEDULE 2 — EARLIER NON-EXCLUSIVE LICENCES RECORDED ON SOUNDFUEL",
    exclusive && `Prior off-platform licences declared by the Licensor: ${singleLine(input.priorOffPlatformLicences ?? "Not declared; exclusive sale must not proceed")}`,
    exclusive && (prior.length
      ? prior.map((licence) => `- ${licence.licensee} · ${licence.tier} · effective ${day(licence.effective)} · ${licence.expires ? `expires ${day(licence.expires)}` : "perpetual"}`).join("\n")
      : "None."),
  ]);
}

export function renderSoundPackAgreement(raw: Parties & { packTitle: string; sampleCount: number; plan: Pick<SoundPackLicensePlan, "price" | "territory" | "commercialUse" | "redistributionAllowed" | "contentIdAllowed"> }) {
  const input = { ...cleanParties(raw), packTitle: singleLine(raw.packTitle) };
  const { plan } = input;
  const platform = platformPreamble();
  return finish([
    "SOUNDFUEL SOUND PACK LICENCE AGREEMENT (NON-EXCLUSIVE, ROYALTY-FREE)",
    `Licence ID: ${input.orderId}`,
    `Template: ${LICENCE_TEMPLATE_VERSION}`,
    "Effective Date: the date and time the Licence Fee is captured, as recorded on this order.",
    "",
    `This Sound Pack Licence Agreement (the "Agreement") is made between ${input.producerName}, known as "${input.producerDisplayName}" on Soundfuel (the "Licensor"), and ${input.buyerName} (the "Licensee"), each including their legal heirs, successors and permitted assigns. The Licensee is licensing the sound pack titled "${input.packTitle}" (${input.sampleCount} sounds) (the "Sound Pack") for ${inr(plan.price)} (the "Licence Fee"), through Soundfuel, the marketplace at ${platform.domain} operated by ${platform.company} ("Soundfuel"). This Agreement is an electronic record under the Information Technology Act, 2000 and needs no physical or digital signature.`,
    "",
    "1. DEFINITIONS",
    `1.1 Terms such as "musical work", "sound recording", "performer" and "copyright" have the meanings given in the Copyright Act, 1957, unless defined here.`,
    `1.2 "Sounds" means every file in the Sound Pack (loops, one-shots, stems, MIDI, presets and similar), individually and together, including the musical works and recorded performances in them. A "Production" is a new composition or master recording, or an audio-visual or other work (such as a film score, game, podcast or video), in which Sounds are combined with other material so that they are not the main or only content. Territory: ${territory(plan.territory)}.`,
    "",
    "2. LICENCE GRANTED",
    `2.1 In return for the Licence Fee, the Licensor grants the Licensee a non-exclusive, non-transferable, perpetual licence, throughout the Territory, to: (a) use, edit, process, chop, re-pitch, re-arrange and combine the Sounds in an unlimited number of Productions; (b) reproduce, distribute, sell, stream, perform, broadcast, synchronise and monetise those Productions in any medium or format now known or later devised, ${plan.commercialUse ? "including commercially" : "for non-commercial purposes only"}; and (c) sell or license Productions that contain Sounds (for example beats sold to artists), provided the Sounds are combined with substantial other material and cannot be extracted as stand-alone sounds.`,
    "2.2 Royalty-free: the Licence Fee is the only payment for uses within this licence. The Licensor's writer's share in Productions is 0%, and the Licensor receives no share of income from Productions.",
    "2.3 Non-exclusive: the Licensor may license the Sound Pack to anyone else. This Agreement gives no rights in works created by other licensees.",
    "",
    "3. RESTRICTIONS",
    `The Licensee must not: (a) distribute, sell, license, sublicense, share or upload the Sounds as sounds, on their own, modified or unmodified, in another sound pack, sample library, construction kit or preset bank, through a sample service, or to file-sharing services or databases${plan.redistributionAllowed ? ", except as expressly permitted on the listing" : ""}; the Sounds may be sent within project files to musicians, engineers, mixers and studios working on a Production; (b) register the Sounds, or a Production whose primary content is a Sound, with any content identification system, collecting society, distributor, label or aggregator; registering a full Production as a whole is ${plan.contentIdAllowed ? "permitted where the Sounds are not the dominant element" : "not permitted"}; (c) use the Sounds to train, fine-tune or evaluate AI or machine-learning models, or include them in datasets; (d) claim authorship or ownership of the Sounds themselves; or (e) transfer this licence without the Licensor's written consent, except together with the rights in a specific Production, for use in that Production only.`,
    "",
    "4. LICENCE FEE AND PAYMENT",
    `4.1 The Licence Fee is a one-time payment of ${inr(plan.price)}, inclusive of applicable taxes, made through Soundfuel. Payment to Soundfuel or its payment partner is payment to the Licensor. The order receipt forms part of this Agreement.`,
    "4.2 The licence starts when payment is captured. Merely requesting a refund does not terminate it. On a successful refund or final payment reversal, the licence ends and uses of all Productions dependent on it, including released Productions, must cease, subject to non-excludable law.",
    "",
    "5. OWNERSHIP",
    "The Licensor keeps all rights in the Sound Pack and the Sounds. Productions are derivative works, not joint works of the Parties. The Licensee owns its Productions and the sound recordings of its masters, subject to the Licensor's rights in the Sounds as licensed here; the Licensor has no ownership of, or share in, those recordings.",
    "",
    "6. DELIVERY, ORIGINALITY AND AI",
    "6.1 On the Effective Date the Sound Pack is made available in the Licensee's Soundfuel library. Audio files must be WAV at 44.1 kHz/16-bit or higher, clearly named and organised, and free from clipping, distortion, corruption and tags.",
    "6.2 Every Sound must be the Licensor's original work, with no material from other sample packs, libraries or sample services, and no audio taken from films, broadcasts, commercial recordings or online videos.",
    `6.3 The Licensor declares that ${aiStatement[input.aiDisclosure]}.`,
    "",
    "7. CREDIT",
    `Credit is appreciated but not required. Where given, use "Sounds by ${input.producerDisplayName}". Each Party may use the other's approved professional name only to identify and promote the Productions.`,
    "",
    "8. PROMISES AND INDEMNITY",
    "8.1 Both Parties confirm they are at least 18 years old and have the authority to enter into this Agreement.",
    "8.2 The Licensor promises that the Sounds are original as described in clause 6.2 and infringe no one's rights, that every performer and collaborator has agreed to this licence, that no copyright society membership or other agreement of the Licensor conflicts with it, and that the listing information is accurate. The Licensee promises that its own material in each Production is original or licensed.",
    "8.3 If the Sounds contain unlicensed third-party material, the Licensee is entitled to a full refund and its other remedies. Otherwise the Sound Pack is licensed as delivered, without promises about its suitability for any purpose.",
    "8.4 Each Party indemnifies the other against third-party claims, losses and reasonable legal costs arising from a breach of its promises or of clause 3.",
    "",
    "9. BREACH",
    "9.1 If the Licensee materially breaches clause 3 and does not remedy it within seven (7) business days of written notice, the Licensor may terminate this licence for future use. This does not override the rules for successful refunds or final payment reversals.",
    "9.2 A Licensee who distributes Sounds in breach of clause 3(a) must pay the Licensor all amounts received from that distribution, in addition to other remedies.",
    "",
    "10. SOUNDFUEL'S ROLE AND GENERAL",
    "10.1 Soundfuel presents this Agreement, collects the Licence Fee on the Licensor's behalf and keeps records. Soundfuel is not a party, does not give legal advice and is not responsible for either Party's breach. The Parties' dealings with Soundfuel are governed by the Soundfuel Terms of Service.",
    "10.2 This Agreement and the order receipt are the entire agreement about the Sound Pack. Amendments must be in writing; email or acceptance on Soundfuel is enough. If a provision is invalid, the rest continues in effect.",
    `10.3 Governed by the laws of India. Disputes: good-faith resolution for 30 days, then arbitration under the Arbitration and Conciliation Act, 1996, by a sole arbitrator seated in ${platform.seat}, in English. Either Party may seek urgent injunctive relief. Consumer rights are not affected.`,
    "10.4 Soundfuel's records of acceptance, payment, delivery and this Agreement's content hash are evidence of its terms and performance.",
  ]);
}
