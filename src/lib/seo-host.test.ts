import assert from "node:assert/strict";
import test from "node:test";
import { canonicalHostRedirect } from "./seo-host";

const appUrl = "https://soundfuel.in";
const page = { method: "GET", pathname: "/beats", search: "?page=2", appUrl };

test("pages on other hosts move to the canonical origin, keeping path and query", () => {
  for (const host of ["www.soundfuel.in", "SOUNDFUEL.IN.evil.example", "up.railway.app.evil.example"]) {
    assert.equal(canonicalHostRedirect({ ...page, host }), "https://soundfuel.in/beats?page=2", host);
  }
  assert.equal(canonicalHostRedirect({ ...page, host: "soundfuel.in", proto: "http" }), "https://soundfuel.in/beats?page=2", "HTTP moves to HTTPS");
  assert.equal(canonicalHostRedirect({ ...page, method: "HEAD", host: "www.soundfuel.in" }), "https://soundfuel.in/beats?page=2");
});

test("the canonical host, APIs, assets, writes and local development are left alone", () => {
  assert.equal(canonicalHostRedirect({ ...page, host: "soundfuel.in", proto: "https" }), null);
  assert.equal(canonicalHostRedirect({ ...page, host: "Soundfuel.in" }), null, "Host comparison is case-insensitive");
  assert.equal(canonicalHostRedirect({ ...page, host: "soundfuel.in", proto: "https,http" }), null, "First forwarded proto wins");
  for (const pathname of ["/api/ready", "/api/webhooks/cashfree", "/_next/static/chunk.js"]) {
    assert.equal(canonicalHostRedirect({ ...page, pathname, host: "marketplace-production-60f3.up.railway.app" }), null, pathname);
  }
  for (const host of ["marketplace-production-60f3.up.railway.app", "Marketplace-Production-60f3.UP.RAILWAY.APP:443"]) {
    assert.equal(canonicalHostRedirect({ ...page, host }), null, host);
    assert.equal(canonicalHostRedirect({ ...page, host, proto: "http" }), null, `${host} over HTTP`);
  }
  assert.equal(canonicalHostRedirect({ ...page, method: "POST", host: "www.soundfuel.in" }), null);
  assert.equal(canonicalHostRedirect({ ...page, host: "localhost:3000" }), null);
  assert.equal(canonicalHostRedirect({ ...page, host: "soundfuel.in", appUrl: "http://localhost:3000" }), null, "Local builds never redirect");
  assert.equal(canonicalHostRedirect({ ...page, host: "x.example", appUrl: undefined }), null);
  assert.equal(canonicalHostRedirect({ ...page, host: "x.example", appUrl: "not a url" }), null);
});
