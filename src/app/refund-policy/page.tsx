import type { Metadata } from "next";
import LegalDocumentView from "@/components/legal/LegalDocumentView";

export const metadata: Metadata = { title: "Refund and Cancellation Policy" };

export default function Page() {
  return <LegalDocumentView slug="refunds" />;
}
