// What the site lists, in the language shown: the entries with the
// language's texts laid over the English ones by the entry's id, and, for
// a language other than English, a text index and a name guesser made from
// those entries, so the search finds what is on screen. App hands this to
// handleSearch as its state.
import { entries, searchText, tiles } from "../tiles/tiles";
import { layOver, sortingLocale } from "../i18n/i18n.mjs";
import { nameSuggester } from "../suggest/suggest.mjs";
import { textSearch } from "./textSearch.mjs";

const byId = (list) => Object.fromEntries(list.map((entry) => [entry.id, entry]));

const english = { allCards: entries, allCardsById: byId(entries) };

const tileIds = new Set(tiles.map((tile) => tile.id));

// The texts of an entry a language can replace: a card's name and ability;
// a tile's name, note and, where it has rows, the text of each. Everything
// else (kind, costs, numbers, the source) stays as the English entry has it.
function inLanguage(entry, over) {
  if (!over) return entry;
  if (!tileIds.has(entry.id)) return layOver(entry, over, ["name", "ability"]);
  const tile = layOver(entry, over, ["name", "note"]);
  const rows = (entry.rows || []).map((row, index) => layOver(row, over.rows?.[index], ["text"]));
  const rowsChanged = rows.some((row, index) => row !== entry.rows[index]);
  if (tile === entry && !rowsChanged) return entry;
  const translated = rowsChanged ? { ...tile, rows } : tile;
  // A tile is found by the text of its rows and its note (tiles.js).
  return { ...translated, ability: searchText(translated) };
}

const made = new WeakMap();

/** The catalogue for a language's file; the English one when there is none. */
export function catalogueIn(file) {
  if (!file) return english;
  if (!made.has(file)) {
    const cards = file.cards || {};
    const allCards = entries.map((entry) => inLanguage(entry, cards[entry.id]));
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
