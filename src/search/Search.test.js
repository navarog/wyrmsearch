import cards from "../assets/cards.json";
import { handleSearch } from "./Search";

const allCardsById = Object.fromEntries(cards.map((card) => [card.id, card]));
const initialState = {
  allCards: cards,
  allCardsById,
  filteredCardIds: cards.map((card) => card.id),
};

const defaultQuery = {
  text: "",
  type: { Dragon: true, Cave: true },
  personality: { Shy: true, Playful: true, Helpful: true, Aggressive: true },
  expansion: { base: true, academy: true },
  size: { Hatchling: true, Fledgling: true, Small: true, Medium: true, Large: true },
  resource: {
    Egg: true, Milk: true, Meat: true, Gold: true, Crystal: true, Coin: true,
    NoResourceCost: true, IgnoreCost: true,
  },
  abilityType: { Adventurer: true, WhenPlayed: true, OncePerRound: true, EndGame: true },
  cave: { "Crimson Cavern": false, "Golden Grotto": false, "Amethyst Abyss": false },
  sortBy: "number",
  sortOrder: "asc",
};

const search = (overrides) =>
  handleSearch(initialState, { ...defaultQuery, ...overrides }).filteredCardIds.map(
    (id) => allCardsById[id]
  );

const dragonCount = cards.filter((card) => card.type === "Dragon").length;
const caveCount = cards.filter((card) => card.type === "Cave").length;

