# Getting Started with Create React App

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Contributors

Wyrmsearch is made and maintained by [@navarog](https://github.com/navarog).

[@fadeltd](https://github.com/fadeltd) built the dragon card filters (size, resource cost, ability
type and cave) and the sort orders ([#3](https://github.com/navarog/wyrmsearch/pull/3)), and
corrected the ability type of Pugnacious Amphiptere and Sagacious Spitter
([#6](https://github.com/navarog/wyrmsearch/pull/6)).

The same list is in [CONTRIBUTORS.md](CONTRIBUTORS.md). Contributions are welcome: open an issue
or a pull request.

## Fonts

Card and interface text is set in [Barlow Condensed](https://github.com/jpt/barlow) by Jeremy Tribby
and card names in [Amarante](https://github.com/google/fonts/tree/main/ofl/amarante) by Sorkin Type,
both under the SIL Open Font License 1.1. Both are served from the site itself, not from Google
Fonts. The font files, their licences and where they come from are in
[src/assets/fonts](src/assets/fonts/README.md).

## Dragon silhouettes

The grey shape in the middle of a dragon card is a silhouette of the card's dragon, in the style of
the bird silhouettes on Wingsearch. The shapes are outlines cut from the publisher's card art by a
script, with no drawing. The cards' own art is not shown on the site and is not in this repository.
The pictures, the record of how each one was cut and the full account of how they were made are in
[public/silhouettes](public/silhouettes/README.md). Not every dragon has a silhouette yet; a dragon
without one is shown as before, and so is a dragon whose picture does not arrive. On the site the
credit is behind the small "i" on the top left corner of a card that shows one.

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can't go back!**

If you aren't satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you're on your own.

You don't have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn't feel obligated to use this feature. However we understand that this tool wouldn't be useful if you couldn't customize it when you are ready for it.

## Testing

There are three kinds of checks. None of them changes the app.

**Card data** (`test/`, Node's built-in test runner, no browser):

```sh
npm run test:data
```

This runs every `test/**/*.test.mjs` file. `test/data-contract.test.mjs`
checks `src/assets/cards.json` against what the app reads: required fields and allowed values, unique ids, an icon file for every `[Icon]` in card text, no unused image files, and card counts against the publisher's component lists.
`test/fixtures/card-ids.json` records which card each id means. If a change
to an existing id is intended (a corrected name, say), update it with
`UPDATE_CARD_IDS=1 npm run test:data` and commit the file. Adding cards needs
no update. Known data problems are listed at the top of
`test/data-contract.test.mjs`; delete an entry once the card is fixed.
`test/tiles.test.mjs` checks the guild and objective tiles in
`src/assets/tiles.json`, which are not cards and stay out of the data contract.

**The footer and the sister sites.** `src/footer/sites.json` lists the four
card searches (Wingspan, Wyrmspan, Finspan, Expeditions) with their
addresses. The same file is in the wyrmsearch, finsearch and expeditions
repos, and `test/footer.test.mjs`, also the same in all three, pins the whole
list. To change an address, change `sites.json` and the list in
`test/footer.test.mjs` in all three repos.

**Browser smoke tests** (`e2e/`, Playwright) against the production build,
served locally under `/wyrmsearch/`, at 1280×800 and 390×844:

```sh
npx playwright install chromium   # once; on a fresh Linux machine add --with-deps
npm run build
npm run test:e2e
```

They block Google Analytics, so a test run never sends a hit, and fail on
console errors or broken requests for the site's own files.

`e2e/consent.spec.mjs` checks the analytics question: no request to Google
before an answer or after "Decline", the tag after "Accept", the answer kept
after a reload, the footer link that asks again, the keyboard, and that the
banner covers neither the search box nor the first row of cards.
`src/consent/` and that spec are the same in the three React repos;
`test/consent.test.mjs` pins them, like the footer's list of sites.
`test/consent-words.test.mjs` holds the sentence in that banner to what
Google's tag sends by itself. The sentence describes the tag as Google served
it on 4 Dec 2026 at 09:34 UTC, with "Enhanced measurement" switched off in
the Analytics property: a page view on each page load and the time spent on
the page when it is left, each with the address without the search and the
filters (the next paragraph says why). If a module of Enhanced measurement
is switched on again the tag sends more (scrolling and clicks on links to
other hosts, when the modules were on that morning), and the sentence has to
be measured and written again. The test fails if the sentence promises that
nothing else is collected, or that nothing is sent after "Decline": a later
"Decline" from the footer does not stop a hit the tag already holds.

`test/address.test.mjs`, `test/address-guards.test.mjs` and
`e2e/address.spec.mjs` check the view in the address. The search text, every
filter, the sorting and "Has rulings" are kept in the query string
(`?find=cache&kind=dragon&sort=vp&order=desc`), so a link shows the same
list, a reload keeps it, and Back and Forward step through the changes. The
data tests cover writing and reading (`src/search/address.mjs`): every switch
there and back, defaults left out, broken values ignored, parameters of
others kept letter for letter, old links that name the search text `q`, and
no parameter with a name that Google's tag reads from the address bar as a
search. The browser test covers a reload, a copied address in a fresh
browser, Back and Forward, old links, and a browser that refuses to change
the address. It also checks that Google Analytics is told nothing of the
view: in place of Google's tag, which a test must not load, a stand-in
reports every address it is given or can see, the ways Google's tag for this
site was seen to learn of one, and it is told the address without the view.
`CLAUDE.md`, "View in the address", says how that is kept.

`test/count-chips.test.mjs` and `e2e/count-chips.spec.mjs` check the count
chips beside the search field. With every kind in the list a click on a chip
shows its kind alone; after that a click adds a kind or takes one out, and
taking out the last one brings all back. The line under the chips says in
words which kinds are shown and has "Show all"; a search that finds nothing
because its matches are of a kind that is not in the list says so above the
cards and offers that kind in one click. The data test covers the rule for
every selection (`src/kinds/kinds.mjs`), the words the page says, and that
every click leaves a view the address writes and reads back as before. The
browser test clicks every chip at both sizes and with the keyboard, reads
the names and states a screen reader is given, measures the contrast of the
chips' text in every state and of the line round a picked chip (with
`e2e/contrast.mjs`, see below), clicks each chip at its middle on a first
visit, checks that the chips do not move when the line under them comes and
that a press on a chip shuts its tooltip, and opens links that leave kinds
out. `src/kinds/` and that spec are the same in the
three React repos and pinned by the data test; `e2e/count-chips.site.mjs`
holds what differs between them.

`test/typo-search.test.mjs` checks the name suggestions (`src/suggest/`):
when a search finds nothing, the closest names are shown under a note that
says they are a guess. It runs the site's own text search over the typo set
in `test/fixtures/typo-search.json` (misspellings of every name, made by
`node scripts/typo-fixture.mjs`) and fails if fewer of them find their entry
than when the suggestions were added, or if a control query returns anything
other than what it did before (`test/fixtures/typo-controls.json`).
`src/suggest/` and `scripts/typo-fixture.mjs` are the same in the three React
repos and pinned by that test; `e2e/typo-search.spec.mjs` checks the note in
the browser.

After an intended change to the card data (a new card or tile, a corrected
name) that test fails on purpose, because the typo set, its counts and the
control results move. In the commit that changes the data, and never in one
that changes the search code, run:

```sh
node scripts/typo-fixture.mjs             # rewrite the typo set
UPDATE_TYPO_SNAPSHOT=1 npm run test:data  # re-record test/fixtures/typo-measured.json and typo-controls.json
```

and read the diff of those two files: it shows what the data change did to
the search. The test itself, the same in the three repos, does not change.

`e2e/readable-text.spec.mjs` checks that the search panel's own text can be
read: the field's label and hint while the field is in use, and every label
and button of the filter panel as it opens, with every group cleared, with
every chip switched on and with the pointer over "Clear". It reads the
colours the browser computed for each text and for the ground under it and
requires the contrast line of WCAG 2: 4.5:1, or 3:1 for large text. A button
that cannot be pressed has no line there and is left out; the count chips
beside the field and the faces of the cards are not looked at. A text the
reading cannot judge fails the check too: one over a picture or a gradient,
or one whose colour is written in a way it does not read (`oklch()`, for one).
`e2e/contrast.mjs` does the reading, and `e2e/contrast.spec.mjs` holds it
against colours whose contrast is known; both are the same in the three React
repos and pinned by `test/readable-text.test.mjs`.

`test/silhouettes.test.mjs` and `e2e/silhouettes.spec.mjs` check the dragon
silhouettes. The data test holds three things together: the list of ids the
site reads (`src/assets/silhouettes.json`), the pictures in
`public/silhouettes/` and the record beside them. Every listed dragon has a
picture and every picture a listed dragon, every picture is a WebP of 450×685
without transparency, and neither the record nor the README there names a
file of the publisher's. The browser test goes through the whole list and
checks that every listed dragon's picture is asked for once, from the site
itself, that a dragon without one, a cave card and a tile ask for nothing,
and that nothing is asked of another host, before the analytics question is
answered or after. It also checks that the picture takes no room and changes
no pixel of the card outside its own box, and the credit behind the "i": the
keyboard, Escape, the size of the area a finger can press (on a narrow window
and on a wide one used with a finger), the contrast of its words, that
nothing covers it on a first visit, and that it does not meet the rulings
marker of the card beside it on the narrowest window with two cards in a row.
A picture that does not arrive, because its request fails or is answered 404
or the connection is gone, must leave no broken-picture box: the card is then
shown without a silhouette and without the "i", and the pictures are tried
again when the connection is back. And where nested style rules are not read,
the picture is not drawn at all.

The pictures are lazy (`loading="lazy"`): the browser asks for one when its
card comes near the window. So `imagesSettled` in `e2e/fixtures.mjs` does not
wait for a lazy picture outside the window, and the visual comparison below
asks for all of them before it takes a capture.

**Visual comparison** of two builds, for example `master` and your branch.
It takes the same screenshots of both, then writes
`visual-diff-report/index.html` with the images side by side and the share
of changed pixels per view. It only reports; it does not fail. It compares
pixel by pixel without lining content up, so a small shift high on the page
(a taller header, say) marks everything below it as changed; the side-by-side
images show the cause. Now and then the dotted dividers on hatchling cards
come out slightly different between two runs of the same build (seen once in
twelve runs); a thin dotted red line there is not a real change.

```sh
git worktree add ../wyrmsearch-base master
(cd ../wyrmsearch-base && npm ci && npm run build)
npm run build
npm run visual:diff -- --base ../wyrmsearch-base/build --head build
git worktree remove ../wyrmsearch-base
```

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `npm run build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)
