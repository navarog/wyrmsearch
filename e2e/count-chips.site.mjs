// What e2e/count-chips.spec.mjs and test/count-chips.test.mjs need to know of
// this site: its count chips in the order they are drawn, with the words the
// page says for each and its name in the address, and searches to try them
// with. The spec and the test are the same in wyrmsearch, finsearch and
// expeditions; this file is each site's own. No Playwright in here, so the
// data test can read it too.
import { readFileSync } from "node:fs";
import { defaultQuery, fromSearchParams, toSearchParams } from "../src/search/address.mjs";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const entries = [...read("../src/assets/cards.json"), ...read("../src/assets/tiles.json")];

export default {
  // The parameter of the address that lists the kinds in the list.
  param: "kind",
  kinds: [
    { key: "Dragon", address: "dragon", one: "dragon card", many: "dragon cards" },
    { key: "Cave", address: "cave", one: "cave card", many: "cave cards" },
    { key: "Guild", address: "guild", one: "guild tile", many: "guild tiles" },
    { key: "Objective", address: "objective", one: "objective tile", many: "objective tiles" },
  ].map((kind) => ({ ...kind, total: entries.filter((entry) => entry.type === kind.key).length })),

  /** The kind of every entry on screen, in the order of the list. */
  kindsOnScreen: (page) =>
    page.locator(".cards-container > .card-slot").evaluateAll((slots) =>
      slots.map(
        (slot) =>
          ({ "slot-dragon": "Dragon", "slot-cave": "Cave", "slot-guild": "Guild", "slot-objective": "Objective" })[
            [...slot.classList].find((name) => name.startsWith("slot-"))
          ]
      )
    ),

  // A text that finds one entry, and the kind of that entry.
  one: { text: "Guild of Seafarers", kind: "Guild" },
  // A misspelt name: a kind that holds the closest names, and one that holds
  // no name near it.
  typo: { text: "mothdragn", kind: "Dragon", without: "Guild" },

  // The view's own functions, for the data test: the selection of kinds
  // as the address writes it and reads it back.
  toSearch: (selection) => toSearchParams({ ...defaultQuery(), type: selection }),
  fromSearch: (search) => fromSearchParams(search).type,
  defaultSelection: () => defaultQuery().type,
};
