import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import SortIcon from "@mui/icons-material/Sort";
import EmojiEventsOutlinedIcon from "@mui/icons-material/EmojiEventsOutlined";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  TextField,
  ThemeProvider,
  Tooltip,
  createTheme,
} from "@mui/material";
import { useEffect, useMemo } from "react";
import "./Search.css";
import {
  DragonCard,
  CaveCard,
  Shy,
  Playful,
  Helpful,
  Aggressive,
  Egg,
  Milk,
  Meat,
  Gold,
  Crystal,
  Coin,
  NoResourceCost,
  BlueStar,
  Adventurer,
  WhenPlayed,
  EndGame,
  OncePerRound,
  DragonGuild,
} from "@/assets";
import { entries } from "@/tiles/tiles";
import { hasRulings } from "@/rulings/rulings";
import { nameSuggester, suggestIds } from "@/suggest/suggest.mjs";
import { useT } from "@/i18n/language";
import { KindChips, ShownKinds } from "@/kinds/Kinds";
import { boxesOf, inSwitchedOnBox } from "@/printings/printings.mjs";
import { textSearch } from "./textSearch.mjs";
import { compareEntries } from "./sorting.mjs";

// The text index and the name guesser of the English entries. In another
// language `state` brings its own, made from the entries in that language
// (catalogue.js).
const searchText = textSearch(entries);

// Built on the first search that finds nothing; see src/suggest/suggest.mjs.
const names = nameSuggester(entries);

// The count chips of the header, in the order they are drawn: one per value
// of the "type" group in address.mjs. See src/kinds/. `one` and `many` are
// the kind's name in English; `says` gives the same words through the
// lookup `t`, and `face` what the chip draws after its number.
export const KINDS = [
  {
    key: "Dragon",
    one: "dragon card",
    many: "dragon cards",
    says: (t) => ({
      counted: (count) => t.plural(count, "{count} dragon card", "{count} dragon cards"),
      many: t("dragon cards"),
    }),
    face: (count, t) => <img src={DragonCard} alt={t("Dragon Cards")} />,
  },
  {
    key: "Cave",
    one: "cave card",
    many: "cave cards",
    says: (t) => ({
      counted: (count) => t.plural(count, "{count} cave card", "{count} cave cards"),
      many: t("cave cards"),
    }),
    face: (count, t) => <img src={CaveCard} alt={t("Cave Cards")} />,
  },
  {
    key: "Guild",
    one: "guild tile",
    many: "guild tiles",
    says: (t) => ({
      counted: (count) => t.plural(count, "{count} guild tile", "{count} guild tiles"),
      many: t("guild tiles"),
    }),
    face: (count, t) => <img src={DragonGuild} alt={t("Guild Tiles")} />,
  },
  {
    key: "Objective",
    one: "objective tile",
    many: "objective tiles",
    says: (t) => ({
      counted: (count) => t.plural(count, "{count} objective tile", "{count} objective tiles"),
      many: t("objective tiles"),
    }),
    face: (count, t) => (
      <EmojiEventsOutlinedIcon className="search-count-icon" titleAccess={t("Objective Tiles")} />
    ),
  },
];

const fields = [
  "type",
  "size",
  "abilityType",
  "Crimson Cavern",
  "Golden Grotto",
  "Amethyst Abyss",
  "personality",
  "expansion",
  "hasEgg",
  "hasMilk",
  "hasMeat",
  "hasGold",
  "hasCrystal",
  "hasCoin",
  "hasNoResourceCost",
  "hasIgnoreCost",
];

