// A card that was printed twice with other words. The Dragon Academy
// expansion brings an updated card for five dragons and two caves of the
// base game, and its rulebook (p. 1) says to replace the base game's cards
// with them. A player without the expansion still has the first printing,
// so such an entry carries both: `printings` in src/assets/cards.json, which
// scripts/cards_to_json.py writes from scripts/printings.json. Each printing
// has the box it came in (`expansion`), the words it prints (`ability`) and
// where those words were read (`source`), in the order they were printed.
// The first is the card of the entry's own box, and the entry's own
// `ability` says the same.
//
// The printings of a card differ in their words and in nothing else, so
// every sorter and every filter but the expansion's reads the entry itself.
//
// Pure functions, so that `npm run test:data` can run them in Node
// (test/printings.test.mjs).

/** The printings of an entry that has more than one; null for every other. */
export const printingsOf = (entry) =>
  Array.isArray(entry.printings) && entry.printings.length > 1 ? entry.printings : null;

/** The boxes an entry came in: its own, and the box of each printing. */
export const boxesOf = (entry) => {
  const printings = printingsOf(entry);
  return printings ? [...new Set([entry.expansion, ...printings.map((printing) => printing.expansion)])] : [entry.expansion];
};

/**
 * Whether the expansion filter lists an entry: when a box it came in is
 * switched on. A card that was printed twice came in two boxes, so either
 * switch lists it, with both printings on it.
 */
export const inSwitchedOnBox = (entry, switches) => boxesOf(entry).some((box) => !!switches[box]);

/** The words an entry is found by: those of every printing. */
export const searchWords = (entry) => {
  const printings = printingsOf(entry);
  return printings ? printings.map((printing) => printing.ability).join(" ") : entry.ability;
};

/**
 * An entry as the text index takes it: found by the words of every
 * printing. An entry with one printing is handed on as it is.
 */
export const forTextIndex = (entry) => (printingsOf(entry) ? { ...entry, ability: searchWords(entry) } : entry);

/**
 * An entry with a language's words laid over its printings (`over` is the
 * language's `printings: [{ ability }, …]`, in the entry's own order). The
 * same entry when nothing changes.
 */
export const printingsInLanguage = (entry, over) => {
  const printings = printingsOf(entry);
  if (!printings || !Array.isArray(over)) return entry;
  let changed = false;
  const laid = printings.map((printing, index) => {
    const ability = over[index]?.ability;
    if (typeof ability !== "string" || ability === printing.ability) return printing;
    changed = true;
    return { ...printing, ability };
  });
  return changed ? { ...entry, printings: laid } : entry;
};
