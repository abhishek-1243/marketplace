import type { Metadata } from "next";
import LegalDocumentView from "@/components/legal/LegalDocumentView";
import { LEGAL_DOCUMENTS } from "@/lib/legal-documents";
import { pageMetadata } from "@/lib/seo";
import { legalPageSeo } from "@/lib/seo-pages";

export const dynamicParams = false;
export const generateStaticParams = () => LEGAL_DOCUMENTS.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return pageMetadata(legalPageSeo((await params).slug));
}

export default async function LegalDocumentPage({ params }: { params: Promise<{ slug: string }> }) {
  return <LegalDocumentView slug={(await params).slug} />;
}
