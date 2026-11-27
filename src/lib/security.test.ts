import assert from "node:assert/strict";
import test from "node:test";
import { detectImageType } from "./image-type";
import { profileSchema } from "./profile-schema";
import { rateLimit } from "./rate-limit";
import { isSameOrigin, readJson, readText } from "./request";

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

test("image uploads are identified by content, not declared type", () => {
  assert.equal(detectImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(detectImageType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "image/png");
  assert.equal(detectImageType(new Uint8Array(Buffer.from("RIFF\0\0\0\0WEBPVP8 "))), "image/webp");
  assert.equal(detectImageType(new Uint8Array(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'>"))), null);
  assert.equal(detectImageType(new Uint8Array(Buffer.from("<html><script>alert(1)</script>"))), null);
  assert.equal(detectImageType(new Uint8Array()), null);
});

test("rate limiter blocks after the limit and resets after the window", () => {
  const key = `test:${Math.random()}`;
  for (let i = 0; i < 3; i++) assert.equal(rateLimit(key, 3, 1000, 0).allowed, true);
  const blocked = rateLimit(key, 3, 1000, 500);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 1);
  assert.equal(rateLimit(key, 3, 1000, 1000).allowed, true);
});
