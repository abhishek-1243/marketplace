import { permanentRedirect } from "next/navigation";
import { catalogHref } from "@/lib/listing-kind";

// Preserve incoming searches, but never render a mixed catalog. A real permanent redirect (no loading.tsx: streaming
// would send a 200 page with the redirect inside it, which search engines file as a duplicate or soft 404).
export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (key !== "kind" && typeof value === "string") params.set(key, value);
  }
  const suffix = params.size ? `?${params}` : "";
  permanentRedirect(`${catalogHref(typeof filters.kind === "string" ? filters.kind : undefined)}${suffix}`);
}
