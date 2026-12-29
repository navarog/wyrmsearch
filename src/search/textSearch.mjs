// The text search: a FlexSearch index over the name, ability text and number
// of every entry. Kept out of Search.jsx so that `npm run test:data` can run the
// very same search in Node (test/typo-search.test.mjs). A card that was
// printed twice with other words is found by the words of either printing
// (src/printings/printings.mjs).
import FlexSearch from "flexsearch";
import { forTextIndex } from "../printings/printings.mjs";

// How many matches the index is asked for: more than the site will ever
// list, so every one. Asked for no number, FlexSearch hands back the first
// hundred of each field and says nothing of the rest: a short or common text
// ("gain", "e") then showed a part of the entries that hold it, and the
// count chips and "Has rulings" counted that part.
const EVERY_MATCH = 100000;

/** Indexes `entries` and returns a function from a query to the matching ids. */
export function textSearch(entries) {
  const cardIndex = FlexSearch.Document({
    tokenize: "full",
    document: {
      id: "id",
      index: ["name", "ability", "number"],
    },
  });

  [...entries]
    .sort((a, b) => a.sort_id - b.sort_id)
    .forEach((card) => cardIndex.add(forTextIndex(card)));

  return (text) => [
    ...new Set(
      cardIndex
        .search(text, { limit: EVERY_MATCH })
        .reduce((acc, item) => [...acc, ...item.result], [])
    ),
  ];
}
