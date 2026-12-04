// Checks how the view (search text, filters, sorting, "Has rulings") is written
// to the address bar and read back: src/search/address.mjs. Run with
// `npm run test:data`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  GROUPS,
  SORTS,
  defaultQuery,
  fromSearchParams,
  sameButText,
  toSearchParams,
} from "../src/search/address.mjs";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const cards = read("../src/assets/cards.json");
const tiles = read("../src/assets/tiles.json");
const group = (key) => GROUPS.find((g) => g.key === key);

const roundTrip = (query) => fromSearchParams(toSearchParams(query));

test("the default view writes nothing, so the plain address stays plain", () => {
  assert.equal(toSearchParams(defaultQuery()), "");
  assert.deepEqual(fromSearchParams(""), defaultQuery());
});

test("every value of every filter survives a round trip, alone and switched", () => {
  for (const g of GROUPS) {
    for (const value of Object.keys(g.values)) {
      // Flip just this one value from its default.
      const query = defaultQuery();
      query[g.key][value] = !g.on;
      const search = toSearchParams(query);
      assert.ok(search.startsWith(`${g.param}=`), `${g.key}.${value} writes ${g.param}: ${search}`);
      assert.deepEqual(roundTrip(query), query, `${g.key}.${value}`);
    }
    // Every value off (or, for the caves, every value on).
    const query = defaultQuery();
    for (const value of Object.keys(g.values)) query[g.key][value] = !g.on;
    assert.deepEqual(roundTrip(query), query, `${g.key}, all flipped`);
  }
});

test("a filter with nothing switched on is written as an empty value", () => {
  const query = defaultQuery();
  for (const value of Object.keys(query.type)) query.type[value] = false;
  assert.equal(toSearchParams(query), "kind=");
  assert.deepEqual(fromSearchParams("?kind="), query);
});

test("the search text, sorting, order and rulings switch survive a round trip", () => {
  for (const sortBy of SORTS)
    for (const sortOrder of ["asc", "desc"])
      for (const rulings of [false, true]) {
        const query = { ...defaultQuery(), text: "tuck [Egg] & 50%", sortBy, sortOrder, rulings };
        assert.deepEqual(roundTrip(query), query, `${sortBy} ${sortOrder} ${rulings}`);
      }
});

test("a full view reads as short, plain words", () => {
  const query = defaultQuery();
  query.text = "cache";
  query.type.Cave = false;
  query.type.Guild = false;
  query.type.Objective = false;
  query.personality = { Shy: true, Playful: false, Helpful: false, Aggressive: false };
  query.cave["Golden Grotto"] = true;
  query.sortBy = "vp";
  query.sortOrder = "desc";
  query.rulings = true;
  assert.equal(
    toSearchParams(query),
    "find=cache&kind=dragon&personality=shy&cave=golden&sort=vp&order=desc&rulings=on"
  );
});

test("lists keep their commas readable, and a comma in the search text reads back", () => {
  const query = defaultQuery();
  query.type.Guild = false;
  query.type.Objective = false;
  query.text = "egg, milk";
  assert.equal(toSearchParams(query), "find=egg,+milk&kind=dragon,cave");
  assert.deepEqual(roundTrip(query), query);
});

test("broken or unknown parameters are ignored without an error", () => {
  const plain = defaultQuery();
  for (const search of [
    "?kind=wyrm", // names no kind: ignored, not read as "no kinds"
    "?size=,,,",
    "?sort=size", // the panel has no button for it
    "?sort=",
    "?order=up",
    "?rulings=maybe",
    "?utm_source=x&page=3",
    "?%E0%A4%A=1", // broken percent encoding
    "?&&&=",
    "?q",
  ])
    assert.deepEqual(fromSearchParams(search), plain, search);
});

test("unknown values next to known ones are dropped; case and spaces do not matter", () => {
  const query = fromSearchParams("?personality=Shy, wyrm ,HELPFUL");
  assert.deepEqual(query.personality, { Shy: true, Playful: false, Helpful: true, Aggressive: false });
});

test("the first of a repeated parameter wins", () => {
  assert.equal(fromSearchParams("?sort=name&sort=vp").sortBy, "name");
});

test("the filter values match the ones in the card and tile data", () => {
  const all = [...cards, ...tiles];
  const used = (field) => new Set(all.map((entry) => entry[field]).filter((v) => v != null));
  assert.deepEqual(new Set(Object.keys(group("type").values)), used("type"));
  assert.deepEqual(new Set(Object.keys(group("personality").values)), used("personality"));
  assert.deepEqual(new Set(Object.keys(group("size").values)), used("size"));
  assert.deepEqual(new Set(Object.keys(group("expansion").values)), used("expansion"));
  for (const cave of Object.keys(group("cave").values))
    assert.ok(cards.some((card) => card[cave] === "x"), cave);
});

test("parameter names and value names are unique", () => {
  const params = GROUPS.map((g) => g.param);
  assert.equal(new Set([...params, "find", "sort", "order", "rulings"]).size, params.length + 4);
  for (const g of GROUPS) {
    const names = Object.values(g.values);
    assert.equal(new Set(names).size, names.length, g.key);
    for (const name of names) assert.match(name, /^[a-z-]+$/, `${g.key}: ${name}`);
  }
});

test("only a change of the search text counts as typing", () => {
  const a = defaultQuery();
  assert.ok(sameButText(a, { ...a, text: "egg" }));
  assert.ok(!sameButText(a, { ...a, sortBy: "name" }));
  assert.ok(!sameButText(a, { ...a, rulings: true }));
  assert.ok(!sameButText(a, { ...a, type: { ...a.type, Cave: false } }));
});