describe("sorting by name", () => {
  test("does not fail on cave cards, which have no name", () => {
    expect(() => search({ sortBy: "name" })).not.toThrow();
  });

  test("lists named cards alphabetically, then the nameless caves by number", () => {
    const result = search({ sortBy: "name" });
    expect(result).toHaveLength(dragonCount + caveCount);
    const names = result.slice(0, dragonCount).map((card) => card.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    const caves = result.slice(dragonCount);
    expect(caves.every((card) => card.type === "Cave")).toBe(true);
    const caveSortIds = caves.map((card) => card.sort_id);
    expect(caveSortIds).toEqual([...caveSortIds].sort((a, b) => a - b));
  });
});

describe("sorting by name, descending", () => {
  test("lists named cards Z to A, then the nameless caves by number", () => {
    const result = search({ sortBy: "name", sortOrder: "desc" });
    expect(result).toHaveLength(dragonCount + caveCount);
    const names = result.slice(0, dragonCount).map((card) => card.name);
    expect(names).toEqual([...names].sort((a, b) => b.localeCompare(a)));
    const caves = result.slice(dragonCount);
    expect(caves.every((card) => card.type === "Cave")).toBe(true);
    const caveSortIds = caves.map((card) => card.sort_id);
    expect(caveSortIds).toEqual([...caveSortIds].sort((a, b) => a - b));
  });
});

describe("sorting by points", () => {
  // Caves have no points: they follow the dragons, by number, either way
  for (const sortOrder of ["asc", "desc"]) {
    test(`lists the dragons first, then the caves by number (${sortOrder})`, () => {
      const result = search({ sortBy: "vp", sortOrder });
      expect(result.slice(0, dragonCount).every((card) => card.type === "Dragon")).toBe(true);
      const caves = result.slice(dragonCount);
      expect(caves).toHaveLength(caveCount);
      const caveSortIds = caves.map((card) => card.sort_id);
      expect(caveSortIds).toEqual([...caveSortIds].sort((a, b) => a - b));
    });
  }

  test("a small dragon for the Golden Grotto comes first, not a cave", () => {
    const result = search({
      sortBy: "vp",
      size: { Hatchling: false, Fledgling: false, Small: true, Medium: false, Large: false },
      cave: { "Crimson Cavern": false, "Golden Grotto": true, "Amethyst Abyss": false },
    });
    expect(result[0]).toMatchObject({ type: "Dragon", size: "Small", "Golden Grotto": "x" });
  });
});

describe("ability filter", () => {
  const countTypes = (result) => ({
    Dragon: result.filter((card) => card.type === "Dragon").length,
    Cave: result.filter((card) => card.type === "Cave").length,
  });

  test("turning one ability type off hides the dragons with it", () => {
    const whenPlayed = cards.filter(
      (card) => card.type === "Dragon" && card.abilityType.includes("WhenPlayed")
    ).length;
    const result = search({ abilityType: { ...defaultQuery.abilityType, WhenPlayed: false } });
    expect(countTypes(result)).toEqual({ Dragon: dragonCount - whenPlayed, Cave: caveCount });
  });

  test("clearing all ability types hides all dragons but keeps the caves", () => {
    const none = { Adventurer: false, WhenPlayed: false, OncePerRound: false, EndGame: false };
    expect(countTypes(search({ abilityType: none }))).toEqual({ Dragon: 0, Cave: caveCount });
  });
});

describe("resource filter", () => {
  const caves = (result) => result.filter((card) => card.type === "Cave").length;
  const noResources = Object.fromEntries(
    Object.keys(defaultQuery.resource).map((key) => [key, false])
  );

  test("turning off 'no resource cost' keeps the caves", () => {
    const result = search({ resource: { ...defaultQuery.resource, NoResourceCost: false } });
    expect(caves(result)).toBe(caveCount);
    expect(result.filter((card) => card.type === "Dragon")).toHaveLength(dragonCount - 9);
  });

  test("clearing all resources hides all dragons but keeps the caves", () => {
    const result = search({ resource: noResources });
    expect(result).toHaveLength(caveCount);
  });
});

describe("guild and objective tiles", () => {
  const { entries } = require("../tiles/tiles");
  const entriesById = Object.fromEntries(entries.map((e) => [e.id, e]));
  const state = { allCards: entries, allCardsById: entriesById, filteredCardIds: [] };
  const find = (overrides) =>
    handleSearch(state, { ...defaultQuery, type: { Dragon: true, Cave: true, Guild: true, Objective: true }, ...overrides })
      .filteredCardIds.map((id) => entriesById[id]);

  test("are listed after all cards, with their own type", () => {
    const result = find({});
    expect(result).toHaveLength(entries.length);
    expect(result.slice(dragonCount + caveCount).map((e) => e.type)).toEqual(
      [...Array(8).fill("Guild"), ...Array(11).fill("Objective")]
    );
  });

  test("are found by the text search", () => {
    expect(find({ text: "tithe" }).map((e) => e.name)).toEqual(["King's Guild"]);
    expect(find({ text: "Seafarers" }).map((e) => e.id)).toEqual(["guild-seafarers-4-5"]);
    expect(find({ text: "entice action" }).map((e) => e.id)).toContain("objective-entice-coins");
  });

  test("each type can be turned off on its own", () => {
    const types = (type) => new Set(find({ type }).map((e) => e.type));
    expect(types({ Dragon: true, Cave: true, Guild: false, Objective: true })).toEqual(
      new Set(["Dragon", "Cave", "Objective"])
    );
    expect(types({ Dragon: false, Cave: false, Guild: true, Objective: false })).toEqual(new Set(["Guild"]));
  });

  test("follow the expansion filter", () => {
    const academy = find({ expansion: { base: false, academy: true }, type: { Dragon: false, Cave: false, Guild: true, Objective: true } });
    expect(academy).toHaveLength(8);
    expect(academy.every((e) => e.expansion === "academy")).toBe(true);
  });

  test("ignore search hits that are not in the state", () => {
    expect(() => handleSearch(initialState, { ...defaultQuery, text: "tithe" })).not.toThrow();
  });
});

test("an objective named with an icon sorts by the icon's name", () => {
  const { entries } = require("../tiles/tiles");
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));
  const ids = handleSearch(
    { allCards: entries, allCardsById: byId, filteredCardIds: [] },
    { ...defaultQuery, type: { Dragon: false, Cave: false, Guild: false, Objective: true }, sortBy: "name" }
  ).filteredCardIds;
  expect(ids[0]).toBe("objective-cached-resources");
  expect(ids.indexOf("objective-eggs")).toBe(ids.indexOf("objective-printed-4-vp") + 1);
});
