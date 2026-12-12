// What e2e/kept-in-browser.spec.mjs needs to know of this site. The spec is
// the same in wyrmsearch, finsearch and expeditions; this file is each
// site's own.
export default {
  // A word that many entries hold, for a search.
  word: "cache",
  // Searches that narrow the list to one entry or to a few: a dragon by its
  // name, the guild tiles by theirs. (A cave card has no name: the caves
  // are shown by their count chip.)
  finds: ["White-Bellied Grazer", "Guild of"],
  // The count chips that show one kind alone, by their place in the row:
  // the cave cards, the guild tiles.
  kindsAlone: [1, 2],
  // Links that name the search text `q` have been shared: such a link opens
  // its search, and the address then says `find`.
  oldLinks: true,
  // What hangs on a card and opens on a press: the credit of a dragon's
  // silhouette, and a card's rulings with the note of the first one.
  opens: [
    { name: "the credit of a silhouette", button: ".silhouette-info", opened: ".silhouette-credit-all" },
    { name: "a card's rulings", button: ".rulings-badge", opened: ".rulings-list", then: ".ruling-note-mark" },
  ],
};
