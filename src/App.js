import React, { useCallback, useReducer, useState, useMemo } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import "./App.css";
import Card from "./card/Card";
import Search, { KINDS, handleSearch } from "./search/Search";
import useViewInAddress from "./search/useViewInAddress";
import { catalogueIn } from "./search/catalogue";
import { useLanguage } from "./i18n/language";
import { keepLanguageFor } from "./i18n/visitor";
import LanguagePicker from "./i18n/LanguagePicker";
import FirstVisit from "./i18n/FirstVisit";
import CardPlace, { useTranslationNotes } from "./i18n/TranslationNote";
import { addressWithoutView, toSearchParams } from "./search/address.mjs";
import { RulingsBadge, RulingsFilter } from "./rulings/Rulings";
import { hasRulings } from "./rulings/rulings";
import { SilhouetteCredit } from "./silhouettes/SilhouetteCredit";
import Footer, { SiteNote } from "./footer/Footer";
import ConsentBanner from "./consent/ConsentBanner";
import { setPageAddress } from "./consent/consent";
import { countVisit } from "./count/count.mjs";
import SuggestionNote from "./suggest/SuggestionNote";
import { HiddenMatches } from "./kinds/Kinds";

const DISPLAYED_CARDS_INCREMENT = 30;

// Google Analytics is told the page's address without the view: the address
// it was told before the view was kept there.
setPageAddress(() => addressWithoutView(window.location));

// Every visit to the published site is counted without cookies, once for each
// page load: that the list was opened, and nothing of the view or the address
// (src/count/count.mjs).
countVisit("wyrmsearch", "list");

// A visitor's choice of a language is kept under this site's name
// (src/i18n/visitor.js), once the question about analytics has an answer.
keepLanguageFor("wyrmsearch");

// A search of the entries in one language (`catalogue`) for a view.
const search = (state, { catalogue, query }) => handleSearch(catalogue, query);

function App() {
  // The search, the filters, the sorting, "Has rulings" and the language,
  // all kept in the address bar.
  const [query, setQuery, viewInAddress, oldNameInAddress, speech] = useViewInAddress();

  // The entries in the language shown: the English ones until another
  // language's file has arrived (src/i18n/language.js).
  const { file } = useLanguage();
  const catalogue = useMemo(() => catalogueIn(file), [file]);

  // Starts with the list of the view the address opens with, so a link to a
  // filtered view never shows the full list first.
  const [cardState, runSearch] = useReducer(search, null, () => handleSearch(catalogue, query));
  // Search runs this for every change of the view, and again when the
  // language changes.
  const triggerSearch = useCallback((view) => runSearch({ catalogue, query: view }), [catalogue]);

  const [displayedCardsCount, setDisplayedCardsCount] = useState(
    DISPLAYED_CARDS_INCREMENT
  );

  // The sister sites share this site's origin, so a link to one would hand
  // it the view in the referrer. While the address holds a view, or is
  // about to, it is told the origin only.
  const linkReferrer =
    viewInAddress || toSearchParams(query, speech.visitor) ? "origin" : undefined;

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

  // The notes about a card's translation: at most one is open at a time.
  const translationNotes = useTranslationNotes();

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
      {/* What the site did with the browser's language, on a first visit
          to a site that has more than English. */}
      <FirstVisit language={query.language} named={speech.named} onPick={speech.pick} />
      {!oldNameInAddress && <ConsentBanner site="wyrmsearch" measurementId="G-5EJT56YFB4" />}
      <div className="page-bar page-edge">
        <SiteNote site="wyrmsearch" referrerPolicy={linkReferrer} />
        <RulingsFilter
          checked={onlyWithRulings}
          onChange={setOnlyWithRulings}
          count={idsWithRulings.length}
        />
        <LanguagePicker language={query.language} onPick={speech.pick} />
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
          {/* A card's place holds the card and what hangs on its corners:
              the credit of its silhouette, its rulings and, in a language
              whose texts are not all the printed edition's, the note that
              says so (src/i18n/TranslationNote.jsx), which can show the
              card with those texts in English. */}
          {displayedCardIds.map((id) => (
            <CardPlace
              key={id}
              className={`card-slot slot-${cardState.allCardsById[id].type.toLowerCase()}`}
              entry={cardState.allCardsById[id]}
              notes={translationNotes}
            >
              {(shown) => (
                <>
                  <Card data={shown} />
                  <SilhouetteCredit card={cardState.allCardsById[id]} />
                  <RulingsBadge card={cardState.allCardsById[id]} />
                </>
              )}
            </CardPlace>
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
