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
