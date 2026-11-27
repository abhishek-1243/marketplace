import assert from "node:assert/strict";
import test from "node:test";
import { safeReturnPath, withNext } from "./return-path";

test("return paths stay on Soundfuel and never loop through sign-in", () => {
  assert.equal(safeReturnPath("/beats/abc?x=1#play"), "/beats/abc?x=1#play");
  assert.equal(safeReturnPath("/punjab-drums"), "/punjab-drums");
  for (const value of [null, "", "https://evil.example/", "//evil.example", "/\\evil.example", "javascript:alert(1)", "beats", "/login", "/onboarding?role=PRODUCER", "/register/x"]) {
    assert.equal(safeReturnPath(value), null, String(value));
  }
});

test("next is appended only when it is safe", () => {
  assert.equal(withNext("/login", "/beats/abc"), "/login?next=%2Fbeats%2Fabc");
  assert.equal(withNext("/onboarding?role=ARTIST", "/beats"), "/onboarding?role=ARTIST&next=%2Fbeats");
  assert.equal(withNext("/login", "https://evil.example"), "/login");
});
