// A card that was printed twice with other words carries both printings
// (src/printings/printings.mjs). First the rules, on made-up entries: which
// entries have printings, which boxes they came in, what the expansion filter
// does with them, and that the text search finds them by either printing's
// words. Then the site's own cards: which have two printings, what each
// printing carries, and the same search and filter on them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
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

// ---------------------------------------------------------------------------
// The site's own cards. The Dragon Academy rulebook (p. 1) names five dragon
// cards and two cave cards of the base game that the expansion brings an
// updated card for; README, "Printings", says where each printing's words
// were read.
const readJson = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const cards = readJson("src/assets/cards.json");
const record = readJson("scripts/printings.json");
// The tiles as src/tiles/tiles.js joins them (it imports JSON, which Node cannot).
const tiles = readJson("src/assets/tiles.json").map((tile, index) => ({
  ...tile,
  ability: [...(tile.rows || []).map((row) => row.text), ...(tile.note ? [tile.note] : [])].join(" "),
  sort_id: cards.length + index,
}));
const iconNames = new Set(
  readdirSync(new URL("../src/assets/icons", import.meta.url))
    .filter((name) => name.endsWith(".svg"))
    .map((name) => name.slice(0, -4))
);

const PRINTED_TWICE = [
  ["Dragon", 119, "Chameleon Coatl"],
  ["Dragon", 124, "Mosaic Guardian"],
  ["Dragon", 131, "Titanic Coatl"],
  ["Dragon", 132, "Lilliputian Fae"],
  ["Dragon", 134, "Customary Grazer"],
  ["Cave", 50, null],
  ["Cave", 51, null],
];
const BOXES = ["base", "academy"]; // in the order they were printed
const says = (card) => `${card.type} ${card.number}${card.name ? ` ${card.name}` : ""}`;
const twiceInData = cards.filter((card) => printingsOf(card));

test("the cards with two printings are the five dragons and two caves the expansion updates", () => {
  assert.deepEqual(
    twiceInData.map((card) => [card.type, card.number, card.name]),
    PRINTED_TWICE
  );
  // Every other card says that it has none, and none has a single printing.
  const others = cards.filter((card) => !printingsOf(card) && card.printings !== null);
  assert.deepEqual(others.map(says), []);
});

test("each printing has its box, its words and where the words were read, and nothing else", () => {
  const problems = [];
  for (const card of twiceInData) {
    if (JSON.stringify(card.printings.map((printing) => printing.expansion)) !== JSON.stringify(BOXES))
      problems.push(`${says(card)}: the printings must be ${BOXES.join(", ")}, in that order`);
    card.printings.forEach((printing) => {
      const where = `${says(card)}, ${printing.expansion}`;
      const unknown = Object.keys(printing).filter((key) => !["expansion", "ability", "source", "note"].includes(key));
      if (unknown.length) problems.push(`${where}: a printing differs in its words only; it has ${unknown.join(", ")}`);
      if (!(typeof printing.ability === "string" && printing.ability.trim())) problems.push(`${where}: no words`);
      // A source is a sentence in plain words: what was read, not where a file lies.
      for (const key of ["source", "note"]) {
        if (key === "note" && !(key in printing)) continue;
        const text = printing[key];
        if (!(typeof text === "string" && /^[A-Z].{20,}\.$/.test(text))) problems.push(`${where}: the ${key} must be a sentence`);
        else if (/[\\/~]|\.(idml|indd|pdf|ai|json|xlsx)\b/i.test(text)) problems.push(`${where}: the ${key} names a file or a folder`);
      }
    });
    if (new Set(card.printings.map((printing) => printing.ability)).size !== card.printings.length)
      problems.push(`${says(card)}: two printings with the same words are one printing`);
  }
  assert.deepEqual(problems, []);
});

test("the first printing is the card of the entry's own box, with the entry's own words", () => {
  for (const card of twiceInData) {
    assert.equal(card.printings[0].expansion, card.expansion, says(card));
    assert.equal(card.printings[0].ability, card.ability, says(card));
  }
});

test("the words of every printing can be drawn: symbols with a file, whole points, closed marks", () => {
  const problems = [];
  for (const card of twiceInData) {
    for (const { expansion, ability } of card.printings) {
      const where = `${says(card)}, ${expansion}`;
      for (const [, name] of ability.matchAll(/\[(.*?)\]/g)) {
        if (name.startsWith("VP")) {
          if (!/^VP-\d+$/.test(name)) problems.push(`${where}: [${name}] should look like [VP-3]`);
        } else if (!iconNames.has(name)) problems.push(`${where}: [${name}] has no src/assets/icons/${name}.svg`);
      }
      if ((ability.match(/\[/g) || []).length !== (ability.match(/\]/g) || []).length) problems.push(`${where}: unbalanced [ ]`);
      if ((ability.match(/\*/g) || []).length % 2 !== 0) problems.push(`${where}: odd number of * (bold)`);
    }
  }
  assert.deepEqual(problems, []);
});

test("cards.json has the printings that scripts/printings.json records", () => {
  assert.ok(Array.isArray(record.about) && record.about.length > 0, "printings.json says what it is");
  assert.deepEqual(
    record.cards.map((card) => [card.type, card.number, card.name]),
    PRINTED_TWICE
  );
  for (const card of record.cards) {
    const entry = cards.find((found) => found.type === card.type && found.number === card.number);
    assert.deepEqual(entry.printings, card.printings, says(card));
  }
});

test("the site's own search finds each of them by the words of either printing", () => {
  const search = textSearch([...cards, ...tiles]);
  const id = (type, number) => cards.find((card) => card.type === type && card.number === number).id;
  const titanic = id("Dragon", 131);
  // Words that only the first printing has, then words that only the second has.
  assert.deepEqual(search("set of dragon sizes"), [titanic]);
  assert.deepEqual(search("fledgling, small"), [titanic]);
  const caves = [id("Cave", 50), id("Cave", 51)];
  assert.deepEqual(search("opponent gains 1 benefit"), caves);
  for (const cave of caves) assert.ok(search("all opponents gain").includes(cave), `cave ${cave}`);
  // The points of either printing.
  const grazer = id("Dragon", 134);
  assert.deepEqual(search("VP-9"), [grazer]);
  assert.ok(search("VP-12").includes(grazer));
  for (const card of twiceInData)
    for (const printing of card.printings) {
      // Each printing's whole first sentence, without its symbols.
      const words = printing.ability.split(/[.(:]/)[0].replace(/\[[^\]]*\]/g, " ").replace(/[*+]/g, "").replace(/\s+/g, " ").trim();
      assert.ok(search(words).includes(card.id), `${says(card)}, ${printing.expansion}: "${words}"`);
    }
});

test("the expansion filter lists them under either box, and every other card under its own", () => {
  const listed = (switches) => cards.filter((card) => inSwitchedOnBox(card, switches));
  const own = (box) => cards.filter((card) => card.expansion === box).length;
  assert.equal(listed({ base: true, academy: true }).length, cards.length);
  assert.equal(listed({ base: true, academy: false }).length, own("base"));
  assert.equal(listed({ base: false, academy: true }).length, own("academy") + PRINTED_TWICE.length);
  assert.deepEqual(
    listed({ base: false, academy: true }).filter((card) => card.expansion === "base").map((card) => [card.type, card.number, card.name]),
    PRINTED_TWICE
  );
  assert.deepEqual(listed({ base: false, academy: false }), []);
});
