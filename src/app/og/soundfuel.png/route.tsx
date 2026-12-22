import { defaultCard } from "@/lib/og-card";

// The default link-preview image (1200 × 630), built once at deploy time.
export const dynamic = "force-static";

export function GET() {
  return defaultCard();
}
