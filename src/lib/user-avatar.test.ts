import assert from "node:assert/strict";
import test from "node:test";
import { avatarSeed, generatedAvatar } from "./user-avatar";

test("the header and storefront draw the same avatar for a username", () => {
  assert.equal(avatarSeed({ username: "Shunya", id: "user-1" }), "shunya");
  assert.equal(generatedAvatar(avatarSeed({ username: "shunya" })), generatedAvatar(avatarSeed({ username: "Shunya " })));
});

test("different users get different avatars, and accounts without a username still get one", () => {
  assert.notEqual(generatedAvatar("shunya"), generatedAvatar("kavya"));
  assert.equal(avatarSeed({ username: null, id: "ck-user-1" }), "ck-user-1");
  assert.match(generatedAvatar(avatarSeed({ id: "ck-user-1" })), /^data:image\/svg\+xml,/);
});
