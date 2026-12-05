# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

- **Start development server**: `npm start` - Runs the app at http://localhost:3000 with hot reload
- **Run tests**: `npm test` - Launches Jest test runner in interactive watch mode  
- **Card data tests**: `npm run test:data` - Node's built-in runner on every `test/**/*.test.mjs`; `test/data-contract.test.mjs` checks `cards.json` fields, ids, icon files, unused assets and publisher card counts
- **Browser smoke tests**: `npm run build && npm run test:e2e` - Playwright against the production build served under `/wyrmsearch/` at desktop and phone sizes; analytics are blocked
- **Visual diff**: `npm run visual:diff -- --base <base build> --head build` - HTML report of changed pixels per view; reports only, see README "Testing"
- **Card id snapshot**: `test/fixtures/card-ids.json` maps id to card; after an intended change run `UPDATE_CARD_IDS=1 npm run test:data`
- **Build for production**: `npm run build` - Creates optimized production build in `build/` folder
- **Start production build**: `npm run start-prod` - Builds and serves the production version locally

## Project Architecture

WyrmSearch is a React-based card search application for dragon and cave cards. The project follows a component-based architecture:

### Core Structure
- **App.js**: Main application component that manages global state using useReducer for search functionality and useState for infinite scroll pagination (displays 30 cards at a time)
- **src/search/**: Contains search functionality with FlexSearch full-text indexing and Material-UI accordion interface for filtering by card type and dragon personality
- **src/card/**: Card rendering components with DragonCard and CaveCard variants, plus a Card router component
- **src/assets/**: Contains cards.json data file and SVG icons for personalities (Shy, Playful, Helpful, Aggressive) and card types

### Key Technologies
- **FlexSearch**: Full-text search engine for card indexing by name, ability, and number
- **Material-UI (@mui/material)**: UI components including Accordion, TextField, and ThemeProvider with custom "Barlow Condensed" font
- **react-infinite-scroll-component**: Handles paginated card display
- **Custom text rendering**: Supports markdown-like syntax in card text ([icons], *bold*, VP tokens)

### Fonts
- Barlow Condensed (all text) and Amarante (dragon names, tile names, counters) are WOFF2 files in `src/assets/fonts/`, declared with `@font-face` in `src/index.css` and served from the site; nothing is loaded from Google Fonts
- `src/assets/fonts/README.md` lists each file with designer, licence, source, package and SHA-256; `test/fonts.test.mjs` checks that table and fails on any stylesheet, `@import`, `@font-face` or font preconnect pointing at another host; `e2e/fonts.spec.mjs` checks that a visit asks no other host

### Data Model
Cards are loaded from `src/assets/cards.json` with fields including:
- Basic: id, name, number, type (Dragon/Cave)
- Dragon-specific: personality (Shy/Playful/Helpful/Aggressive), size, abilityType
- Cave-specific: location attributes (Crimson Cavern, Golden Grotto, Amethyst Abyss)

### Search Implementation
The `handleSearch` reducer in Search.jsx:
1. Uses FlexSearch for text queries across name/ability/number fields (the index is built in `src/search/textSearch.mjs`)
2. Filters results by card type and personality toggles
3. Returns sorted card IDs for efficient rendering; `src/search/sorting.mjs` holds the comparison and a table of which kinds have which sort key (caves have no name and no points, tiles no points); entries without the key come after the others, in card number order, either way round (`test/sorting.test.mjs`)
4. When the text matched nothing at all, returns the closest names instead (see "Name suggestions")

### Component Architecture
- Cards are rendered based on type using polymorphic pattern in Card.jsx
- Text rendering supports icon replacement and personality highlighting
- Infinite scroll manages display performance for large card sets

### Readable text
- The search panel's own text is held to the contrast line of WCAG 2 (4.5:1, or 3:1 for large text) by `e2e/readable-text.spec.mjs`, which reads the computed colours in the browser (`e2e/contrast.mjs`). `e2e/contrast.spec.mjs` holds that reading against colours whose contrast is known; both files are the same in wyrmsearch, finsearch and expeditions, and `test/readable-text.test.mjs` pins them. A new label, chip or button in the panel has to reach the line in each of its states; a button that cannot be pressed has none. The check also fails on a text it cannot judge: one over a picture or gradient, or a colour it does not read (it reads hex, `rgb()` and `color-mix(in srgb, …)`; not `oklch()` and the like). The count chips beside the field and the card faces are not checked
- The cave chips keep the caves' three colours. Their text is black, and white only on the full crimson; a cave that is switched off shows its colour at half strength behind the same text. Do not fade a chip with `opacity`: it fades the text with the ground

### Rulings
- `scripts/rulings/` holds Stonemaier's public answers (comment threads and FAQ) and `rulings.json`, the hand-written rulings; see its README.md
- `node scripts/rulings/build.mjs` writes `src/assets/rulings.json` (high-confidence card rulings only, keyed by card id) and `scripts/rulings/pending.json`
- `npm run test:data` checks card ids, source links, quotes and that nothing pending is shown
- `src/rulings/` renders the gavel marker, the rulings dialog and the "Has rulings" switch; App.js applies that filter after the search; the switch's state is part of the view kept in the address (`rulings=on`), and Back or Forward closes an open rulings dialog

### View in the address
- The search text, every filter of the panel, the sorting, the kinds the counters choose (see "Count chips") and "Has rulings" are kept in the query string, so a link shows the same list and a reload keeps it; e.g. `?find=cache&kind=dragon&personality=shy&cave=golden&sort=vp&order=desc&rulings=on`
- `src/search/address.mjs` writes and reads it (pure functions, tested by `test/address.test.mjs` and `test/address-guards.test.mjs`); default values are left out and unknown or broken values are ignored. A new filter needs an entry in its `GROUPS`
- `src/search/useViewInAddress.js` keeps the view in App and syncs the address: each filter, sorting or switch change is a Back step; typing a search is one step (the first letter adds an entry, the rest replace it; after Back a new search is a new step). App passes `query` and `setQuery` to Search, and works out the first list from the view in the address, so a link never shows the full list first
- Parameters that are not the view's (`utm_source`, say) stay in the address as they came, in front of the view. A browser refuses a change of the address when there have been too many in a short time (Safari throws, Chrome drops the change without an error); the hook looks whether the address took the change and tries again a second later
- The search text is `find`. It was `q` at first, and links with `q` have been shared: an address with `q` and no `find` opens the same search, `q` is never written, and it is taken out of the address like a parameter of the view (with both, `find` is the search). The address that was opened is put right when the page loads, before anything is drawn
- Google Analytics must learn nothing of the view; before the view was kept in the address its tag was told the one page's address once per visit. Google's tag learns of an address in five ways, and each has its guard:
  - the address of its hits: App gives `setPageAddress` (`src/consent/consent.js`) a function, so the tag is told the address without the view's parameters, put together the way the tag does it by itself (`addressWithoutView` in `address.mjs`). The tag uses the address given with `config` for every hit that names none of its own
  - a search in the address bar: with "Site search" on in the Analytics property, the tag looks in the address bar itself when it starts, for `q`, `s`, `search`, `query` and `keyword`, and sends the value as a search term. So no parameter the site writes has one of those names, and a test in `test/address-guards.test.mjs` holds the list. An old link says `find` before the tag can start; should the browser refuse that change, App does not draw `ConsentBanner`, which is what asks for the tag, until the address is right
  - a change of the address: the hook changes it with the History methods it took when the page loaded, before a tag could wrap them, and stops `popstate` at its own listener. With "Page changes based on browser history events" on, the tag counts changes of the address as page views; it is shown none. Do not call `window.history.pushState` or `replaceState` anywhere else, and do not listen for `popstate`: the site's own code hears of Back and Forward from `onBackOrForward` (the rulings dialog closes on it)
  - a return from the browser's back/forward cache (`pageshow` with `persisted`): the tag can report a page view of the address bar as it is at that moment. The hook's listener runs first and takes the view out of the address while the event is passed round; the view is put back right after. The event is not stopped, because the tag needs it to go on counting the time on the page; only when the browser refuses the change is it stopped
  - the referrer: links to the sister sites, which are on this site's origin, get `referrerPolicy="origin"` while the address holds a view
  - the second, third and fourth way are the tag's only while "Enhanced measurement" is on in the Analytics property. It was on for this site until 4 December 2026 and can be switched on again in a minute, so the guards stay whatever the setting says
- A new parameter of the view must be in `GROUPS` (or `VIEW_PARAMS`), or it is sent to Google, and must not have one of the five names above
- The same approach as expeditions' `src/search/address.mjs` and finsearch's `src/search/filters.mjs`; `e2e/address.spec.mjs` covers reload, a copied link, Back and Forward, old links, a refused change, and the analytics points with a stand-in for Google's tag. The stand-in plays what the tag served for this site did on 4 Dec 2026; it does not follow a change of Google's tag or of the Analytics settings by itself

### Count chips
- The chips beside the search field count the list by kind and choose the kinds in it. With every kind in the list a click on a chip shows its kind alone; after that a click adds a kind or takes it out, and taking out the last one brings all back. So the guild tiles alone are one click, and everything but the guild tiles is a click on each of the other three chips. `src/kinds/kinds.mjs` holds the rule and every sentence the page says about it, each a text of the lookup (see "Languages"; pure functions, tested by `test/count-chips.test.mjs`)
- `src/kinds/Kinds.jsx` draws the chips (`KindChips`), the line under them that says which kinds are shown, with "Show all" (`ShownKinds`), and the note above the cards for an empty list whose matches are of kinds that are out, with a button that shows them (`HiddenMatches`). `KINDS` in `Search.jsx` is this site's list: for each chip its key in `query.type`, its words in English (`one`, `many`, `tip`), the same words through the lookup (`says(t)`, which `test/i18n.test.mjs` holds against them) and what it draws after its number (`face`, which may be a function of the count and the lookup)
- A chip of a kind that is out keeps a number: what the kind would add to the list. `handleSearch` works the list out once more for each kind that is out (`hiddenIds`), and the note counts the same. `hiddenIdsWithRulings` is the same after the "Has rulings" switch, for the note; the chips count before that switch, as they always did
- The state shows without a tooltip and not by colour alone: the number of a kind that is out is grey (a colour, `#595959`, not an opacity, so the text keeps 4.5:1, also on the grey the panel's header turns while the search field or a chip has the keyboard) and its icon is faded, a kind that was picked has a fill with a thin line round it (the line keeps 3:1 against the header, also against the grey one, where the fill alone does not show; under 700px both are drawn closer to the chip, so that two picked chips side by side do not meet), and the line under the chips says it in words. Each chip is a `<button>`; `aria-pressed` is true when its kind was picked, and its name says the count, whether the kind is hidden and what a click will do ("8 guild tiles: show only guild tiles", "263 dragon cards, hidden: also show dragon cards"). `e2e/count-chips.spec.mjs` measures both contrasts with `e2e/contrast.mjs` (see "Readable text")
- A chip's tooltip says what a click on it will do. A press on a chip shuts it, and it stays shut until the pointer and the keyboard have left the chip (`quiet` in `Kinds.jsx`): the press brings the line with "Show all" up under the chips, and where there is no room above a chip (a narrow window, a page scrolled a little) the tooltip opens below it, over that line
- On a touch screen (`pointer: coarse`) a chip takes a press in an area of at least 44 by 44 px round it: the chip's `::after` covers the chip's place in the row (`.kind-chip-place` in `Kinds.jsx`, as high as the row) and half the gap to each neighbour, which the site's own stylesheet names `--kind-gap`. The areas of two chips meet and do not overlap, they end before the search field and the arrow that opens the panel, a chip too narrow for 44 px gets the room it lacks, the chip's own box, look and focus ring stay as they were, and with a mouse nothing changes. `e2e/count-chips.spec.mjs` taps the corners of each area and the arrow's edge beside the chips. Keep the rule for the pressed arrow in `Kinds.css`: it draws nothing, and without it Chromium, which gives a finger's press to the nearest control under the finger, gives a press on the near side of the arrow to the last chip
- The address is as it was: `kind` lists the kinds in the list, so a link from before opens the same list
- `src/kinds/` and `e2e/count-chips.spec.mjs` are the same in wyrmsearch, finsearch and expeditions; `test/count-chips.test.mjs` pins their checksums. What differs between the sites is in `e2e/count-chips.site.mjs`

### Guild and objective tiles
- `src/assets/tiles.json` is hand-written from the publisher's rulebooks: the 4-5 player side of 8 guild tiles and 11 objective faces, each with its source document and page. Tiles the rulebooks do not show in full (the Guild of Magicians, every 2-3 player side, the other objective faces) are left out on purpose
- Icons in the text use the same `[Icon]`, `[VP-n]` and `*bold*` syntax as the cards
- `src/tiles/tiles.js` joins cards and tiles into `entries` (tiles sort after the cards); App.js and Search.jsx list and index `entries`, so tiles are found by the text search and have their own type toggles
- Tile ids are strings (`guild-…`, `objective-…`), so they never collide with card ids; `cards.json` is unchanged, and the page description still counts cards only
- `test/tiles.test.mjs` checks counts per box, ids, sources and icon tokens

### Dragon silhouettes
- `public/silhouettes/<id>.webp` is the silhouette of the dragon with that card id: one grey shape on white, 450x685, no transparency. `src/assets/silhouettes.json` lists the ids that have one, `public/silhouettes/shapes.json` is the record of how each was cut, and `public/silhouettes/README.md` says how they were made and how to add one
- The shapes were cut from the publisher's card art by a script. The art, the script that reads it and the names of the publisher's files are not in the repository and must not be added, so a shape cannot be remade here. Never draw or generate a shape
- `src/card/DragonCard.jsx` draws the picture only when `useSilhouette(data.id)` says so (`src/silhouettes/silhouettes.js`), as a lazy `<img>` from the site's own folder; a dragon without one asks for nothing and is shown as before
- A picture that does not arrive (a weak signal at the table) must not leave the browser's broken-picture box on the card: the `<img>`'s `onError` calls `silhouetteMissing`, and `useSilhouette` then says no for that card, so its layer and its ⓘ are not drawn, and a credit that was open is forgotten (it must not open again by itself). The pictures are tried again when the browser says the connection is back (`online`). Anything new that draws a silhouette or its credit asks `useSilhouette` too
- The picture is multiplied (`mix-blend-mode`) onto `.silhouette-layer`, which holds a second copy of the card's paper and is cut to the picture's box; `src/card/DragonCard.css` says why. Outside that box the card is drawn as before, to the pixel; keep it so when the placing changes (the layer's `--shape-…` properties place both the picture and the cut). The rules that place it are nested in the dragon card's rule; the rule `.silhouette-layer { display: none }` at the top of that file keeps the picture away where nested rules are not read
- Where the shape stands: the layer's `--shape-…` properties put the middle of the box every shape was fitted into, (245, 325) of the 450x685 picture, at 48% of the card's width and 48% of its height, measured on the owner's printed cards (5 Dec 2026). The picture is 60% of the card's width wide. The printed dragon is about half as large again; at 60%, in this place, no shape lies under the points, the size, the eggs, the caves or the ability, and wider or further right the first shapes do
- `src/assets/silhouette-places.json` lists the few shapes whose visible part (half the shape's grey or more) lies further than 30 px of the picture, which is 4% of the card's width, from the middle of that box, with the move for each; `silhouettePlace` (`src/silhouettes/silhouettes.js`) hands the move to the layer as `--shape-right` and `--shape-down`. `node scripts/silhouette-places.mjs` writes the list from the pictures alone (it decodes them in the Chromium of the browser tests and opens no address); never edit it by hand. `test/silhouette-places.test.mjs` holds the rule's numbers and the list against the script, and `e2e/silhouette-places.spec.mjs` checks that the list is what the pictures give, reads the shape off the card's pixels at both window sizes (the measured dragons, the moved shapes, a sample of the rest) and goes through the whole list for a shape under another part of the card
- `src/silhouettes/SilhouetteCredit.jsx` is the credit: the ⓘ on the card's top left corner (App.js draws it in the card's slot, like the rulings marker on the right), its panel and the dialog with the credits of all. Its words say how the shapes were made ("cut from the publisher's card art by a script, with no drawing"), name no owner of the art themselves and point to the footer's notice; `test/silhouettes.test.mjs` holds them to that. Each is a text of the lookup, a sentence whole (see "Languages"), with Wingsearch's name put in as a value because it is written the same in every language; the picture's `alt` is empty, so it has no text. Back or Forward closes an open panel
- To add a shape: the file, its id in `silhouettes.json` (ascending) and its entry in `shapes.json` with size and SHA-256; `npm run test:data` checks the three against each other. Then run `node scripts/silhouette-places.mjs`, which says whether the new shape has to be moved
- `e2e/silhouettes.spec.mjs` goes through the whole list (every picture asked for once, from the site; none missing; nothing from another host) and checks the credit's keyboard, press area and contrast, a picture that does not arrive, and that no ⓘ meets the rulings marker of the card on its left where two cards in a row are closest (323 px of width; the ⓘ's `left` in `src/silhouettes/Silhouettes.css` is set by that). Because the pictures are lazy, `imagesSettled` in `e2e/fixtures.mjs` does not wait for one outside the window, and `scripts/visual-diff.mjs` asks for all of them before a capture

### Footer
- `src/footer/Footer.jsx` renders `SiteNote` (the links to the sister sites above the cards, visible at once) and `Footer` (after the last card, only once the whole list is shown, so infinite scroll does not push it away)
- The notice "This is not an official Stonemaier Games app and has no official connection to Wyrmspan" stands in the footer only, in the words of Wingsearch's footer: a plain line of its own, the last one before the "Analytics choice" link. `e2e/footer.spec.mjs` checks that nothing above the cards says it
- `src/footer/sites.json` is the shared list of the four card searches; keep it identical in wyrmsearch, finsearch and expeditions (`test/footer.test.mjs` pins it)

### Name suggestions
- When the text matches no entry at all, before any filter, `handleSearch` in Search.jsx shows the closest names instead, under a note that says they are a guess ("Nothing matches “mothdragn”. Showing the closest names instead."), so a typo at the table still finds its dragon. A text that matches anything keeps its own result, even an empty one after the filters
- `src/suggest/suggest.mjs` is the matcher: wingsearch's edit distance over runs of words of each name (dragons, guilds and objectives; caves have no name), six guesses chosen from the closest sixty after the panel's filters; the six closest with rulings are chosen apart, as `guessIdsWithRulings`, which App uses for the "Has rulings" switch and its count. `SuggestionNote.jsx` draws the note; App shows it above the cards
- `src/suggest/` and `scripts/typo-fixture.mjs` are the same in wyrmsearch, finsearch and expeditions; `test/typo-search.test.mjs` pins their checksums, measures the typo set in `test/fixtures/typo-search.json` and checks the control queries against `test/fixtures/typo-controls.json`, with the counts in `test/fixtures/typo-measured.json`. After an intended change to the card data, and only in that commit, run `node scripts/typo-fixture.mjs` and `UPDATE_TYPO_SNAPSHOT=1 npm run test:data`, and check the diff of the two fixtures (README, "Testing"). Never re-record them in a commit that changes the search code
- The text index is in `src/search/textSearch.mjs`, so the test runs the same search in Node

### Analytics and the consent banner
- Google Analytics is not in `public/index.html`. `src/consent/consent.js` loads Google's tag (the same snippet, the same id) only after the visitor presses "Accept"; before an answer and after "Decline" nothing is requested from Google
- The answer is kept in `localStorage` under `<site>.analytics-choice` (`granted` or `denied`, with the date) and asked again after 180 days, like wingsearch's banner; the card searches share the `navarog.github.io` origin, hence the site in the key. No cookie is written for it
- `src/consent/ConsentBanner.jsx` sits in the page between the search panel and the cards, so it never covers them; the footer's "Analytics choice" button brings it back
- `src/consent/` and `e2e/consent.spec.mjs` are the same in wyrmsearch, finsearch and expeditions; `test/consent.test.mjs` pins their checksums and this site's measurement id

### Languages
- The site ships English only; `src/i18n/` is the plumbing for more (README, "Languages"). Every text of the interface goes through the lookup: `const t = useT()` in a component, then `t("Close")`, `t("Team {number}", { number })`, `t.plural(count, one, other)`, `t.rich(text, { tag: (parts, key) => … })`, `t.symbol(name)` for the `alt` of a card symbol, `t.upper(text)`, `t.list(words)` for "a, b and c" by the language's rule. A note after a bar tells apart two texts that read the same in English (`"mechs|after the number on its chip"`); it is never shown. `t.rich` gives a list of pieces with each value a piece of its own, which is how the page was put together before; the links above the cards and in the footer go through it (`{game} cards` in `src/footer/Footer.jsx`), because a browser draws the line under a link piece by piece, and only from the same pieces are they drawn to the pixel as they were
- English is what the code says: a text is looked up by its English wording. Call the lookup `t` and write the text out in double quotes where it is looked up; `node scripts/i18n-texts.mjs` lists the texts from that, and `test/i18n.test.mjs` fails on a call that names no text. A table of labels is a function of `t` (`personalityWords(t)` in `src/card/Card.jsx`); so are the words of each count chip (`says(t)` in `KINDS`)
- A language is `public/i18n/<code>.js`, named in `public/i18n/languages.js` (empty today), fetched by the browser's `import()` only when an address asks for it (`src/i18n/files.js`, a part of its own because a browser too old for `import()` cannot read a script that holds one). `src/search/catalogue.js` lays its card texts over the English cards by id and builds the text index and the name suggestions from them; App hands that catalogue to `handleSearch` as its state
- `lang` is a parameter of the view (`src/search/address.mjs`): an address that names a language is shown in it, one with a search text and no language is English, and `lang` is written only where the address would be read as another language without it
- Google's tag must learn nothing of the language. The five guards of the address cover `lang`. Two more ways: the tag reports the address of a clicked link to another site, so no link may hold the language (use a button that builds the address when pressed); and it reads the page's title, so the title is the same in every language: never set `document.title`, and keep the title, the description and the preview texts in `public/index.html` out of the lookup
- `src/i18n/`, `scripts/i18n-texts.mjs`, `e2e/made-up-language.mjs` and `test/i18n.test.mjs` are the same in wyrmsearch, finsearch and expeditions (the test pins the checksums). `e2e/i18n.spec.mjs` runs the site in a made-up language that lives in the tests only; a new text that does not go through the lookup fails it
