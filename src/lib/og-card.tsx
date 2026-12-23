import "server-only";
import { readFile } from "node:fs/promises";
import { join, normalize } from "node:path";
import { ImageResponse } from "next/og";
import { OG_IMAGE_SIZE } from "@/lib/seo";

// 1200 × 630 link-preview cards (SEO plan, section 5). Rendered with Next's ImageResponse; artwork is embedded only
// when it is a JPEG or PNG from this site or our media CDN, so previews never depend on arbitrary hosts.

const MARK_PATH = "M71 148V108A11 11 0 0 0 49 108V148A11 11 0 0 0 71 148ZM109 176V80A11 11 0 0 0 87 80V176A11 11 0 0 0 109 176ZM185 160V112A11 11 0 0 0 163 112V160A11 11 0 0 0 185 160ZM125 196V104C125 84 134 70 140 56C144 46 144 36 139 26C156 38 164 56 161 76C159 88 147 94 147 108V196A11 11 0 0 1 125 196Z";
const ORANGE = "#FF5E1F";
const INK = "#120f0d";
const MAX_ART_BYTES = 4 * 1024 * 1024;
// PNG size grows with the photo's area: a detailed cover at 420 px made 426 KB cards, at 320 px about 263 KB.
// WhatsApp drops previews over roughly 300 KB, so keep the artwork at this size.
const ART_SIDE = 320;

const truncate = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`);

function mimeOf(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  return null;
}

/** Loads cover art as a data URL, or null for unsupported formats (WebP, SVG, AVIF) or untrusted hosts. */
export async function loadArtwork(src: string | null | undefined): Promise<string | null> {
  if (!src) return null;
  try {
    let bytes: Uint8Array;
    if (src.startsWith("/")) {
      const publicDir = join(process.cwd(), "public");
      const file = normalize(join(publicDir, decodeURIComponent(src.split("?")[0])));
      if (!file.startsWith(publicDir)) return null;
      bytes = new Uint8Array(await readFile(file));
    } else {
      const url = new URL(src);
      const cdn = process.env.AWS_CLOUDFRONT_URL ? new URL(process.env.AWS_CLOUDFRONT_URL).host : null;
      if (url.protocol !== "https:" || !cdn || url.host !== cdn) return null;
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!response.ok || Number(response.headers.get("content-length") ?? 0) > MAX_ART_BYTES) return null;
      bytes = new Uint8Array(await response.arrayBuffer());
    }
    if (bytes.byteLength > MAX_ART_BYTES) return null;
    const mime = mimeOf(bytes);
    return mime ? `data:${mime};base64,${Buffer.from(bytes).toString("base64")}` : null;
  } catch {
    return null;
  }
}

function Brand({ size = 44 }: { size?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.25 }}>
      <svg width={size * 0.75} height={size} viewBox="49 26 136 181"><path fill={ORANGE} d={MARK_PATH} /></svg>
      <span style={{ fontSize: size, fontWeight: 700, color: "#ffffff", letterSpacing: -1.5 }}>soundfuel</span>
    </div>
  );
}

export type CardInput = {
  kicker: string;
  title: string;
  subtitle?: string;
  artwork?: string | null;
  /** Round artwork for producer avatars. */
  round?: boolean;
};

export function renderCard({ kicker, title, subtitle, artwork, round = false }: CardInput, cacheSeconds = 86_400) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: INK, color: "#ffffff", fontFamily: "sans-serif", position: "relative" }}>
        {/* Flat colour only: gradients make the PNG several times larger, and WhatsApp skips large preview images. */}
        <div style={{ position: "absolute", left: 0, bottom: 0, width: 1200, height: 10, display: "flex", background: ORANGE }} />
        <div style={{ display: "flex", flexDirection: "row", alignItems: "center", width: "100%", padding: "64px 72px", gap: 56 }}>
          {artwork ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={artwork} width={ART_SIDE} height={ART_SIDE} alt="" style={{ width: ART_SIDE, height: ART_SIDE, objectFit: "cover", borderRadius: round ? ART_SIDE / 2 : 24 }} />
          ) : null}
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, height: "100%" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
              <span style={{ fontSize: 24, color: ORANGE, textTransform: "uppercase", letterSpacing: 2 }}>{truncate(kicker, artwork ? 40 : 60)}</span>
              <span style={{ fontSize: artwork ? 62 : 76, fontWeight: 700, lineHeight: 1.08, letterSpacing: -1.5 }}>{truncate(title, artwork ? 60 : 70)}</span>
              {subtitle ? <span style={{ fontSize: 32, color: "rgba(255,255,255,0.78)", lineHeight: 1.3 }}>{truncate(subtitle, artwork ? 70 : 110)}</span> : null}
            </div>
            <Brand />
          </div>
        </div>
      </div>
    ),
    { ...OG_IMAGE_SIZE, headers: { "Cache-Control": `public, max-age=${Math.min(cacheSeconds, 3600)}, s-maxage=${cacheSeconds}, stale-while-revalidate=604800` } },
  );
}

export const defaultCard = () => renderCard({
  kicker: "Indian beats & sounds",
  title: "Indian hip-hop beats. Original Indian sounds.",
  subtitle: "Beats and instrument sample packs from approved independent producers.",
}, 604_800);
