// Loads the reviewed legal documents from /legal-documents and turns them into safe HTML for the site.
// Drafting notes for counsel are removed and [[PLACEHOLDERS]] are resolved from legal-config.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resolvePlaceholder } from "./legal-config";

export type LegalDocument = { slug: string; file: string; title: string; summary: string; audience: string };

export const LEGAL_DOCUMENTS: LegalDocument[] = [
  { slug: "terms", file: "01-terms-of-service.md", title: "Terms of Service", summary: "The agreement between you and Soundfuel for using the marketplace.", audience: "Everyone" },
  { slug: "producer-agreement", file: "02-producer-agreement.md", title: "Producer Agreement", summary: "What producers promise and how selling, licensing and payouts work.", audience: "Producers" },
  { slug: "fees-and-payouts", file: "03-fees-and-payouts-schedule.md", title: "Fees and Payouts Schedule", summary: "Commission, review window, payout timing and holds.", audience: "Producers" },
  { slug: "beat-licence", file: "04-beat-licence-agreement.md", title: "Beat Licence Agreement", summary: "The licence a buyer receives for Basic, Premium and Exclusive beats.", audience: "Buyers and producers" },
  { slug: "sound-pack-licence", file: "05-sound-pack-licence-agreement.md", title: "Sound Pack Licence Agreement", summary: "Royalty-free use of sound packs in your own productions.", audience: "Buyers and producers" },
  { slug: "preview-licence", file: "06-preview-licence.md", title: "Preview Licence", summary: "What you can do with a preview before buying.", audience: "Everyone" },
  { slug: "acceptable-use", file: "07-acceptable-use-and-content-policy.md", title: "Acceptable Use and Content Policy", summary: "Music rules, prohibited content and marketplace conduct.", audience: "Everyone" },
  { slug: "copyright", file: "08-copyright-and-takedown-policy.md", title: "Copyright and Takedown Policy", summary: "How to report infringement and how counter-notices work.", audience: "Everyone" },
  { slug: "ai-and-samples", file: "09-ai-and-sample-disclosure-policy.md", title: "AI and Sample Disclosure Policy", summary: "How producers declare samples and AI use.", audience: "Producers" },
  { slug: "privacy", file: "10-privacy-policy.md", title: "Privacy Policy", summary: "What personal data we process, why, and your rights.", audience: "Everyone" },
  { slug: "cookies", file: "11-cookie-policy.md", title: "Cookie Policy", summary: "The essential cookies Soundfuel uses.", audience: "Everyone" },
  { slug: "refunds", file: "12-refund-and-cancellation-policy.md", title: "Refund and Cancellation Policy", summary: "The review window and when you can get your money back.", audience: "Buyers" },
  { slug: "delivery", file: "13-digital-delivery-policy.md", title: "Digital Delivery Policy", summary: "How licensed files are delivered and downloaded.", audience: "Buyers" },
  { slug: "grievances", file: "14-grievance-redressal-policy.md", title: "Grievance Redressal Policy", summary: "How to raise a complaint and the response timelines.", audience: "Everyone" },
];

export const legalHref = (slug: string) => `/legal/${slug}`;
const bySlug = new Map(LEGAL_DOCUMENTS.map((doc) => [doc.slug, doc]));
export const findLegalDocument = (slug: string) => bySlug.get(slug);

// Cross-references in the text ("the Refund and Cancellation Policy") become links to the matching page.
const crossReferences: [RegExp, string][] = [
  [/Terms of Service/g, "terms"], [/Producer Agreement/g, "producer-agreement"], [/Fees and Payouts Schedule/g, "fees-and-payouts"],
  [/Beat Licence Agreement/g, "beat-licence"], [/Sound Pack Licence Agreement/g, "sound-pack-licence"], [/Preview Licence/g, "preview-licence"],
  [/Acceptable Use and Content Policy/g, "acceptable-use"], [/Copyright and Takedown Policy/g, "copyright"], [/AI and Sample Disclosure Policy/g, "ai-and-samples"],
  [/Privacy Policy/g, "privacy"], [/Cookie Policy/g, "cookies"], [/Refund and Cancellation Policy/g, "refunds"], [/Digital Delivery Policy/g, "delivery"],
  [/Grievance Redressal Policy/g, "grievances"],
];

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const normalizeNewlines = (text: string) => text.replace(/^\uFEFF/, "").replace(/\r\n?|[\u2028\u2029]/g, "\n");

/** Removes notes meant only for the reviewing lawyer or developers. */
export function stripDraftingNotes(markdown: string) {
  return normalizeNewlines(markdown)
    .replace(/^#[^\n]*\n+(?:>[^\n]*\n)+/, (block) => block.split("\n")[0] + "\n") // header blockquote under the title
    .replace(/\n## Notes for review[\s\S]*$/, "\n")
    .replace(/^---\s*$/gm, "")
    .replace(/ ?\*\[(?:Counsel|Product|For comparison|Check)[^\]]*\]\*\.?/g, "")
    .replace(/^\s*\n(?=\s*\n)/gm, "");
}

function inline(text: string, selfSlug: string) {
  let html = escape(text);
  html = html.replace(/\[\[([^\]]+)\]\]/g, (_, raw: string) => {
    const value = resolvePlaceholder(raw);
    return value ? escape(value) : `<span class="legal-tbc" title="${escape(raw.split(",")[0].trim())}">to be confirmed</span>`;
  });
  // Template fields such as {{beatTitle}} are described as blanks filled in per order.
  html = html.replace(/\{\{([^}]+)\}\}/g, (_, field: string) => `<span class="legal-field">${escape(describeField(field))}</span>`);
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g, (_, label, href) => `<a href="${href}">${label}</a>`);
  for (const [pattern, slug] of crossReferences) {
    if (slug === selfSlug) continue;
    html = html.replace(pattern, (match, offset: number, whole: string) => (/<a [^>]*>[^<]*$/.test(whole.slice(0, offset)) || /="[^"]*$/.test(whole.slice(0, offset)) ? match : `<a href="${legalHref(slug)}">${match}</a>`));
  }
  return html;
}

