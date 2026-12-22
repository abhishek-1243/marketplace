import type { Metadata } from "next";
import LegalDocumentView from "@/components/legal/LegalDocumentView";
import { pageMetadata } from "@/lib/seo";
import { legalPageSeo } from "@/lib/seo-pages";

export const metadata: Metadata = pageMetadata(legalPageSeo("delivery"));

export default function Page() {
  return <LegalDocumentView slug="delivery" />;
}
