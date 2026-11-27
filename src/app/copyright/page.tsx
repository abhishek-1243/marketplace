import type { Metadata } from "next";
import LegalDocumentView from "@/components/legal/LegalDocumentView";

export const metadata: Metadata = { title: "Copyright and Takedown Policy" };

export default function Page() {
  return <LegalDocumentView slug="copyright" />;
}
