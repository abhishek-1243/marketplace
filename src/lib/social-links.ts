// Official Soundfuel social accounts, from SEO_SAME_AS (comma-separated https URLs). One list feeds both the footer icons
// and the homepage's Organization.sameAs structured data, so they never disagree.

export const SOCIAL_NETWORKS = [
  { id: "instagram", label: "Instagram", hosts: ["instagram.com"] },
  { id: "facebook", label: "Facebook", hosts: ["facebook.com", "fb.com"] },
  { id: "reddit", label: "Reddit", hosts: ["reddit.com"] },
  { id: "x", label: "X", hosts: ["x.com", "twitter.com"] },
] as const;

export type SocialNetworkId = (typeof SOCIAL_NETWORKS)[number]["id"];
export type SocialLink = { id: SocialNetworkId; label: string; url: string };

/** Every valid https profile URL in the list, in the order given (for structured data). */
export function officialProfileUrls(raw: string | undefined) {
  return (raw ?? "").split(",").map((url) => url.trim()).filter((url) => {
    try { return /^https:\/\/[^\s]+$/.test(url) && Boolean(new URL(url).hostname); } catch { return false; }
  });
}

/** The footer's icon links: the first URL for each supported network, always in Instagram, Facebook, Reddit, X order. */
export function footerSocialLinks(raw: string | undefined): SocialLink[] {
  const urls = officialProfileUrls(raw);
  return SOCIAL_NETWORKS.flatMap((network) => {
    const url = urls.find((candidate) => {
      const host = new URL(candidate).hostname.toLowerCase();
      return network.hosts.some((domain) => host === domain || host.endsWith(`.${domain}`));
    });
    return url ? [{ id: network.id, label: network.label, url }] : [];
  });
}
