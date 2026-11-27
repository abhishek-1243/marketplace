import type { Metadata } from "next";
import LegalDocumentView from "@/components/legal/LegalDocumentView";

export const metadata: Metadata = { title: "Digital Delivery Policy" };

export default function Page() {
  return <LegalDocumentView slug="delivery" />;
}
