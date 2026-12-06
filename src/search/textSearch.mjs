// The text search: a FlexSearch index over the name, ability text and number
// of every entry. Kept out of Search.jsx so that `npm run test:data` can run the
// very same search in Node (test/typo-search.test.mjs). A card that was
// printed twice with other words is found by the words of either printing
// (src/printings/printings.mjs).
import FlexSearch from "flexsearch";
import { forTextIndex } from "../printings/printings.mjs";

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
        .search(text)
        .reduce((acc, item) => [...acc, ...item.result], [])
    ),
  ];
}
