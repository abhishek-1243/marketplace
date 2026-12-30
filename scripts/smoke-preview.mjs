import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const port = 3101;
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
  // Dummy credentials exercise signature rejection without provider calls or real payment credentials.
  env: { ...process.env, PAYMENTS_ENABLED: "false", COMMERCE_LAUNCH_APPROVED: "false", CASHFREE_SANDBOX_CHECKOUT: "false", CASHFREE_CLIENT_ID: "smoke-client", CASHFREE_CLIENT_SECRET: "smoke-secret" },
  stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
});
// Suppress application logs: they can contain environment-specific diagnostics.
server.stdout.resume(); server.stderr.resume();
let serverError;
server.on("error", (error) => { serverError = error; });
const request = (path, options) => fetch(`${origin}${path}`, { ...options, signal: AbortSignal.timeout(10000) });

try {
  let ready = false;
  for (let attempt = 0; attempt < 90; attempt++) {
    if (serverError) throw serverError;
    if (server.exitCode !== null) throw new Error("Preview smoke-test server exited before readiness");
    try { ready = (await request("/api/health")).ok; } catch { /* server is starting */ }
    if (ready) break;
    await delay(500);
  }
  assert.ok(ready, "Server must start within 45 seconds");
  for (const [path, method] of [
    ["/api/checkout", "POST"], ["/api/checkout/prepare", "POST"],
  ]) {
    const response = await request(path, { method, headers: { "Content-Type": "application/json" }, body: "{}" });
    assert.equal(response.status, 503, `${path} must be disabled before auth, body validation or DB mutation`);
    assert.equal((await response.json()).code, "PAYMENTS_DISABLED");
  }
  // Closing new sales must not disable existing-payment reconciliation or seller setup.
  // Same-origin metadata gets past CSRF checks; unauthenticated requests must stop before DB writes.
  for (const [path, method, status] of [
    ["/api/payments/verify", "POST", 401],
    ["/api/account-terms", "POST", 401],
    ["/api/admin/users/smoke-user/payout-account", "PATCH", 403],
    ["/api/admin/orders/smoke-order/refund", "POST", 403],
    ["/api/admin/orders/smoke-order/payout", "POST", 403],
  ]) {
    const response = await request(path, { method, headers: { "Content-Type": "application/json", "Sec-Fetch-Site": "same-origin" }, body: "{}" });
    assert.equal(response.status, status, `${path} must remain auth-protected while new payments are disabled`);
    assert.notEqual((await response.json()).code, "PAYMENTS_DISABLED");
  }
  const webhook = await request("/api/webhooks/cashfree", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  assert.equal(webhook.status, 400, "Existing-payment webhooks must reach signature verification while new sales are disabled");
  assert.equal((await webhook.json()).error, "Invalid signature");
  for (const path of ["/apply", "/register", "/contact", "/terms", "/privacy"]) {
    const response = await request(path);
    assert.equal(response.status, 200, `${path} should render`);
    assert.doesNotMatch(await response.text(), /<script[^>]+src=["'][^"']*sdk\.cashfree\.com/i);
  }
  const checkout = await request("/checkout/smoke-listing", { redirect: "manual" });
  assert.equal(checkout.status, 307);
  // The listing resolver supports both beats and sound packs; no DB lookup is needed in closed checkout.
  assert.ok(checkout.headers.get("location")?.endsWith("/sounds/smoke-listing"), `Unexpected checkout redirect: ${checkout.headers.get("location")}`);
  const terms = await request("/account-terms?returnTo=%2Fcheckout%2Fsmoke-listing", { redirect: "manual" });
  assert.equal(terms.status, 307);
  assert.ok(terms.headers.get("location")?.endsWith("/login"), "Account terms must require sign-in, not seller setup");
  const designReview = await request("/interaction-review?screen=seller");
  assert.equal(designReview.status, 404, "Local visual fixtures must never be available in production");
  const blocked = await request("/api/listings", { method: "POST", headers: { Origin: "https://untrusted.invalid", "Content-Type": "application/json" }, body: "{}" });
  assert.equal(blocked.status, 403, "Cross-origin listing writes must be rejected");
  console.log("Preview smoke checks passed: payment gates, static pages, checkout redirect and origin guard.");
} finally {
  server.kill();
}
