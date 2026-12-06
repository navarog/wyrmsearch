// How the list is sorted. Pure functions with no React, so `npm run test:data`
// can test them in Node.
//
// Not every kind of entry has every key: cave cards have no name, no points and
// no size, and guild and objective tiles have a name but no points and no size.
// Entries without the key always come after the ones that have it, in card
// number order, whichever way the list is sorted. Otherwise sorting by points
// would start with the 100 caves, which count as 0.
//
// Names are compared by the browser's own rules for the language shown
// (`locale`); in English, as before, by the rules of the browser's language.

const SIZE_ORDER = { Hatchling: 1, Fledgling: 2, Small: 3, Medium: 4, Large: 5 };

// Objective names can hold icons, e.g. "[Egg] on your player mat"
const plainName = (entry) => entry.name.replace(/[[\]]/g, "");

// For each sorting: the kinds of entry that have the key, and how two of them
// compare in ascending order. "size" is not offered by the panel or the address
// (see SORTS in address.mjs) but is kept working.
export const SORT_KEYS = {
  number: {
    kinds: ["Dragon", "Cave", "Guild", "Objective"],
    compare: (a, b) => a.sort_id - b.sort_id,
  },
  name: {
    kinds: ["Dragon", "Guild", "Objective"],
    compare: (a, b, locale) => plainName(a).localeCompare(plainName(b), locale),
  },
  vp: {
    kinds: ["Dragon"],
    compare: (a, b) => a.VP - b.VP,
  },
  size: {
    kinds: ["Dragon"],
    compare: (a, b) => SIZE_ORDER[a.size] - SIZE_ORDER[b.size],
  },
};

export const hasSortKey = (entry, sortBy) =>
  (SORT_KEYS[sortBy] || SORT_KEYS.number).kinds.includes(entry.type);

// A comparator for Array.prototype.sort. Ties keep the order they came in.
export function compareEntries(sortBy, sortOrder, locale) {
  const key = SORT_KEYS[sortBy] || SORT_KEYS.number;
  const direction = sortOrder === "desc" ? -1 : 1;
  return (a, b) => {
    const aHas = key.kinds.includes(a.type);
    const bHas = key.kinds.includes(b.type);
    if (aHas && bHas) return direction * key.compare(a, b, locale) || 0;
    if (aHas !== bHas) return aHas ? -1 : 1;
    return a.sort_id - b.sort_id;
  };
}
