import assert from "node:assert/strict";
import test from "node:test";
import { calculateCommission, slugify } from "./utils";

test("commission is fifteen percent with no cap", () => {
  const saved = process.env.PLATFORM_COMMISSION_BPS;
  delete process.env.PLATFORM_COMMISSION_BPS;
  try {
    assert.deepEqual(calculateCommission(2_999), { commission: 450, producerAmount: 2_549 }, "15% by default");
    assert.deepEqual(calculateCommission(100_000), { commission: 15_000, producerAmount: 85_000 }, "No cap on large exclusives");
    assert.deepEqual(calculateCommission(1_00_00_000), { commission: 15_00_000, producerAmount: 85_00_000 });
    assert.deepEqual(calculateCommission(999, 1_000), { commission: 100, producerAmount: 899 }, "The rate stays configurable");
  } finally {
    if (saved !== undefined) process.env.PLATFORM_COMMISSION_BPS = saved;
  }
});

test("slugify produces stable URL segments", () => {
  assert.equal(slugify("  Bombay Nights!  "), "bombay-nights");
});
