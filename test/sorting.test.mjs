// Sorting by a key that some kinds of entry do not have (caves have no points
// and no name; guild and objective tiles have no points) puts those kinds after
// the ones that have it, in card number order. See src/search/sorting.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SORT_KEYS, compareEntries } from "../src/search/sorting.mjs";

const readJson = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const cards = readJson("src/assets/cards.json");
// As src/tiles/tiles.js joins them (it imports JSON, which Node cannot)
const tiles = readJson("src/assets/tiles.json").map((tile, index) => ({
  ...tile,
  sort_id: cards.length + index,
}));
const entries = [...cards, ...tiles];
const KINDS = ["Dragon", "Cave", "Guild", "Objective"];

const sorted = (list, sortBy, sortOrder = "asc") =>
  [...list].sort(compareEntries(sortBy, sortOrder));

// The comparison on master before this change, kept here to show that the
// sortings every kind has are unchanged.
function oldCompare(sortBy, sortOrder) {
  return (cardA, cardB) => {
    let comparison = 0;
    switch (sortBy) {
      case "name":
        if (!cardA.name || !cardB.name) {
          if (cardA.name || cardB.name) return cardA.name ? -1 : 1;
          return cardA.sort_id - cardB.sort_id;
        }
        comparison = cardA.name
          .replace(/[[\]]/g, "")
          .localeCompare(cardB.name.replace(/[[\]]/g, ""));
        break;
      case "vp":
        comparison = (cardA.VP || 0) - (cardB.VP || 0);
        break;
      default:
        comparison = cardA.sort_id - cardB.sort_id;
    }
    return sortOrder === "desc" ? -comparison : comparison;
  };
}

// What each key reads, to check the table against the data
const HAS = {
  number: (entry) => Number.isInteger(entry.sort_id),
  name: (entry) => typeof entry.name === "string" && entry.name !== "",
  vp: (entry) => typeof entry.VP === "number",
  size: (entry) => typeof entry.size === "string" && entry.size !== "",
};

test("every kind is in the data", () => {
  assert.deepEqual([...new Set(entries.map((entry) => entry.type))].sort(), [...KINDS].sort());
});

test("each sorting lists exactly the kinds whose entries have its key", () => {
  assert.deepEqual(Object.keys(SORT_KEYS).sort(), Object.keys(HAS).sort());
  for (const [sortBy, { kinds }] of Object.entries(SORT_KEYS)) {
    for (const kind of KINDS) {
      const ofKind = entries.filter((entry) => entry.type === kind);
      const having = ofKind.filter(HAS[sortBy]).length;
      if (kinds.includes(kind)) assert.equal(having, ofKind.length, `${sortBy}: every ${kind} has it`);
      else assert.equal(having, 0, `${sortBy}: no ${kind} has it`);
    }
  }
});

test("the table: points and size are the dragons' only, names are not the caves'", () => {
  assert.deepEqual(SORT_KEYS.number.kinds, KINDS);
  assert.deepEqual(SORT_KEYS.name.kinds, ["Dragon", "Guild", "Objective"]);
  assert.deepEqual(SORT_KEYS.vp.kinds, ["Dragon"]);
  assert.deepEqual(SORT_KEYS.size.kinds, ["Dragon"]);
});

for (const sortOrder of ["asc", "desc"]) {
  test(`sorting by points (${sortOrder}) lists the dragons first, then the rest by number`, () => {
    const result = sorted(entries, "vp", sortOrder);
    const dragons = result.filter((entry) => entry.type === "Dragon");
    assert.deepEqual(result.slice(0, dragons.length), dragons);
    const points = dragons.map((dragon) => dragon.VP);
    const expected = [...points].sort((a, b) => (sortOrder === "desc" ? b - a : a - b));
    assert.deepEqual(points, expected);
    const rest = result.slice(dragons.length);
    assert.deepEqual(
      rest.map((entry) => entry.sort_id),
      entries.filter((entry) => entry.type !== "Dragon").map((entry) => entry.sort_id)
    );
    assert.deepEqual([...new Set(rest.map((entry) => entry.type))], ["Cave", "Guild", "Objective"]);
  });

  test(`a small dragon for the Golden Grotto comes first by points (${sortOrder})`, () => {
    // Size Small and cave Golden Grotto: the panel keeps such dragons and every
    // cave and tile (those filters are the dragons' only).
    const list = entries.filter(
      (entry) => entry.type !== "Dragon" || (entry.size === "Small" && entry["Golden Grotto"] === "x")
    );
    const [first] = sorted(list, "vp", sortOrder);
    assert.equal(first.type, "Dragon");
    assert.equal(first.size, "Small");
    assert.equal(first["Golden Grotto"], "x");
  });

  for (const sortBy of ["number", "name"]) {
    test(`sorting by ${sortBy} (${sortOrder}) is unchanged`, () => {
      assert.deepEqual(
        sorted(entries, sortBy, sortOrder).map((entry) => entry.sort_id),
        [...entries].sort(oldCompare(sortBy, sortOrder)).map((entry) => entry.sort_id)
      );
    });
  }

  test(`sorting dragons alone by points (${sortOrder}) is unchanged`, () => {
    const dragons = entries.filter((entry) => entry.type === "Dragon");
    assert.deepEqual(
      sorted(dragons, "vp", sortOrder).map((entry) => entry.sort_id),
      [...dragons].sort(oldCompare("vp", sortOrder)).map((entry) => entry.sort_id)
    );
  });
}

test("an unknown sorting sorts by number", () => {
  assert.deepEqual(sorted(entries, "colour"), sorted(entries, "number"));
});
