// This site's part of e2e/translation-note.spec.mjs: the made-up language
// with what a language's file says of where its texts came from
// (src/i18n/provenance.mjs), and the cards the tests look at. Every other
// entry has the made-up texts with nothing said of them, which is how a
// file gives the texts of a printed edition: such a card has no note.
import { readdirSync, readFileSync } from "node:fs";
import { languageFile, madeUp, madeUpCardText, rulingTexts } from "./made-up-language.mjs";

const readJson = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const cards = readJson("src/assets/cards.json");
const tiles = readJson("src/assets/tiles.json");
const rulings = readJson("src/assets/rulings.json");

// Where the texts of a few entries came from, by the entry's id.
const FROM = {
  0: { m: ["name", "ability"] },
  1: { m: ["ability"] },
  2: { c: { name: "Wikidata" } },
  4: { c: { ability: "Tuesday table" } },
  118: { m: ["ability"] },
  183: { m: ["ability"] },
  "guild-seafarers-4-5": { m: ["rows"] },
  "objective-hatchlings": { m: ["name"] },
};

const cardTexts = Object.fromEntries([
  ...cards.map((card) => [
    card.id,
    {
      ...(card.name && { name: madeUp(card.name) }),
      ...(card.ability && { ability: madeUpCardText(card.ability) }),
      ...(card.printings && { printings: card.printings.map((printing) => ({ ability: madeUpCardText(printing.ability) })) }),
      ...FROM[card.id],
    },
  ]),
  ...tiles.map((tile) => [
    tile.id,
    {
      name: madeUp(tile.name),
      ...(tile.note && { note: madeUpCardText(tile.note) }),
      ...(tile.rows && { rows: tile.rows.map((row) => ({ text: madeUpCardText(row.text) })) }),
      ...FROM[tile.id],
    },
  ]),
]);

const file = languageFile({
  symbols: readdirSync(new URL("../src/assets/icons", import.meta.url))
    .filter((name) => name.endsWith(".svg"))
    .map((name) => name.replace(/\.svg$/, "")),
  cards: cardTexts,
});

const card = (id) => cards.find((entry) => entry.id === id);
const tile = (id) => tiles.find((entry) => entry.id === id);
const places = (page) => page.locator(".card-slot");
// A dragon's place, by the name it is shown under.
const dragon = (id) => (page) => places(page).filter({ has: page.locator(".upper-container", { hasText: madeUp(card(id).name) }) });
const NAME = ".upper-container";
const ABILITY = ".lower-container .ability";
const withRulings = card(1);

export default {
  file,
  rulings: rulingTexts(),
  // The picture of a note: the first dragons.
  shot: "",
  places,
  // The cards' own boxes, in the list's order.
  faces: (page) => page.locator(".card-slot > :first-child"),
  // Where a card's two other marks hang, for the test that no press area meets another.
  otherMarks: ".silhouette-info, .rulings-badge",
  // How many of the first cards of the list have a note: the dragons 1, 2, 3 and 5.
  inTheList: { view: "", notes: 4, among: 5 },
  cards: [
    {
      name: "a dragon whose name and ability a machine translated",
      view: "",
      place: dragon(0),
      id: 0,
      title: "White-Bellied Grazer",
      rows: [
        { key: "name", kind: "Name", from: "machine translation", at: NAME, current: madeUp(card(0).name) },
        { key: "ability", kind: "Ability", from: "machine translation", at: ABILITY, current: madeUpCardText(card(0).ability) },
      ],
      printed: [],
    },
    {
      name: "a dragon whose name is from Wikidata and whose ability is printed",
      view: "",
      place: dragon(2),
      id: 2,
      title: "Algal Lindworm",
      rows: [{ key: "name", kind: "Name", from: "the species' usual name in this language, from Wikidata", at: NAME, current: madeUp(card(2).name) }],
      printed: [ABILITY],
    },
    {
      name: "a dragon whose ability players put into words and whose name is printed",
      view: "",
      place: dragon(4),
      id: 4,
      title: "Fanged Feydragon",
      rows: [{ key: "ability", kind: "Ability", from: "translated by players ({name})", values: { name: "Tuesday table" }, at: ABILITY, current: madeUpCardText(card(4).ability) }],
      printed: [NAME],
    },
    {
      name: "a dragon with rulings, whose ability a machine translated",
      view: "",
      place: dragon(1),
      id: 1,
      title: "Genial Mothdragon",
      rows: [{ key: "ability", kind: "Ability", from: "machine translation", at: ABILITY, current: madeUpCardText(card(1).ability) }],
      printed: [NAME],
    },
    {
      name: "a dragon that was printed twice, both wordings a machine's",
      view: "find=" + encodeURIComponent(madeUp(card(118).name)),
      place: dragon(118),
      id: 118,
      title: "Chameleon Coatl",
      rows: [
        {
          key: "ability",
          kind: "Ability",
          from: "machine translation",
          at: ABILITY,
          current: card(118).printings.map((printing) => madeUpCardText(printing.ability)).join(" "),
        },
      ],
      printed: [NAME],
    },
    {
      name: "a cave card, which has no name",
      view: "kind=cave",
      place: (page) => places(page).first(),
      id: 183,
      title: "Cave card 1",
      rows: [{ key: "ability", kind: "Ability", from: "machine translation", at: ".ability-text", current: madeUpCardText(card(183).ability) }],
      printed: [],
    },
    {
      name: "a guild whose rows a machine translated",
      view: "kind=guild",
      place: (page) => places(page).filter({ has: page.locator(".tile-name", { hasText: madeUp(tile("guild-seafarers-4-5").name) }) }),
      id: "guild-seafarers-4-5",
      title: "Guild of Seafarers",
      rows: [
        {
          key: "rows",
          kind: "Ability",
          from: "machine translation",
          at: ".tile-rows",
          current: tile("guild-seafarers-4-5")
            .rows.map((row) => madeUpCardText(row.text))
            .join("\n"),
        },
      ],
      printed: [".tile-name"],
    },
    {
      name: "an objective whose name a machine translated",
      view: "kind=objective",
      place: (page) => places(page).filter({ has: page.locator(".objective-name", { hasText: madeUp(tile("objective-hatchlings").name) }) }),
      id: "objective-hatchlings",
      title: "Hatchlings on your player mat",
      rows: [{ key: "name", kind: "Name", from: "machine translation", at: ".objective-name", current: madeUp(tile("objective-hatchlings").name) }],
      printed: [],
    },
  ],
  // A card that is printed throughout: no note.
  printed: { view: "", place: dragon(3) },
  // A card with more than one ruling, and how its rulings are opened.
  ruling: {
    view: "",
    open: async (page) => {
      await dragon(withRulings.id)(page).locator(".rulings-badge").click();
      await page.getByRole("dialog").waitFor();
    },
    first: rulings[withRulings.id][0],
    count: rulings[withRulings.id].length,
  },
};
