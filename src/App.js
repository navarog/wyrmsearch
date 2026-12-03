import React, { useReducer, useState, useMemo } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import "./App.css";
import { entries } from "./tiles/tiles";
import Card from "./card/Card";
import Search, { handleSearch } from "./search/Search";
import useViewInAddress from "./search/useViewInAddress";
import { RulingsBadge, RulingsFilter } from "./rulings/Rulings";
import { hasRulings } from "./rulings/rulings";
import Footer, { SiteNote } from "./footer/Footer";
import ConsentBanner from "./consent/ConsentBanner";
import SuggestionNote from "./suggest/SuggestionNote";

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

  // The search, the filters, the sorting and "Has rulings", all kept in the
  // address bar.
  const [query, setQuery] = useViewInAddress();
  const onlyWithRulings = query.rulings;
  const setOnlyWithRulings = (on) => setQuery((view) => ({ ...view, rulings: on }));

  const idsWithRulings = useMemo(
    // While the closest names are shown, the closest ones with rulings,
    // chosen apart (see handleSearch).
    () => cardState.guessIdsWithRulings || cardState.filteredCardIds.filter(hasRulings),
    [cardState.guessIdsWithRulings, cardState.filteredCardIds]
  );

  const shownCardIds = onlyWithRulings
    ? idsWithRulings
    : cardState.filteredCardIds;

  const displayedCardIds = useMemo(
    () => shownCardIds.slice(0, displayedCardsCount),
    [shownCardIds, displayedCardsCount]
  );

  const hasMore = displayedCardIds.length < shownCardIds.length;

  function displayMoreCards() {
    setDisplayedCardsCount(displayedCardsCount + DISPLAYED_CARDS_INCREMENT);
  }

  return (
    <div className="App">
      <Search
        cardState={cardState}
        triggerSearch={triggerSearch}
        query={query}
        setQuery={setQuery}
      />
      <ConsentBanner site="wyrmsearch" measurementId="G-5EJT56YFB4" />
      <div className="page-bar page-edge">
        <SiteNote site="wyrmsearch" />
        <RulingsFilter
          checked={onlyWithRulings}
          onChange={setOnlyWithRulings}
          count={idsWithRulings.length}
        />
      </div>
      {cardState.guessFor && shownCardIds.length > 0 && (
        <div className="page-edge">
          <SuggestionNote text={cardState.guessFor} />
        </div>
      )}
      <InfiniteScroll
        dataLength={displayedCardIds.length}
        next={displayMoreCards}
        hasMore={hasMore}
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
      {/* The footer waits until the whole list is shown; while more cards
          load on scroll it would keep jumping away. SiteNote above the
          cards carries the disclaimer and the sister links meanwhile. */}
      {!hasMore && (
        <div className="page-edge">
          <Footer site="wyrmsearch" rulings />
        </div>
      )}
    </div>
  );
}

export default App;
