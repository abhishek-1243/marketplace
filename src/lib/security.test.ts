import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { detectImageType, imageDimensions, withinImageLimits } from "./image-type";
import { listingMetadataSchema } from "./listing-metadata";
import { profileSchema } from "./profile-schema";
import { rateLimit } from "./rate-limit";
import { clientIp, isSameOrigin, readJson, readText } from "./request";
import { isPlatformMediaUrl } from "./web-url";

test("origin check rejects cross-site requests with or without an Origin header", () => {
  const app = "https://soundfuel.in";
  assert.equal(isSameOrigin(new Headers({ origin: "https://soundfuel.in" }), app), true);
  assert.equal(isSameOrigin(new Headers({ origin: "https://evil.example" }), app), false);
  assert.equal(isSameOrigin(new Headers({ origin: "null" }), app), false);
  assert.equal(isSameOrigin(new Headers({ "sec-fetch-site": "cross-site" }), app), false);
  assert.equal(isSameOrigin(new Headers({ "sec-fetch-site": "same-site" }), app), false);
  assert.equal(isSameOrigin(new Headers({ "sec-fetch-site": "same-origin" }), app), true);
  assert.equal(isSameOrigin(new Headers({ "sec-fetch-site": "none" }), app), true);
  assert.equal(isSameOrigin(new Headers(), app), false);
});

test("the client address comes from the edge, never from a client-supplied forwarding entry", () => {
  assert.equal(clientIp(new Headers({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "1.2.3.4" })), "203.0.113.7");
  assert.equal(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 198.51.100.9" })), "198.51.100.9", "A spoofed first hop is ignored");
  assert.equal(clientIp(new Headers({ "x-forwarded-for": "198.51.100.9" })), "198.51.100.9");
  assert.equal(clientIp(new Headers({ "x-forwarded-for": " , " })), null);
  assert.equal(clientIp(new Headers()), null);
});

test("request bodies are read only up to the byte limit", async () => {
  const post = (body: string, headers: Record<string, string> = {}) => new Request("https://soundfuel.in/api", { method: "POST", body, headers });
  assert.deepEqual(await readJson(post('{"a":1}')), { a: 1 });
  assert.equal(await readJson(post("not json")), null);
  assert.equal(await readJson(post(JSON.stringify({ a: "x".repeat(100) }), {}), 50), null);
  assert.equal(await readText(post("small", { "content-length": "999999" }), 100), null);
  assert.equal(await readText(post("x".repeat(101)), 100), null);
  assert.equal(await readText(post("x".repeat(100)), 100), "x".repeat(100));
});

test("profile links cannot use executable schemes and social handles cannot escape their URL", () => {
  for (const field of ["profileImage", "banner", "otherLinks"]) {
    assert.equal(profileSchema.safeParse({ [field]: "javascript:alert(1)" }).success, false, field);
    assert.equal(profileSchema.safeParse({ [field]: "data:image/svg+xml,<svg onload=alert(1)>" }).success, false, field);
    assert.equal(profileSchema.safeParse({ [field]: "https://media.example.com/a.png" }).success, true, field);
    assert.equal(profileSchema.safeParse({ [field]: "" }).success, true, field);
  }
  assert.deepEqual(profileSchema.parse({ instagram: "@punjab.drums" }), { instagram: "punjab.drums" });
  for (const handle of ["../../evil", "a/b", "x?y=1", "a b", "#frag"]) assert.equal(profileSchema.safeParse({ youtube: handle }).success, false, handle);
});

test("profile media shown to visitors must be served from the platform CDN", () => {
  const cdn = "https://media.soundfuel.in";
  assert.equal(isPlatformMediaUrl("https://media.soundfuel.in/profile/u1/a.png", cdn), true);
  for (const url of ["https://tracker.example/pixel.png", "http://media.soundfuel.in/profile/a.png", "https://media.soundfuel.in.evil.example/a.png", "//media.soundfuel.in/a.png", "not a url"]) {
    assert.equal(isPlatformMediaUrl(url, cdn), false, url);
  }
  assert.equal(isPlatformMediaUrl("https://media.soundfuel.in/a.png", undefined), false, "No CDN configured means no external media");
});

test("names and titles are stored as single lines", () => {
  assert.equal(profileSchema.parse({ displayName: "KBR\r\nLicensor: X", legalName: "Kabir\u2028Singh\t" }).displayName, "KBR Licensor: X");
  assert.equal(profileSchema.parse({ legalName: "Kabir\u2028Singh\t" }).legalName, "Kabir Singh");
  assert.equal(profileSchema.safeParse({ displayName: " \n " }).success, false, "Cleaning happens before the length check");
  assert.equal(listingMetadataSchema.parse({ title: "Rise\n\u202EFake", instruments: "Drums", tags: ["a"] }).title, "Rise Fake");
});

test("image uploads are identified by content, not declared type", () => {
  assert.equal(detectImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(detectImageType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "image/png");
  assert.equal(detectImageType(new Uint8Array(Buffer.from("RIFF\0\0\0\0WEBPVP8 "))), "image/webp");
  assert.equal(detectImageType(new Uint8Array(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'>"))), null);
  assert.equal(detectImageType(new Uint8Array(Buffer.from("<html><script>alert(1)</script>"))), null);
  assert.equal(detectImageType(new Uint8Array()), null);
});

test("image dimensions are read from headers and oversized canvases are rejected", () => {
  assert.deepEqual(imageDimensions(readFileSync("public/images/beat-cover.jpg")), { width: 680, height: 680 });
  assert.deepEqual(imageDimensions(readFileSync("public/images/soundfuel-tabla-studio.webp")), { width: 1536, height: 1024 });
  assert.deepEqual(imageDimensions(readFileSync("public/icons/soundfuel-48.png")), { width: 48, height: 48 });
  const png = (width: number, height: number) => {
    const bytes = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).copy(bytes);
    bytes.write("IHDR", 12, "latin1");
    bytes.writeUInt32BE(width, 16);
    bytes.writeUInt32BE(height, 20);
    return bytes;
  };
  assert.equal(withinImageLimits(imageDimensions(png(3000, 3000))), true);
  assert.equal(withinImageLimits(imageDimensions(png(12000, 12000))), false, "Decompression bomb");
  assert.equal(withinImageLimits(imageDimensions(png(6000, 3000))), false, "Over the total pixel budget");
  assert.equal(withinImageLimits(imageDimensions(png(0, 10))), false);
  assert.equal(withinImageLimits(imageDimensions(Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]))), false, "No frame header");
  const vp8x = Buffer.alloc(30);
  vp8x.write("RIFF", 0, "latin1"); vp8x.write("WEBPVP8X", 8, "latin1");
  vp8x.writeUIntLE(16383, 24, 3); vp8x.writeUIntLE(16383, 27, 3);
  assert.deepEqual(imageDimensions(vp8x), { width: 16384, height: 16384 });
  assert.equal(withinImageLimits(imageDimensions(vp8x)), false);
});

test("rate limiter blocks after the limit and resets after the window", () => {
  const key = `test:${Math.random()}`;
  for (let i = 0; i < 3; i++) assert.equal(rateLimit(key, 3, 1000, 0).allowed, true);
  const blocked = rateLimit(key, 3, 1000, 500);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 1);
  assert.equal(rateLimit(key, 3, 1000, 1000).allowed, true);
});
