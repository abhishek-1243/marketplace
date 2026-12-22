import { jsonLdString } from "@/lib/seo";

/** Server-rendered JSON-LD. Escaped so user text (titles, bios) cannot close the script element. */
export default function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />;
}
