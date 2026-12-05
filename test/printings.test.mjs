// A card that was printed twice with other words carries both printings
// (src/printings/printings.mjs). The rules, on made-up entries: which entries
// have printings, which boxes they came in, what the expansion filter does
// with them, and that the text search finds them by either printing's words.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  boxesOf,
  forTextIndex,
  inSwitchedOnBox,
  printingsInLanguage,
  printingsOf,
  searchWords,
} from "../src/printings/printings.mjs";
import { textSearch } from "../src/search/textSearch.mjs";

const once = { id: 1, sort_id: 1, type: "Dragon", number: 1, name: "Plain Drake", expansion: "base", ability: "Gain 1 coin.", printings: null };
const twice = {
  id: 2,
  sort_id: 2,
  type: "Dragon",
  number: 2,
  name: "Reprinted Drake",
  expansion: "base",
  ability: "Gain 2 pearls for each lantern.",
  printings: [
    { expansion: "base", ability: "Gain 2 pearls for each lantern.", source: "The first box." },
    { expansion: "academy", ability: "Gain 3 pearls for each kettle.", source: "The second box." },
  ],
};
const later = { id: 3, sort_id: 3, type: "Dragon", number: 3, name: "Late Drake", expansion: "academy", ability: "Gain 1 kettle." };

test("only an entry with more than one printing has printings", () => {
  assert.equal(printingsOf(once), null);
  assert.equal(printingsOf(later), null);
  assert.equal(printingsOf({ ...twice, printings: twice.printings.slice(0, 1) }), null);
  assert.equal(printingsOf({ ...twice, printings: "both" }), null);
  assert.deepEqual(printingsOf(twice), twice.printings);
});

test("an entry came in its own box, and in the box of each printing", () => {
  assert.deepEqual(boxesOf(once), ["base"]);
  assert.deepEqual(boxesOf(later), ["academy"]);
  assert.deepEqual(boxesOf(twice), ["base", "academy"]);
});

test("the expansion filter lists a card that was printed twice under either box", () => {
  const rows = [
    [{ base: true, academy: true }, [true, true, true]],
    [{ base: true, academy: false }, [true, true, false]],
    [{ base: false, academy: true }, [false, true, true]],
    [{ base: false, academy: false }, [false, false, false]],
  ];
  for (const [switches, listed] of rows) {
    assert.deepEqual(
      [once, twice, later].map((entry) => inSwitchedOnBox(entry, switches)),
      listed,
      JSON.stringify(switches)
    );
  }
});

test("an entry is found by the words of every printing", () => {
  assert.equal(searchWords(once), once.ability);
  assert.equal(searchWords(twice), "Gain 2 pearls for each lantern. Gain 3 pearls for each kettle.");
  // An entry with one printing goes into the index as it is.
  assert.equal(forTextIndex(once), once);
  assert.deepEqual(forTextIndex(twice), { ...twice, ability: searchWords(twice) });
  // The entry itself keeps its own words.
  assert.equal(twice.ability, "Gain 2 pearls for each lantern.");
});

test("the text search finds a card by the words of either printing", () => {
  const search = textSearch([once, twice, later]);
  assert.deepEqual(search("lantern"), [2]);
  assert.deepEqual(search("kettle").sort(), [2, 3]);
  assert.deepEqual(search("3 pearls"), [2]);
  assert.deepEqual(search("2 pearls"), [2]);
  assert.deepEqual(search("coin"), [1]);
  assert.deepEqual(search("reprinted"), [2]);
});

test("a language's words are laid over each printing, in the card's own order", () => {
  const over = [{ ability: "Eerste doos." }, { ability: "Tweede doos." }];
  const laid = printingsInLanguage(twice, over);
  assert.deepEqual(
    laid.printings.map((printing) => [printing.expansion, printing.ability, printing.source]),
    [
      ["base", "Eerste doos.", "The first box."],
      ["academy", "Tweede doos.", "The second box."],
    ]
  );
  // What the language does not have stays as it is.
  assert.equal(printingsInLanguage(twice, undefined), twice);
  assert.equal(printingsInLanguage(twice, [{}, {}]), twice);
  assert.equal(printingsInLanguage(once, over), once);
  assert.deepEqual(
    printingsInLanguage(twice, [{}, { ability: "Tweede doos." }]).printings.map((printing) => printing.ability),
    ["Gain 2 pearls for each lantern.", "Tweede doos."]
  );
  // The English entry is not written to.
  assert.equal(twice.printings[1].ability, "Gain 3 pearls for each kettle.");
});
