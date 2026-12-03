import React, { useReducer, useState, useMemo } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import "./App.css";
import { entries } from "./tiles/tiles";
import Card from "./card/Card";
import Search, { handleSearch } from "./search/Search";
import { RulingsBadge, RulingsFilter } from "./rulings/Rulings";
import { hasRulings } from "./rulings/rulings";

const DISPLAYED_CARDS_INCREMENT = 30;

function App() {
  const allCardsById = useMemo(() => {
    const lookup = {};
    entries.forEach(card => {
      lookup[card.id] = card;
    });
    return lookup;
  }, []);

  const [cardState, triggerSearch] = useReducer(handleSearch, {
    allCards: entries,
    allCardsById: allCardsById,
    filteredCardIds: entries.map((card) => card.id),
  });

  const [displayedCardsCount, setDisplayedCardsCount] = useState(
    DISPLAYED_CARDS_INCREMENT
  );

  const [onlyWithRulings, setOnlyWithRulings] = useState(false);

  const idsWithRulings = useMemo(
    () => cardState.filteredCardIds.filter(hasRulings),
    [cardState.filteredCardIds]
  );

  const shownCardIds = onlyWithRulings
    ? idsWithRulings
    : cardState.filteredCardIds;

  const displayedCardIds = useMemo(
    () => shownCardIds.slice(0, displayedCardsCount),
    [shownCardIds, displayedCardsCount]
  );

  function displayMoreCards() {
    setDisplayedCardsCount(displayedCardsCount + DISPLAYED_CARDS_INCREMENT);
  }

  return (
    <div className="App">
      <Search cardState={cardState} triggerSearch={triggerSearch} />
      <RulingsFilter
        checked={onlyWithRulings}
        onChange={setOnlyWithRulings}
        count={idsWithRulings.length}
      />
      <InfiniteScroll
        dataLength={displayedCardIds.length}
        next={displayMoreCards}
        hasMore={displayedCardIds.length < shownCardIds.length}
      >
        <div className="cards-container">
          {displayedCardIds.map((id) => (
            <div
              className={`card-slot slot-${cardState.allCardsById[id].type.toLowerCase()}`}
              key={id}
            >
              <Card data={cardState.allCardsById[id]} />
              <RulingsBadge card={cardState.allCardsById[id]} />
            </div>
          ))}
        </div>
      </InfiniteScroll>
    </div>
  );
}

export default App;
