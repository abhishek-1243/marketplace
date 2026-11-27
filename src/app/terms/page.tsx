import type { Metadata } from "next";
import LegalDocumentView from "@/components/legal/LegalDocumentView";

export const metadata: Metadata = { title: "Terms of Service" };

export default function Page() {
  return <LegalDocumentView slug="terms" />;
}
