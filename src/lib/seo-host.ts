// Host and crawl rules applied in middleware (pure, so they are unit-tested).

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "[::1]"]);
const isLocal = (host: string) => LOCAL_HOSTS.has(host.split(":")[0].toLowerCase());
// Railway's own domain keeps serving pages directly (canonical tags still point search engines at APP_URL).
const isRailway = (host: string) => host.split(":")[0].toLowerCase().endsWith(".up.railway.app");

/**
 * Where a page request on a non-canonical host should go: the same path and query on APP_URL's origin. Returns null
 * when no redirect applies. Only page requests (GET/HEAD) move; API routes (health checks, payment webhooks, uploads),
 * Next.js assets, the Railway domain and local development are never redirected.
 */
export function canonicalHostRedirect(input: { method: string; host: string | null; proto?: string | null; pathname: string; search: string; appUrl?: string }) {
  if (!input.appUrl || !input.host || (input.method !== "GET" && input.method !== "HEAD")) return null;
  if (input.pathname.startsWith("/api/") || input.pathname.startsWith("/_next/")) return null;
  let canonical: URL;
  try { canonical = new URL(input.appUrl); } catch { return null; }
  if (isLocal(canonical.host) || isLocal(input.host) || isRailway(input.host)) return null;
  const sameHost = input.host.toLowerCase() === canonical.host.toLowerCase();
  const sameProto = !input.proto || `${input.proto.split(",")[0].trim().toLowerCase()}:` === canonical.protocol;
  if (sameHost && sameProto) return null;
  return `${canonical.origin}${input.pathname}${input.search}`;
}
