// A text search shows every entry that holds the text. The index
// (src/search/textSearch.mjs) hands back a hundred matches for each field
// unless it is asked for more, so a short or common text used to show a part
// of what matches, with nothing on the page to say so. First the rule, on
// made-up entries; then the site's own entries. The search of a language
// other than English is the same function over that language's texts
// (src/search/catalogue.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { textSearch } from "../src/search/textSearch.mjs";
import { forTextIndex } from "../src/printings/printings.mjs";

const url = (path) => new URL(`../${path}`, import.meta.url);
const readJson = (path) => JSON.parse(readFileSync(url(path), "utf8"));

// What the index gave of a field when it was asked for no number.
const HUNDRED = 100;

// The words of a text as the index cuts them: in small letters, cut at every
// space and every sign. With `tokenize: "full"` a word is found by any run of
// letters inside it, so an entry holds a text of one word when that text
// stands inside a word of its name, its ability or its number.
const FIELDS = ["name", "ability", "number"];
const wordsOf = (text) => String(text ?? "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const holds = (entry, text) =>
  FIELDS.some((field) => wordsOf(forTextIndex(entry)[field]).some((word) => word.includes(text)));

const byId = (a, b) => String(a).localeCompare(String(b));

test("of 150 entries that all hold one word, the search gives 150", () => {
  const drakes = Array.from({ length: 150 }, (_, index) => ({
    id: index,
    sort_id: index,
    number: 200 + index,
    name: `Lantern Drake ${index}`,
    ability: index % 2 ? "Gain 1 pearl for each kettle." : "Lay 1 pearl on each kettle.",
  }));
  const search = textSearch(drakes);
  const all = drakes.map((drake) => drake.id);
  // By a word of the name, by a word of the ability, by a part of a word,
  // and by two words together.
  for (const text of ["lantern", "kettle", "ett", "pearl kettle"])
    assert.deepEqual(search(text).sort((a, b) => a - b), all, text);
  // Each entry once, though its name and its ability both hold the text.
  assert.equal(search("e").length, 150);
  // And no more than hold it: every second one gains, and two words are
  // found together in one text, here the name.
  assert.equal(search("gain").length, 75);
  assert.deepEqual(search("7 drake").sort((a, b) => a - b), all.filter((id) => String(id).includes("7")));
});

// As src/tiles/tiles.js joins them (it imports JSON, which Node cannot).
const cards = readJson("src/assets/cards.json");
const tiles = readJson("src/assets/tiles.json").map((tile, index) => ({
  ...tile,
  ability: [...(tile.rows || []).map((row) => row.text), ...(tile.note ? [tile.note] : [])].join(" "),
  sort_id: cards.length + index,
}));
const entries = [...cards, ...tiles];

test("a short text and a common word show every entry of the site that holds them", () => {
  const search = textSearch(entries);
  for (const text of ["e", "gain", "dragon"]) {
    const holding = entries.filter((entry) => holds(entry, text)).map((entry) => entry.id);
    // More than the index gave unasked, or this test would hold nothing.
    assert.ok(holding.length > HUNDRED, `"${text}" stands in ${holding.length} entries; take a text that stands in more than ${HUNDRED}`);
    const found = search(text);
    console.log(`"${text}": ${found.length} of the ${holding.length} entries that hold it`);
    assert.equal(new Set(found).size, found.length, `"${text}": an entry is listed twice`);
    assert.deepEqual([...found].sort(byId), [...holding].sort(byId), `"${text}"`);
  }
});
