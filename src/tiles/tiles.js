import cards from "../assets/cards.json";
import tileData from "../assets/tiles.json";

// Guild tiles and objective tiles, typed in from the publisher's rulebooks
// (see the "source" of each entry). Only tiles whose full text the rulebooks
// show are included: the 4-5 player side of 8 guilds and 11 objective faces.

// Where players can download the rulebooks the sources refer to
export const RULES_PAGE = "https://stonemaiergames.com/games/wyrmspan/rules-faq/";

export function searchText(tile) {
  const parts = tile.rows ? tile.rows.map((row) => row.text) : [];
  if (tile.note) parts.push(tile.note);
  return parts.join(" ");
}

// Tiles come after all cards when sorted by number
export const tiles = tileData.map((tile, index) => ({
  ...tile,
  ability: searchText(tile),
  sort_id: cards.length + index,
}));

// `t` is the lookup of the language shown (src/i18n/i18n.mjs). The name of
// the document stays as it is: it is the title of an English rulebook.
export function sourceLabel(source, t) {
  const values = { document: source.document, pages: source.pages.join(", ") };
  return source.pages.length > 1 ? t("{document}, pp. {pages}", values) : t("{document}, p. {pages}", values);
}

// Everything the site lists: dragons, caves, guilds and objectives
export const entries = [...cards, ...tiles];
