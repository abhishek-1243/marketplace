"use client";

import { usePathname } from "next/navigation";

/** The creator studio is a workspace: it gets a one-line footer instead of the marketing footer. */
export default function FooterSwitch({ studio, children }: { studio: React.ReactNode; children: React.ReactNode }) {
  return usePathname().startsWith("/dashboard") ? studio : children;
}
