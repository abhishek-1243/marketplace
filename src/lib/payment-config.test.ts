import assert from "node:assert/strict";
import test from "node:test";
import { canUseCommerce, paymentEnvSchema } from "./payment-config";

const sandboxKeys = { CASHFREE_CLIENT_ID: "TEST1234567890abcdef", CASHFREE_CLIENT_SECRET: "cfsk_ma_test_example" };
const liveKeys = { CASHFREE_ENVIRONMENT: "production", CASHFREE_CLIENT_ID: "1234567890abcdef", CASHFREE_CLIENT_SECRET: "cfsk_ma_prod_example" };
const sandbox = { ...sandboxKeys, CASHFREE_SANDBOX_CHECKOUT: "true", CASHFREE_SANDBOX_TESTERS: "artist@test.dev, Producer@Test.dev" };

test("payments stay off by default even with credentials present", () => {
  assert.equal(paymentEnvSchema.parse({}).COMMERCE_MODE, "off");
  assert.equal(paymentEnvSchema.parse(sandboxKeys).COMMERCE_MODE, "off");
  assert.equal(paymentEnvSchema.parse(liveKeys).PAYMENTS_ENABLED, false);
});

test("live commerce requires both public switches, production keys and the production environment", () => {
  const both = { PAYMENTS_ENABLED: "true", COMMERCE_LAUNCH_APPROVED: "true" };
  assert.equal(paymentEnvSchema.safeParse(both).success, false, "Keys are required");
  assert.equal(paymentEnvSchema.safeParse({ ...both, ...sandboxKeys }).success, false, "Sandbox keys and environment are refused for live");
  assert.equal(paymentEnvSchema.safeParse({ ...both, ...liveKeys, CASHFREE_ENVIRONMENT: "sandbox" }).success, false);
  for (const key of ["CASHFREE_CLIENT_ID", "CASHFREE_CLIENT_SECRET"]) assert.equal(paymentEnvSchema.safeParse({ ...both, ...liveKeys, [key]: " " }).success, false);
  const live = paymentEnvSchema.parse({ ...both, ...liveKeys });
  assert.equal(live.PAYMENTS_ENABLED, true);
  assert.equal(live.COMMERCE_MODE, "live");
});

test("either public switch alone cannot enable commerce", () => {
  for (const input of [{ ...liveKeys, PAYMENTS_ENABLED: "true" }, { ...liveKeys, COMMERCE_LAUNCH_APPROVED: "true" }]) assert.equal(paymentEnvSchema.parse(input).COMMERCE_MODE, "off");
});

test("sandbox checkout is separate from the public switches and limited to listed testers", () => {
  const config = paymentEnvSchema.parse(sandbox);
  assert.equal(config.COMMERCE_MODE, "sandbox");
  assert.equal(config.PAYMENTS_ENABLED, false, "Sandbox never reports live payments");
  assert.equal(canUseCommerce(config, "artist@test.dev"), true);
  assert.equal(canUseCommerce(config, " producer@test.dev "), true, "Emails compare case-insensitively");
  assert.equal(canUseCommerce(config, "someone@else.dev"), false);
  assert.equal(canUseCommerce(config, null), false);
  assert.equal(canUseCommerce(paymentEnvSchema.parse({}), "artist@test.dev"), false);
});

test("sandbox checkout refuses production keys, a missing tester list or running alongside live payments", () => {
  assert.equal(paymentEnvSchema.safeParse({ ...sandbox, CASHFREE_CLIENT_ID: "1234567890abcdef" }).success, false);
  assert.equal(paymentEnvSchema.safeParse({ ...sandbox, CASHFREE_ENVIRONMENT: "production" }).success, false);
  assert.equal(paymentEnvSchema.safeParse({ ...sandbox, CASHFREE_SANDBOX_TESTERS: " , " }).success, false);
  assert.equal(paymentEnvSchema.safeParse({ ...sandbox, PAYMENTS_ENABLED: "true", COMMERCE_LAUNCH_APPROVED: "true" }).success, false);
});

test("invalid switch values fail validation instead of enabling payments", () => {
  for (const value of ["1", "yes", "FALSE", ""]) {
    assert.equal(paymentEnvSchema.safeParse({ ...liveKeys, PAYMENTS_ENABLED: value }).success, false);
    assert.equal(paymentEnvSchema.safeParse({ ...sandbox, CASHFREE_SANDBOX_CHECKOUT: value }).success, false);
  }
});
