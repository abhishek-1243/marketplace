import { strict as assert } from "node:assert";
import { test } from "node:test";
import { createSavedSoundsStore } from "./saved-sounds";

test("bookmarks hydrate once and use an explicit saved value when toggled", async () => {
  const writes: unknown[] = [];
  let reads = 0;
  const store = createSavedSoundsStore(async (_url, options) => {
    if (options?.method !== "POST") { reads++; return Response.json({ listingIds: ["beat"] }); }
    const body = JSON.parse(String(options.body)); writes.push(body);
    return Response.json({ favorited: body.saved });
  });
  await Promise.all([store.getState().load("user"), store.getState().load("user")]);
  assert.equal(reads, 1);
  assert.equal(store.getState().ids.beat, true);
  await store.getState().toggle("user", "beat");
  assert.equal(store.getState().ids.beat, false);
  assert.deepEqual(writes, [{ listingId: "beat", saved: false }]);
  assert.equal(store.getState().busy.beat, false);
});

test("failed saves roll back optimistic state and release the button", async () => {
  const store = createSavedSoundsStore(async (_url, options) => options?.method === "POST"
    ? Response.json({ error: "Try again" }, { status: 503 })
    : Response.json({ listingIds: [] }));
  await assert.rejects(store.getState().toggle("user", "beat"), /Try again/);
  assert.equal(store.getState().ids.beat, false);
  assert.equal(store.getState().busy.beat, false);
});

test("a late response from the previous account cannot replace current bookmarks", async () => {
  let finish!: (response: Response) => void;
  let reads = 0;
  const store = createSavedSoundsStore(async () => ++reads === 1
    ? new Promise<Response>((resolve) => { finish = resolve; })
    : Response.json({ listingIds: ["second-beat"] }));
  const first = store.getState().load("first-user");
  await store.getState().load("second-user");
  finish(Response.json({ listingIds: ["first-beat"] }));
  await first;
  assert.deepEqual(store.getState().ids, { "second-beat": true });
});

test("concurrent bookmark clicks share one mutation", async () => {
  let writes = 0;
  const store = createSavedSoundsStore(async (_url, options) => {
    if (options?.method !== "POST") return Response.json({ listingIds: [] });
    writes++;
    return Response.json({ favorited: true });
  });
  await Promise.all([store.getState().toggle("user", "beat"), store.getState().toggle("user", "beat")]);
  assert.equal(writes, 1);
  assert.equal(store.getState().ids.beat, true);
});
