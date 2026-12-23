// Identify an uploaded image from its leading bytes rather than trusting the client-declared type.
export function detectImageType(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  const starts = (signature: number[], offset = 0) => signature.every((byte, index) => bytes[offset + index] === byte);
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

// A small file can declare a huge canvas; covers are decoded server-side for OG cards, so bound the decoded size.
export const MAX_IMAGE_SIDE = 6000;
export const MAX_IMAGE_PIXELS = 16_000_000;

/** Reads the pixel dimensions from a JPEG, PNG or WebP header without decoding the image. */
export function imageDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  const u16be = (at: number) => (bytes[at] << 8) | bytes[at + 1];
  const u24le = (at: number) => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
  const tag = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  const type = detectImageType(bytes);
  if (type === "image/png") {
    if (bytes.length < 24 || tag(12) !== "IHDR") return null;
    return { width: ((u16be(16) << 16) | u16be(18)) >>> 0, height: ((u16be(20) << 16) | u16be(22)) >>> 0 };
  }
  if (type === "image/webp") {
    if (bytes.length < 30) return null;
    const chunk = tag(12);
    if (chunk === "VP8X") return { width: 1 + u24le(24), height: 1 + u24le(27) };
    if (chunk === "VP8L") return { width: 1 + (((bytes[22] & 0x3f) << 8) | bytes[21]), height: 1 + (((bytes[24] & 0x0f) << 10) | (bytes[23] << 2) | ((bytes[22] & 0xc0) >> 6)) };
    if (chunk === "VP8 ") return { width: (bytes[26] | (bytes[27] << 8)) & 0x3fff, height: (bytes[28] | (bytes[29] << 8)) & 0x3fff };
    return null;
  }
  if (type === "image/jpeg") {
    let at = 2;
    while (at + 9 < bytes.length) {
      if (bytes[at] !== 0xff) return null;
      const marker = bytes[at + 1];
      if (marker === 0xff) { at += 1; continue; }
      // Start-of-frame markers carry the dimensions; C4 (DHT), C8 (JPG) and CC (DAC) share the range but do not.
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { width: u16be(at + 7), height: u16be(at + 5) };
      if (marker === 0xd9 || marker === 0xda) return null;
      at += (marker >= 0xd0 && marker <= 0xd8) || marker === 0x01 ? 2 : 2 + u16be(at + 2);
    }
  }
  return null;
}

export function withinImageLimits(size: { width: number; height: number } | null) {
  return !!size && size.width > 0 && size.height > 0 && size.width <= MAX_IMAGE_SIDE && size.height <= MAX_IMAGE_SIDE && size.width * size.height <= MAX_IMAGE_PIXELS;
}
