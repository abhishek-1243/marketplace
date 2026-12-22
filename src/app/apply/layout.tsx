import type { Metadata } from "next";

import { pageMetadata } from "@/lib/seo";
import { STATIC_PAGES } from "@/lib/seo-pages";

export const metadata: Metadata = pageMetadata(STATIC_PAGES.apply);

export default function ApplyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
