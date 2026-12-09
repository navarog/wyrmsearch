// What the site lists, in the language shown: the entries with the
// language's texts laid over the English ones by the entry's id, and, for
// a language other than English, a text index and a name guesser made from
// those entries, so the search finds what is on screen. App hands this to
// handleSearch as its state.
import { entries, searchText, tiles } from "../tiles/tiles";
import { layOver, sortingLocale } from "../i18n/i18n.mjs";
import { nameSuggester } from "../suggest/suggest.mjs";
import { textSearch } from "./textSearch.mjs";
import { printingsInLanguage, searchWords } from "../printings/printings.mjs";
import { withNote } from "../i18n/provenance.mjs";

const byId = (list) => Object.fromEntries(list.map((entry) => [entry.id, entry]));

const english = { allCards: entries, allCardsById: byId(entries) };

const tileIds = new Set(tiles.map((tile) => tile.id));

// The texts of an entry a language can replace: a card's name and ability
// (the ability of each printing, where it has two); a tile's name, note
// and, where it has rows, the text of each. Everything
// else (kind, costs, numbers, the source) stays as the English entry has it.
function inLanguage(entry, over) {
  if (!over) return entry;
  // A card that was printed twice has the words of each printing, in the
  // card's own order (`printings: [{ ability }, …]`, src/printings/).
  if (!tileIds.has(entry.id)) return printingsInLanguage(layOver(entry, over, ["name", "ability"]), over.printings);
  const tile = layOver(entry, over, ["name", "note"]);
  const rows = (entry.rows || []).map((row, index) => layOver(row, over.rows?.[index], ["text"]));
  const rowsChanged = rows.some((row, index) => row !== entry.rows[index]);
  if (tile === entry && !rowsChanged) return entry;
  const translated = rowsChanged ? { ...tile, rows } : tile;
  // A tile is found by the text of its rows and its note (tiles.js).
  return { ...translated, ability: searchText(translated) };
}

// What a card's note about its translation calls each of those texts
// (src/i18n/provenance.mjs), by the key a language's file has it under.
// The rows of a guild are its abilities, one text for the note. A card
// that was printed twice has one ability in two wordings: `printings`
// holds the same text.
const CARD_TEXTS = { name: "name", ability: "ability" };
const TILE_TEXTS = { name: "name", rows: "ability", note: "text" };
const SAME_TEXT = { ability: ["printings"] };
// A text as one string, for the form that suggests a better one.
const textOf = (entry, key) => {
  if (key === "rows") return (entry.rows || []).map((row) => row.text).join("\n");
  return key === "ability" ? searchWords(entry) : entry[key];
};
// What an entry is called in English, for the same form: a cave has no name.
const titleOf = (entry) => entry.name || `Cave card ${entry.number}`;
// The name of a dragon or a guild stays English, and nothing says of a name
// that it is English. What an objective tile has under `name` is the
// wording of its goal, a text like any other: a text a language does not
// carry is drawn as the English page draws it and says that it is English
// (src/i18n/provenance.mjs).
const NAMES = ["name"];
const namesOf = (entry) => (entry.type === "Objective" ? [] : NAMES);

// The entry in a language, with what the language says of where its texts
// came from kept for the note, and which of them it left in English.
const withItsNote = (entry, over) =>
  withNote(entry, inLanguage(entry, over), over, {
    kinds: tileIds.has(entry.id) ? TILE_TEXTS : CARD_TEXTS,
    also: SAME_TEXT,
    text: textOf,
    title: titleOf(entry),
    lay: (rest) => inLanguage(entry, rest),
    names: namesOf(entry),
  });

const made = new WeakMap();

/** The catalogue for a language's file; the English one when there is none. */
export function catalogueIn(file) {
  if (!file) return english;
  if (!made.has(file)) {
    const cards = file.cards || {};
    const allCards = entries.map((entry) => withItsNote(entry, cards[entry.id]));
    made.set(file, {
      allCards,
      allCardsById: byId(allCards),
      searchText: textSearch(allCards),
      names: nameSuggester(allCards),
      locale: sortingLocale(file),
    });
  }
  return made.get(file);
}
