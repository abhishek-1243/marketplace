import type { Metadata } from "next";
import LegalDocumentView from "@/components/legal/LegalDocumentView";
import { findLegalDocument, LEGAL_DOCUMENTS } from "@/lib/legal-documents";

export const dynamicParams = false;
export const generateStaticParams = () => LEGAL_DOCUMENTS.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const doc = findLegalDocument((await params).slug);
  return { title: doc?.title ?? "Legal", description: doc?.summary };
}

export default async function LegalDocumentPage({ params }: { params: Promise<{ slug: string }> }) {
  return <LegalDocumentView slug={(await params).slug} />;
}