const fieldNames: Record<string, string> = {
  orderId: "licence ID", effectiveDate: "date of payment", producerLegalName: "producer's legal name", producerDisplayName: "producer's name on Soundfuel",
  buyerLegalName: "buyer's legal name", beatTitle: "beat title", packTitle: "sound pack title", price: "price", tier: "licence tier", files: "files in the tier",
  termYears: "term", territory: "territory", masterRecordingLimit: "number of New Masters", streamingLimit: "stream limit", videoLimit: "video limit",
  commercialUse: "yes / no", livePerformance: "yes / no", youtubeMonetization: "yes / no", contentIdAllowed: "as set for the tier",
  producerPublishingPct: "producer's share", sampleStatement: "producer's sample declaration", sampleRows: "declared samples", aiStatement: "producer's AI declaration",
  priorLicenceRows: "earlier licences", producerSocietyId: "society / IPI number", splitTerms: "split terms shown on the listing", packPublishingPct: "producer's share",
  redistributionAllowed: "as set on the listing", sampleCount: "number of sounds",
};
function describeField(field: string) {
  const key = field.trim().split(/[\s:|,(]/)[0];
  if (/^Non-exclusive \| Exclusive$/.test(field.trim())) return "Non-exclusive or Exclusive";
  if (key === "100") return "remaining share";
  return fieldNames[key] ?? key.replace(/([A-Z])/g, " $1").toLowerCase();
}

/** Minimal Markdown → HTML for the subset used in legal-documents (headings, paragraphs, lists, tables, quotes). */
export function markdownToHtml(markdown: string, selfSlug = "") {
  const lines = normalizeNewlines(markdown).split("\n");
  const out: string[] = [];
  let i = 0;
  const isBlockStart = (line: string) => /^(#{1,6}\s|>\s?|\s*[-*]\s|\s*\d+\.\s|\|)/.test(line);
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = Math.min(Math.max(heading[1].length, 2), 4); // the page title is the only <h1>
      const text = heading[2].trim();
      const id = text.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      out.push(`<h${level} id="${id}">${inline(text, selfSlug)}</h${level}>`);
      i++; continue;
    }
    if (line.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith("|")) { rows.push(lines[i].trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim())); i++; }
      const [head, , ...body] = rows;
      const hasHead = rows[1]?.every((cell) => /^:?-{3,}:?$/.test(cell));
      const cells = (row: string[], tag: string) => row.map((cell) => `<${tag}>${inline(cell, selfSlug)}</${tag}>`).join("");
      out.push(`<div class="legal-table"><table>${hasHead ? `<thead><tr>${cells(head, "th")}</tr></thead>` : ""}<tbody>${(hasHead ? body : rows).map((row) => `<tr>${cells(row, "td")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }
    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { quote.push(lines[i].replace(/^>\s?/, "")); i++; }
      out.push(`<blockquote>${markdownToHtml(quote.join("\n"), selfSlug)}</blockquote>`);
      continue;
    }
    const list = line.match(/^(\s*)([-*]|\d+\.)\s+/);
    if (list) {
      const ordered = /\d/.test(list[2]);
      const items: string[] = [];
      while (i < lines.length && lines[i].trim()) {
        const item = lines[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
        if (item && item[1].length === list[1].length) { items.push(item[3]); i++; continue; }
        if (item && item[1].length > list[1].length) {
          const nested: string[] = [];
          while (i < lines.length && lines[i].trim() && (lines[i].match(/^(\s*)/)![1].length > list[1].length)) { nested.push(lines[i].slice(list[1].length + 2)); i++; }
          items[items.length - 1] += `\n${nested.join("\n")}`;
          continue;
        }
        if (!item && items.length && /^\s+\S/.test(lines[i])) { items[items.length - 1] += ` ${lines[i].trim()}`; i++; continue; }
        break;
      }
      if (!items.length) {
        out.push(`<p>${inline(line.trim(), selfSlug)}</p>`);
        i++;
        continue;
      }
      const tag = ordered ? "ol" : "ul";
      out.push(`<${tag}>${items.map((item) => {
        const [first, ...rest] = item.split("\n");
        return `<li>${inline(first, selfSlug)}${rest.length ? markdownToHtml(rest.join("\n"), selfSlug) : ""}</li>`;
      }).join("")}</${tag}>`);
      continue;
    }
    const paragraph: string[] = [];
    while (i < lines.length && lines[i].trim() && !(paragraph.length && isBlockStart(lines[i]))) { paragraph.push(lines[i].trim()); i++; }
    out.push(`<p>${inline(paragraph.join(" "), selfSlug)}</p>`);
  }
  return out.join("\n");
}

export function loadLegalDocument(slug: string) {
  const doc = findLegalDocument(slug);
  if (!doc) return null;
  const markdown = stripDraftingNotes(readFileSync(join(process.cwd(), "legal-documents", doc.file), "utf8"));
  const body = markdown.replace(/^#\s+[^\n]*\n/, ""); // title is rendered by the page
  return { ...doc, html: markdownToHtml(body, doc.slug) };
}
