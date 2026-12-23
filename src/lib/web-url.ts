export function isHttpUrl(value: string) {
  try { return ["https:", "http:"].includes(new URL(value).protocol); }
  catch { return false; }
}

/**
 * True for an HTTPS URL on the platform's media CDN. Images shown to other visitors must come from there: an
 * arbitrary host would learn every visitor's IP address and could swap the image at will.
 */
export function isPlatformMediaUrl(value: string, cdnBase: string | undefined | null) {
  if (!cdnBase) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.host === new URL(cdnBase).host;
  } catch {
    return false;
  }
}