export function handleSearch(state, query) {
  const searchedIds = query.text
    ? (state.searchText || searchText)(query.text)
    : state.allCards.map((card) => card.id);
  // Whether an entry passes the filters, with the kinds of `type` in the list.
  const passes = (type) => (id) => {
    const card = state.allCardsById[id];
    if (!card) return false;
    
    // Type filter
    if (!type[card.type]) return false;
    
    // Personality filter (only for Dragon cards)
    if (card.type === "Dragon" && !query.personality[card.personality]) return false;
    
    // Expansion filter: an entry is listed when a box it came in is
    // switched on. A card that was printed twice came in two boxes
    // (src/printings/printings.mjs).
    if (!inSwitchedOnBox(card, query.expansion)) return false;
    
    // Size filter
    if (card.size && !query.size[card.size]) return false;
    
    // Check for ignoreCost flag
    const hasIgnoreCost = card.ignoreCost === "x" || card.ignoreCost === true;
    
    // If card has ignoreCost and IgnoreCost filter is off, exclude it
    if (hasIgnoreCost && !query.resource.IgnoreCost) return false;
    
    // Resource filter - check if card has no resource cost
    // (only dragons have a cost, so cave cards are never filtered out here)
    const hasNoResourceCost = card.type === "Dragon" && !card.Egg && !card.Milk && !card.Meat && !card.Gold && !card.Crystal && !card.Coin && !hasIgnoreCost;
    
    // If the card has no resource cost and NoResourceCost filter is off, exclude it
    if (hasNoResourceCost && !query.resource.NoResourceCost) return false;
    
    // If the card has resources (and not ignoreCost), check if those specific resources are enabled
    if (!hasNoResourceCost && !hasIgnoreCost) {
      if (card.Egg && !query.resource.Egg) return false;
      if (card.Milk && !query.resource.Milk) return false;
      if (card.Meat && !query.resource.Meat) return false;
      if (card.Gold && !query.resource.Gold) return false;
      if (card.Crystal && !query.resource.Crystal) return false;
      if (card.Coin && !query.resource.Coin) return false;
    }
    
    // Ability type filter
    const cardAbilityTypes = card.abilityType ? card.abilityType.split(", ") : [];
    const selectedAbilityTypes = Object.keys(query.abilityType).filter(key => query.abilityType[key]);
    if (card.type === "Dragon") {
      const hasMatchingAbility = selectedAbilityTypes.some(selectedType => 
        cardAbilityTypes.some(cardType => cardType.includes(selectedType))
      );
      if (!hasMatchingAbility) return false;
    }
    
    // Cave filter - if multiple caves selected, card must have ALL selected caves
    const selectedCaves = Object.keys(query.cave).filter(key => query.cave[key]);
    if (selectedCaves.length > 0 && card.type === "Dragon") {
      const hasAllCaves = selectedCaves.every(cave => card[cave] === "x");
      if (!hasAllCaves) return false;
    }
    
    return true;
  };
  // A text that matched nothing at all, before any filter, is most often a
  // misspelt name: show the closest names that pass the same filters, in
  // order of closeness. A text that matched anything keeps its own result,
  // even when the filters leave nothing of it.
  const nothingMatches = !!query.text && !searchedIds.length;

  // The list with the kinds of `type` in it.
  const listFor = (type) => {
    const passesFilters = passes(type);

    // The six closest with rulings are chosen apart from the six closest, so
    // that "Has rulings" counts and shows the closest ones it has, not the few of
    // the six that happen to have rulings. App uses `guessIdsWithRulings` instead
    // of filtering `filteredCardIds`.
    if (nothingMatches) {
      const guesser = state.names || names;
      const all = suggestIds(guesser, query.text, passesFilters);
      const withRulings = suggestIds(guesser, query.text, (id) => passesFilters(id) && hasRulings(id));
      return {
        filteredCardIds: all.ids,
        guessIdsWithRulings: withRulings.ids,
        guessFor: all.guess || withRulings.guess ? query.text : null,
      };
    }

    // Sort the filtered cards; entries without the key (caves have no name and
    // no points) come last, see sorting.mjs
    const compare = compareEntries(query.sortBy, query.sortOrder, state.locale);
    const sortedIds = searchedIds.filter(passesFilters).sort((a, b) =>
      compare(state.allCardsById[a], state.allCardsById[b])
    );

    return { filteredCardIds: sortedIds, guessIdsWithRulings: null, guessFor: null };
  };

  // What each kind that is not in the list would add to it, and what it
  // would add with "Has rulings" on. Its count chip shows the first number,
  // and the page offers these when the list is empty (src/kinds/).
  const hiddenIds = {};
  const hiddenIdsWithRulings = {};
  for (const kind of Object.keys(query.type).filter((kind) => !query.type[kind])) {
    const withKind = listFor({ ...query.type, [kind]: true });
    const ofKind = (id) => state.allCardsById[id].type === kind;
    hiddenIds[kind] = withKind.filteredCardIds.filter(ofKind);
    hiddenIdsWithRulings[kind] = (
      withKind.guessIdsWithRulings || withKind.filteredCardIds.filter(hasRulings)
    ).filter(ofKind);
  }

  return { ...state, ...listFor(query.type), hiddenIds, hiddenIdsWithRulings, nothingMatches };
}

