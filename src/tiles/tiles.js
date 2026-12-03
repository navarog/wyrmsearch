import cards from "../assets/cards.json";
import tileData from "../assets/tiles.json";

// Guild tiles and objective tiles, typed in from the publisher's rulebooks
// (see the "source" of each entry). Only tiles whose full text the rulebooks
// show are included: the 4-5 player side of 8 guilds and 11 objective faces.

// Where players can download the rulebooks the sources refer to
export const RULES_PAGE = "https://stonemaiergames.com/games/wyrmspan/rules-faq/";

function searchText(tile) {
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

export function sourceLabel(source) {
  const pages = source.pages.length > 1 ? "pp." : "p.";
  return `${source.document}, ${pages} ${source.pages.join(", ")}`;
}

// Everything the site lists: dragons, caves, guilds and objectives
export const entries = [...cards, ...tiles];
