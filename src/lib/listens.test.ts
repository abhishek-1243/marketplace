import assert from "node:assert/strict";
import test from "node:test";
import { addListened, qualifiesAsListen } from "./listen-policy";
import { listenDay, listenerKey, listenRetentionCutoff } from "./listens";

test("a listen needs 10 seconds of playback, or half of a short preview", () => {
  assert.equal(qualifiesAsListen(9.9, 90), false);
  assert.equal(qualifiesAsListen(10, 90), true);
  assert.equal(qualifiesAsListen(6.9, 14), false, "Half of a 14 s preview is 7 s");
  assert.equal(qualifiesAsListen(7, 14), true);
  assert.equal(qualifiesAsListen(4, 6), false, "Never fewer than 5 seconds");
  assert.equal(qualifiesAsListen(9, 0), false, "Unknown duration falls back to 10 s");
  assert.equal(qualifiesAsListen(10, 0), true);
});

test("only real playback adds up; seeking forward or back does not", () => {
  let listened = 0, last = 0;
  for (const time of [0.25, 0.5, 0.75, 1, 25, 25.25, 10, 10.25]) { listened = addListened(listened, last, time); last = time; }
  assert.equal(listened, 1.5);
  assert.equal(qualifiesAsListen(listened, 60), false, "Seeking ahead is not a listen");
});

test("listener keys use the account, or a hash that hides the guest's IP and browser", () => {
  assert.equal(listenerKey({ userId: "user_1", ip: "1.2.3.4" }, "secret"), "u:user_1");
  const guest = listenerKey({ ip: "203.0.113.9", userAgent: "Mozilla/5.0" }, "secret");
  assert.match(guest, /^g:[\w-]{32}$/);
  assert.doesNotMatch(guest, /203|Mozilla/);
  assert.equal(listenerKey({ ip: "203.0.113.9", userAgent: "Mozilla/5.0" }, "secret"), guest, "Stable for the same guest");
  assert.notEqual(listenerKey({ ip: "203.0.113.10", userAgent: "Mozilla/5.0" }, "secret"), guest);
  assert.notEqual(listenerKey({ ip: "203.0.113.9", userAgent: "Mozilla/5.0" }, "other"), guest, "Depends on the server secret");
});

test("listens are bucketed by UTC day and kept for three days", () => {
  const now = new Date("2026-12-15T23:30:00+05:30");
  assert.equal(listenDay(now).toISOString(), "2026-12-15T00:00:00.000Z");
  assert.equal(listenRetentionCutoff(now).toISOString(), "2026-12-12T00:00:00.000Z");
});