// The view itself (`query`) is kept by App, which keeps it in the address
// bar; see useViewInAddress.js and address.mjs.
function Search({ cardState, triggerSearch, query, setQuery }) {
  const t = useT();

  useEffect(() => {
    triggerSearch(query);
  }, [query, triggerSearch]);

  const stats = useMemo(() => {
    return cardState.filteredCardIds
      .map((id) => cardState.allCardsById[id])
      .reduce(
        (acc, card) => {
          fields.forEach((field) => {
            if (field === "hasEgg") {
              if (card.Egg) {
                if (!acc[field]["Egg"]) acc[field]["Egg"] = 0;
                acc[field]["Egg"]++;
              }
            } else if (field === "hasMilk") {
              if (card.Milk) {
                if (!acc[field]["Milk"]) acc[field]["Milk"] = 0;
                acc[field]["Milk"]++;
              }
            } else if (field === "hasMeat") {
              if (card.Meat) {
                if (!acc[field]["Meat"]) acc[field]["Meat"] = 0;
                acc[field]["Meat"]++;
              }
            } else if (field === "hasGold") {
              if (card.Gold) {
                if (!acc[field]["Gold"]) acc[field]["Gold"] = 0;
                acc[field]["Gold"]++;
              }
            } else if (field === "hasCrystal") {
              if (card.Crystal) {
                if (!acc[field]["Crystal"]) acc[field]["Crystal"] = 0;
                acc[field]["Crystal"]++;
              }
            } else if (field === "hasCoin") {
              if (card.Coin) {
                if (!acc[field]["Coin"]) acc[field]["Coin"] = 0;
                acc[field]["Coin"]++;
              }
            } else if (field === "hasNoResourceCost") {
              const hasIgnoreCost = card.ignoreCost === "x" || card.ignoreCost === true;
              const hasNoResourceCost = card.type === "Dragon" && !card.Egg && !card.Milk && !card.Meat && !card.Gold && !card.Crystal && !card.Coin && !hasIgnoreCost;
              if (hasNoResourceCost) {
                if (!acc[field]["NoResourceCost"]) acc[field]["NoResourceCost"] = 0;
                acc[field]["NoResourceCost"]++;
              }
            } else if (field === "hasIgnoreCost") {
              const hasIgnoreCost = card.ignoreCost === "x" || card.ignoreCost === true;
              if (hasIgnoreCost) {
                if (!acc[field]["IgnoreCost"]) acc[field]["IgnoreCost"] = 0;
                acc[field]["IgnoreCost"]++;
              }
            } else if (field === "expansion") {
              // An entry counts for every box it came in.
              for (const box of boxesOf(card)) acc[field][box] = (acc[field][box] || 0) + 1;
            } else {
              if (!acc[field][card[field]]) acc[field][card[field]] = 0;
              acc[field][card[field]]++;
            }
          });
          return acc;
        },
        fields.reduce((obj, field) => ({ ...obj, [field]: {} }), {})
      );
  }, [cardState]);

  // A chip counts what the list holds of its kind, or would hold if the
  // kind were in it.
  const kindCounts = { ...stats.type };
  for (const [kind, ids] of Object.entries(cardState.hiddenIds || {})) kindCounts[kind] = ids.length;
  const setKinds = (type) => setQuery({ ...query, type });

  const theme = createTheme({
    typography: {
      fontFamily: "'Barlow Condensed', sans-serif",
    },
  });

  return (
    <ThemeProvider theme={theme}>
      <div className="search-container">
        <Accordion>
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            aria-controls="panel1-content"
            id="panel1-header"
          >
            <div className="search-summary">
              <TextField
                variant="standard"
                label={t("Search the cards, guilds and objectives")}
                className="search-input"
                value={query.text}
                onChange={(e) => setQuery({ ...query, text: e.target.value })}
                onClick={(e) => e.stopPropagation()}
                placeholder={t("Search by ability, title or number")}
              />
              <KindChips kinds={KINDS} selection={query.type} counts={kindCounts} onChange={setKinds} />
            </div>
            <ShownKinds kinds={KINDS} selection={query.type} onChange={setKinds} />
          </AccordionSummary>
          <AccordionDetails>
            <div className="search-details">
              <div className="filter-section">
                <div className="filter-header">
                  <label className="filter-label">{t("Personality:")}</label>
                  <div className="filter-header-buttons">
                    <button
                      className="filter-select-all"
                      disabled={query.personality.Shy && query.personality.Playful && query.personality.Helpful && query.personality.Aggressive}
                      onClick={() =>
                        setQuery({
                          ...query,
                          personality: {
                            Shy: true,
                            Playful: true,
                            Helpful: true,
                            Aggressive: true,
                          },
                        })
                      }
                    >
                      {t("All")}
                    </button>
                    <button
                      className="filter-clear-all"
                      disabled={!query.personality.Shy && !query.personality.Playful && !query.personality.Helpful && !query.personality.Aggressive}
                      onClick={() =>
                        setQuery({
                          ...query,
                          personality: {
                            Shy: false,
                            Playful: false,
                            Helpful: false,
                            Aggressive: false,
                          },
                        })
                      }
                    >
                      {t("Clear")}
                    </button>
                  </div>
                </div>
                <Tooltip title={t("Filter out cards by personality")}>
                  <div className="row">
                    <img
                      src={Shy}
                      alt={t("Shy")}
                      className={`personality ${
                        query.personality.Shy ? "" : "disabled"
                      }`}
                      onClick={(e) =>
                        setQuery({
                          ...query,
                          personality: {
                            ...query.personality,
                            Shy: !query.personality.Shy,
                          },
                        })
                      }
                    />
                    <img
                      src={Playful}
                      alt={t("Playful")}
                      className={`personality ${
                        query.personality.Playful ? "" : "disabled"
                      }`}
                      onClick={(e) =>
                        setQuery({
                          ...query,
                          personality: {
                            ...query.personality,
                            Playful: !query.personality.Playful,
                          },
                        })
                      }
                    />
                    <img
                      src={Helpful}
                      alt={t("Helpful")}
                      className={`personality ${
                        query.personality.Helpful ? "" : "disabled"
                      }`}
                      onClick={(e) =>
                        setQuery({
                          ...query,
                          personality: {
                            ...query.personality,
                            Helpful: !query.personality.Helpful,
                          },
                        })
                      }
                    />
                    <img
                      src={Aggressive}
                      alt={t("Aggressive")}
                      className={`personality ${
                        query.personality.Aggressive ? "" : "disabled"
                      }`}
                      onClick={(e) =>
                        setQuery({
                          ...query,
                          personality: {
                            ...query.personality,
                            Aggressive: !query.personality.Aggressive,
                          },
                        })
                      }
                    />
                  </div>
                </Tooltip>
              </div>

              <div className="filter-section">
                <div className="filter-header">
                  <label className="filter-label">{t("Type:")}</label>
                  <div className="filter-header-buttons">
                    <button
                      className="filter-select-all"
                      disabled={query.size.Hatchling && query.size.Fledgling && query.size.Small && query.size.Medium && query.size.Large}
                      onClick={() =>
                        setQuery({
                          ...query,
                          size: {
                            Hatchling: true,
                            Fledgling: true,
                            Small: true,
                            Medium: true,
                            Large: true,
                          },
                        })
                      }
                    >
                      {t("All")}
                    </button>
                    <button
                      className="filter-clear-all"
                      disabled={!query.size.Hatchling && !query.size.Fledgling && !query.size.Small && !query.size.Medium && !query.size.Large}
                      onClick={() =>
                        setQuery({
                          ...query,
                          size: {
                            Hatchling: false,
                            Fledgling: false,
                            Small: false,
                            Medium: false,
                            Large: false,
                          },
                        })
                      }
                    >
                      {t("Clear")}
                    </button>
                  </div>
                </div>
                <div className="row">
                  <button
                    className={`type-filter ${query.size.Hatchling ? "active" : ""}`}
                    onClick={() =>
                      setQuery({
                        ...query,
                        size: {
                          ...query.size,
                          Hatchling: !query.size.Hatchling,
                        },
                      })
                    }
                  >
                    {t("Hatchling")} ({stats.size?.Hatchling || 0})
                  </button>
                  <button
                    className={`type-filter ${query.size.Fledgling ? "active" : ""}`}
                    onClick={() =>
                      setQuery({
                        ...query,
                        size: {
                          ...query.size,
                          Fledgling: !query.size.Fledgling,
                        },
                      })
                    }
                  >
                    {t("Fledgling")} ({stats.size?.Fledgling || 0})
                  </button>
                  <button
                    className={`type-filter ${query.size.Small ? "active" : ""}`}
                    onClick={() =>
                      setQuery({
                        ...query,
                        size: {
                          ...query.size,
                          Small: !query.size.Small,
                        },
                      })
                    }
                  >
                    {t("Small")} ({stats.size?.Small || 0})
                  </button>
                  <button
                    className={`type-filter ${query.size.Medium ? "active" : ""}`}
                    onClick={() =>
                      setQuery({
                        ...query,
                        size: {
                          ...query.size,
                          Medium: !query.size.Medium,
                        },
                      })
                    }
                  >
                    {t("Medium")} ({stats.size?.Medium || 0})
                  </button>
                  <button
                    className={`type-filter ${query.size.Large ? "active" : ""}`}
                    onClick={() =>
                      setQuery({
                        ...query,
                        size: {
                          ...query.size,
                          Large: !query.size.Large,
                        },
                      })
                    }
                  >
                    {t("Large")} ({stats.size?.Large || 0})
                  </button>
                </div>
              </div>

              <div className="filter-section">
                <div className="filter-header">
                  <label className="filter-label">{t("Resources:")}</label>
                  <div className="filter-header-buttons">
                    <button
                      className="filter-select-all"
                      disabled={query.resource.Egg && query.resource.Milk && query.resource.Meat && query.resource.Gold && query.resource.Crystal && query.resource.Coin && query.resource.NoResourceCost && query.resource.IgnoreCost}
                      onClick={() =>
                        setQuery({
                          ...query,
                          resource: {
                            Egg: true,
                            Milk: true,
                            Meat: true,
                            Gold: true,
                            Crystal: true,
                            Coin: true,
                            NoResourceCost: true,
                            IgnoreCost: true,
                          },
                        })
                      }
                    >
                      {t("All")}
                    </button>
                    <button
                      className="filter-clear-all"
                      disabled={!query.resource.Egg && !query.resource.Milk && !query.resource.Meat && !query.resource.Gold && !query.resource.Crystal && !query.resource.Coin && !query.resource.NoResourceCost && !query.resource.IgnoreCost}
                      onClick={() =>
                        setQuery({
                          ...query,
                          resource: {
                            Egg: false,
                            Milk: false,
                            Meat: false,
                            Gold: false,
                            Crystal: false,
                            Coin: false,
                            NoResourceCost: false,
                            IgnoreCost: false,
                          },
                        })
                      }
                    >
                      {t("Clear")}
                    </button>
                  </div>
                </div>
                <Tooltip title={t("Filter by resource cost")}>
                  <div className="row resource-icons">
                    <button
                      type="button"
                      aria-pressed={query.resource.Egg}
                      className={`resource-icon ${query.resource.Egg ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          resource: {
                            ...query.resource,
                            Egg: !query.resource.Egg,
                          },
                        })
                      }
                    >
                      <img src={Egg} alt={t("Egg")} className="resource-svg" />
                      <span>({stats.hasEgg?.Egg || 0})</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={query.resource.Milk}
                      className={`resource-icon ${query.resource.Milk ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          resource: {
                            ...query.resource,
                            Milk: !query.resource.Milk,
                          },
                        })
                      }
                    >
                      <img src={Milk} alt={t("Milk")} className="resource-svg" />
                      <span>({stats.hasMilk?.Milk || 0})</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={query.resource.Meat}
                      className={`resource-icon ${query.resource.Meat ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          resource: {
                            ...query.resource,
                            Meat: !query.resource.Meat,
                          },
                        })
                      }
                    >
                      <img src={Meat} alt={t("Meat")} className="resource-svg" />
                      <span>({stats.hasMeat?.Meat || 0})</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={query.resource.Gold}
                      className={`resource-icon ${query.resource.Gold ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          resource: {
                            ...query.resource,
                            Gold: !query.resource.Gold,
                          },
                        })
                      }
                    >
                      <img src={Gold} alt={t("Gold")} className="resource-svg" />
                      <span>({stats.hasGold?.Gold || 0})</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={query.resource.Crystal}
                      className={`resource-icon ${query.resource.Crystal ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          resource: {
                            ...query.resource,
                            Crystal: !query.resource.Crystal,
                          },
                        })
                      }
                    >
                      <img src={Crystal} alt={t("Crystal")} className="resource-svg" />
                      <span>({stats.hasCrystal?.Crystal || 0})</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={query.resource.Coin}
                      className={`resource-icon ${query.resource.Coin ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          resource: {
                            ...query.resource,
                            Coin: !query.resource.Coin,
                          },
                        })
                      }
                    >
                      <img src={Coin} alt={t("Coin")} className="resource-svg" />
                      <span>({stats.hasCoin?.Coin || 0})</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={query.resource.NoResourceCost}
                      className={`resource-icon ${query.resource.NoResourceCost ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          resource: {
                            ...query.resource,
                            NoResourceCost: !query.resource.NoResourceCost,
                          },
                        })
                      }
                    >
                      <img src={NoResourceCost} alt={t("No Resource Cost")} className="resource-svg" />
                      <span>({stats.hasNoResourceCost?.NoResourceCost || 0})</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={query.resource.IgnoreCost}
                      className={`resource-icon ${query.resource.IgnoreCost ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          resource: {
                            ...query.resource,
                            IgnoreCost: !query.resource.IgnoreCost,
                          },
                        })
                      }
                      title={t("Ignore Cost")}
                    >
                      <img src={BlueStar} alt={t("Ignore Cost")} className="resource-svg" />
                      <span>({stats.hasIgnoreCost?.IgnoreCost || 0})</span>
                    </button>
                  </div>
                </Tooltip>
              </div>

              <div className="filter-section">
                <div className="filter-header">
                  <label className="filter-label">{t("Ability:")}</label>
                  <div className="filter-header-buttons">
                    <button
                      className="filter-select-all"
                      disabled={query.abilityType.Adventurer && query.abilityType.WhenPlayed && query.abilityType.OncePerRound && query.abilityType.EndGame}
                      onClick={() =>
                        setQuery({
                          ...query,
                          abilityType: {
                            Adventurer: true,
                            WhenPlayed: true,
                            OncePerRound: true,
                            EndGame: true,
                          },
                        })
                      }
                    >
                      {t("All")}
                    </button>
                    <button
                      className="filter-clear-all"
                      disabled={!query.abilityType.Adventurer && !query.abilityType.WhenPlayed && !query.abilityType.OncePerRound && !query.abilityType.EndGame}
                      onClick={() =>
                        setQuery({
                          ...query,
                          abilityType: {
                            Adventurer: false,
                            WhenPlayed: false,
                            OncePerRound: false,
                            EndGame: false,
                          },
                        })
                      }
                    >
                      {t("Clear")}
                    </button>
                  </div>
                </div>
                <Tooltip title={t("Filter by ability type")}>
                  <div className="row ability-icons">
                    <button
                      type="button"
                      aria-pressed={query.abilityType.WhenPlayed}
                      className={`ability-icon ${query.abilityType.WhenPlayed ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          abilityType: {
                            ...query.abilityType,
                            WhenPlayed: !query.abilityType.WhenPlayed,
                          },
                        })
                      }
                      title={t("When Played")}
                    >
                      <img src={WhenPlayed} alt={t("When Played")} className="ability-svg" />
                    </button>
                    <button
                      type="button"
                      aria-pressed={query.abilityType.Adventurer}
                      className={`ability-icon ${query.abilityType.Adventurer ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          abilityType: {
                            ...query.abilityType,
                            Adventurer: !query.abilityType.Adventurer,
                          },
                        })
                      }
                      title={t("On Explore (Adventurer)")}
                    >
                      <img src={Adventurer} alt={t("Adventurer")} className="ability-svg" />
                    </button>
                    <button
                      type="button"
                      aria-pressed={query.abilityType.OncePerRound}
                      className={`ability-icon ${query.abilityType.OncePerRound ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          abilityType: {
                            ...query.abilityType,
                            OncePerRound: !query.abilityType.OncePerRound,
                          },
                        })
                      }
                      title={t("Once Per Round")}
                    >
                      <img src={OncePerRound} alt={t("Once Per Round")} className="ability-svg" />
                    </button>
                    <button
                      type="button"
                      aria-pressed={query.abilityType.EndGame}
                      className={`ability-icon ${query.abilityType.EndGame ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          abilityType: {
                            ...query.abilityType,
                            EndGame: !query.abilityType.EndGame,
                          },
                        })
                      }
                      title={t("End Game")}
                    >
                      <img src={EndGame} alt={t("End Game")} className="ability-svg" />
                    </button>
                  </div>
                </Tooltip>
              </div>

              <div className="filter-section">
                <div className="filter-header">
                  <label className="filter-label">{t("Cave:")}</label>
                  <div className="filter-header-buttons">
                    <button
                      className="filter-select-all"
                      disabled={query.cave["Crimson Cavern"] && query.cave["Golden Grotto"] && query.cave["Amethyst Abyss"]}
                      onClick={() =>
                        setQuery({
                          ...query,
                          cave: {
                            "Crimson Cavern": true,
                            "Golden Grotto": true,
                            "Amethyst Abyss": true,
                          },
                        })
                      }
                    >
                      {t("All")}
                    </button>
                    <button
                      className="filter-clear-all"
                      disabled={!query.cave["Crimson Cavern"] && !query.cave["Golden Grotto"] && !query.cave["Amethyst Abyss"]}
                      onClick={() =>
                        setQuery({
                          ...query,
                          cave: {
                            "Crimson Cavern": false,
                            "Golden Grotto": false,
                            "Amethyst Abyss": false,
                          },
                        })
                      }
                    >
                      {t("Clear")}
                    </button>
                  </div>
                </div>
                <Tooltip title={t("Filter by cave type (cards must match ALL selected caves)")}>
                  <div className="row cave-icons">
                    <button
                      type="button"
                      aria-pressed={query.cave["Crimson Cavern"]}
                      className={`cave-icon crimson ${query.cave["Crimson Cavern"] ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          cave: {
                            ...query.cave,
                            "Crimson Cavern": !query.cave["Crimson Cavern"],
                          },
                        })
                      }
                      title={t("Crimson Cavern")}
                    >
                      {t("Crimson")} ({stats["Crimson Cavern"]?.x || 0})
                    </button>
                    <button
                      type="button"
                      aria-pressed={query.cave["Golden Grotto"]}
                      className={`cave-icon golden ${query.cave["Golden Grotto"] ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          cave: {
                            ...query.cave,
                            "Golden Grotto": !query.cave["Golden Grotto"],
                          },
                        })
                      }
                      title={t("Golden Grotto")}
                    >
                      {t("Golden")} ({stats["Golden Grotto"]?.x || 0})
                    </button>
                    <button
                      type="button"
                      aria-pressed={query.cave["Amethyst Abyss"]}
                      className={`cave-icon amethyst ${query.cave["Amethyst Abyss"] ? "active" : ""}`}
                      onClick={() =>
                        setQuery({
                          ...query,
                          cave: {
                            ...query.cave,
                            "Amethyst Abyss": !query.cave["Amethyst Abyss"],
                          },
                        })
                      }
                      title={t("Amethyst Abyss")}
                    >
                      {t("Amethyst")} ({stats["Amethyst Abyss"]?.x || 0})
                    </button>
                  </div>
                </Tooltip>
              </div>

              <div className="filter-section">
                <div className="sort-header">
                  <label className="filter-label">{t("Sort By:")}</label>
                  <button
                    className={`sort-order-toggle ${query.sortOrder === "desc" ? "active" : ""}`}
                    onClick={() => setQuery({ ...query, sortOrder: query.sortOrder === "asc" ? "desc" : "asc" })}
                    title={query.sortOrder === "asc" ? t("Sort Order: Ascending") : t("Sort Order: Descending")}
                  >
                    <SortIcon sx={{ fontSize: 20 }} />
                  </button>
                </div>
                <div className="row">
                  <button
                    className={`type-filter ${query.sortBy === "number" ? "active" : ""}`}
                    onClick={() => setQuery({ ...query, sortBy: "number" })}
                  >
                    {t("Number")}
                  </button>
                  <button
                    className={`type-filter ${query.sortBy === "name" ? "active" : ""}`}
                    onClick={() => setQuery({ ...query, sortBy: "name" })}
                  >
                    {t("Name")}
                  </button>
                  <button
                    className={`type-filter ${query.sortBy === "vp" ? "active" : ""}`}
                    onClick={() => setQuery({ ...query, sortBy: "vp" })}
                  >
                    {t("Victory Points")}
                  </button>
                </div>
              </div>

              <div className="filter-section">
                <label className="filter-label">{t("Expansion:")}</label>
                <div className="row">
                  <button
                    className={`expansion-filter ${query.expansion.base ? "active" : ""}`}
                    onClick={() =>
                      setQuery({
                        ...query,
                        expansion: {
                          ...query.expansion,
                          base: !query.expansion.base,
                        },
                      })
                    }
                  >
                    {t("Base Game")} ({stats.expansion?.base || 0})
                  </button>
                  <button
                    className={`expansion-filter ${query.expansion.academy ? "active" : ""}`}
                    onClick={() =>
                      setQuery({
                        ...query,
                        expansion: {
                          ...query.expansion,
                          academy: !query.expansion.academy,
                        },
                      })
                    }
                  >
                    {t("Dragon Academy")} ({stats.expansion?.academy || 0})
                  </button>
                </div>
              </div>
            </div>
          </AccordionDetails>
        </Accordion>
      </div>
    </ThemeProvider>
  );
}

export default Search;
