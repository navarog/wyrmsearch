import React, { useReducer, useState, useMemo } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import "./App.css";
import { entries } from "./tiles/tiles";
import Card from "./card/Card";
import Search, { KINDS, handleSearch } from "./search/Search";
import useViewInAddress from "./search/useViewInAddress";
import { addressWithoutView, toSearchParams } from "./search/address.mjs";
import { RulingsBadge, RulingsFilter } from "./rulings/Rulings";
import { hasRulings } from "./rulings/rulings";
import { SilhouetteCredit } from "./silhouettes/SilhouetteCredit";
import Footer, { SiteNote } from "./footer/Footer";
import ConsentBanner from "./consent/ConsentBanner";
import { setPageAddress } from "./consent/consent";
import SuggestionNote from "./suggest/SuggestionNote";
import { HiddenMatches } from "./kinds/Kinds";

const DISPLAYED_CARDS_INCREMENT = 30;

// Google Analytics is told the page's address without the view: the address
// it was told before the view was kept there.
setPageAddress(() => addressWithoutView(window.location));

function App() {
  const allCardsById = useMemo(() => {
    const lookup = {};
    entries.forEach(card => {
      lookup[card.id] = card;
    });
    return lookup;
  }, []);

  // The search, the filters, the sorting and "Has rulings", all kept in the
  // address bar.
  const [query, setQuery, viewInAddress, oldNameInAddress] = useViewInAddress();

  // Starts with the list of the view the address opens with, so a link to a
  // filtered view never shows the full list first.
  const [cardState, triggerSearch] = useReducer(handleSearch, query, (view) =>
    handleSearch({ allCards: entries, allCardsById: allCardsById }, view)
  );

  const [displayedCardsCount, setDisplayedCardsCount] = useState(
    DISPLAYED_CARDS_INCREMENT
  );

  // The sister sites share this site's origin, so a link to one would hand
  // it the view in the referrer. While the address holds a view, or is
  // about to, it is told the origin only.
  const linkReferrer =
    viewInAddress || toSearchParams(query) ? "origin" : undefined;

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
      {/* An old link names the search text `q`, which Google's tag reads
          from the address bar as a search when it starts. The address is
          put right as the page loads; should the browser refuse that, the
          tag is not asked for (and the question not shown) until it is. */}
      {!oldNameInAddress && <ConsentBanner site="wyrmsearch" measurementId="G-5EJT56YFB4" />}
      <div className="page-bar page-edge">
        <SiteNote site="wyrmsearch" referrerPolicy={linkReferrer} />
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
      {/* An empty list whose matches are of kinds the count chips keep out
          of it says so, and shows them in one click. */}
      <div className="page-edge">
        <HiddenMatches
          kinds={KINDS}
          selection={query.type}
          hiddenIds={
            shownCardIds.length
              ? null
              : onlyWithRulings
                ? cardState.hiddenIdsWithRulings
                : cardState.hiddenIds
          }
          guess={cardState.nothingMatches}
          onChange={(type) => setQuery((view) => ({ ...view, type }))}
        />
      </div>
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
              <SilhouetteCredit card={cardState.allCardsById[id]} />
              <RulingsBadge card={cardState.allCardsById[id]} />
            </div>
          ))}
        </div>
      </InfiniteScroll>
      {/* The footer waits until the whole list is shown; while more cards
          load on scroll it would keep jumping away. SiteNote above the
          cards carries the sister links meanwhile. */}
      {!hasMore && (
        <div className="page-edge">
          <Footer site="wyrmsearch" rulings referrerPolicy={linkReferrer} />
        </div>
      )}
    </div>
  );
}

export default App;
