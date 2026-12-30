export type LegalSection = { id: string; title: string };

function plainText(html: string) {
  return html.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

/** Use the existing rendered heading IDs; never alter the legal document's wording or anchors. */
export function legalSections(html: string): LegalSection[] {
  const seen = new Set<string>();
  return [...html.matchAll(/<h2 id="([a-z0-9-]+)">([\s\S]*?)<\/h2>/g)].flatMap((match) => {
    if (seen.has(match[1])) return [];
    seen.add(match[1]);
    return [{ id: match[1], title: plainText(match[2]).replace(/^\d+\.\s*/, "") }];
  });
}

export function legalReadingMinutes(html: string) {
  const text = plainText(html);
  return Math.max(1, Math.ceil((text ? text.split(/\s+/).length : 0) / 220));
}
