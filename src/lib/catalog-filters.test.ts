import assert from "node:assert/strict";
import test from "node:test";
import { activeFilterCount, catalogSearch, catalogWhere, pageList, parseCatalogParams, showsResultsFirst } from "./catalog-filters";

test("pagination lists the first, last and neighbouring pages with gaps", () => {
  assert.deepEqual(pageList(1, 8), [1, 2, 3, "…", 8]);
  assert.deepEqual(pageList(1, 3), [1, 2, 3]);
  assert.deepEqual(pageList(5, 8), [1, "…", 4, 5, 6, "…", 8]);
  assert.deepEqual(pageList(8, 8), [1, "…", 6, 7, 8]);
  assert.deepEqual(pageList(2, 4), [1, 2, 3, 4]);
  assert.deepEqual(pageList(1, 1), [1]);
});

test("only whitelisted filter values reach the query", () => {
  const query = parseCatalogParams({ genre: "Trap", mood: "Dark", bpm: "120-140", key: "Cm", price: "lt1000", sort: "newest", q: "  night  ", page: "2" }, "BEAT");
  assert.deepEqual(query, { q: "night", genre: "Trap", mood: "Dark", bpm: "120-140", key: "Cm", price: "lt1000", collection: undefined, sort: "newest", page: 2 });
  const hostile = parseCatalogParams({ genre: "Trap'; DROP", mood: ["Dark"], bpm: "999", key: "H", price: "free", collection: "secret", sort: "qualityScore", page: "-4" }, "BEAT");
  assert.deepEqual(hostile, { q: undefined, genre: undefined, mood: undefined, bpm: undefined, key: undefined, price: undefined, collection: undefined, sort: undefined, page: 1 });
});

test("sound packs ignore beat-only filters", () => {
  const query = parseCatalogParams({ bpm: "80-100", key: "Dm", mood: "Chill" }, "SOUND_PACK");
  assert.equal(query.bpm, undefined);
  assert.equal(query.key, undefined);
  assert.equal(query.mood, "Chill");
});

test("filters become one Prisma where clause", () => {
  assert.deepEqual(catalogWhere(parseCatalogParams({ bpm: "140plus", key: "Am", price: "1000-2000", collection: "featured" }, "BEAT")), {
    beat: { bpm: { gte: 140 }, musicalKey: "Am" },
    startingPrice: { gte: 1000, lt: 2000 },
    discoveryTier: "FEATURED",
  });
  assert.deepEqual(catalogWhere(parseCatalogParams({}, "BEAT")), {});
  assert.equal((catalogWhere(parseCatalogParams({ q: "dhol" }, "BEAT")).OR as unknown[]).length, 6);
});

test("searching, filtering or paging puts results ahead of editorial sections", () => {
  assert.equal(showsResultsFirst(parseCatalogParams({}, "BEAT")), false);
  assert.equal(showsResultsFirst(parseCatalogParams({ sort: "newest" }, "BEAT")), false, "Sorting alone keeps the browse page");
  for (const params of [{ q: "night" }, { genre: "Lo-fi" }, { mood: "Chill" }, { price: "lt1000" }, { page: "2" }]) assert.equal(showsResultsFirst(parseCatalogParams(params, "BEAT")), true);
  assert.equal(activeFilterCount(parseCatalogParams({ genre: "Pop", key: "C" }, "BEAT")), 2);
});

test("links keep the other filters, reset paging on change and drop defaults", () => {
  const query = parseCatalogParams({ genre: "Trap", page: "3", sort: "popular" }, "BEAT");
  assert.equal(catalogSearch(query), "?genre=Trap&sort=popular&page=3");
  assert.equal(catalogSearch(query, { mood: "Dark" }), "?genre=Trap&mood=Dark&sort=popular");
  assert.equal(catalogSearch(query, { genre: undefined, sort: "recommended" }), "");
  assert.equal(catalogSearch(query, { page: "4" }), "?genre=Trap&sort=popular&page=4");
});
