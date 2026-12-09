// The site in another language (src/i18n, README "Languages"). The language
// here is made up and lives in the tests, whatever languages the site ships
// (e2e/languages.spec.mjs tries those): e2e/made-up-language.mjs builds it
// from the site's own texts and cards and answers the browser's requests
// for its files. What is tested is the plumbing: every text of the
// interface goes through the lookup, the cards' texts are laid over the
// English ones, `lang` in the address follows the rules, Google's tag
// learns nothing of the language, and a visit in English asks for no
// language's file. Runs at 1280x800 and 390x844; the count chips are tried
// at 1000x800 as well.
import { readdirSync, readFileSync } from "node:fs";
import * as fixtures from "./fixtures.mjs";
import {
  CODE,
  SENTENCE_END,
  languageFile,
  languageTests,
  madeUp,
  madeUpCardText,
  rulingTexts,
  speak,
} from "./made-up-language.mjs";

const { test, expect, openFilters, pageAtRest } = fixtures;

const readJson = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const cards = readJson("src/assets/cards.json");
const tiles = readJson("src/assets/tiles.json");
const rulings = readJson("src/assets/rulings.json");

// The language's texts for every entry, by its id: a card's name and
// ability, and the ability of each printing of a card that was printed
// twice; a tile's name, note and rows (src/search/catalogue.js).
const cardTexts = Object.fromEntries([
  ...cards.map((card) => [
    card.id,
    {
      ...(card.name && { name: madeUp(card.name) }),
      ...(card.ability && { ability: madeUpCardText(card.ability) }),
      ...(card.printings && { printings: card.printings.map((printing) => ({ ability: madeUpCardText(printing.ability) })) }),
    },
  ]),
  ...tiles.map((tile) => [
    tile.id,
    {
      name: madeUp(tile.name),
      ...(tile.note && { note: madeUpCardText(tile.note) }),
      ...(tile.rows && { rows: tile.rows.map((row) => ({ text: madeUpCardText(row.text) })) }),
    },
  ]),
]);

const file = languageFile({
  // A symbol is named by its file in src/assets/icons.
  symbols: readdirSync(new URL("../src/assets/icons", import.meta.url))
    .filter((name) => name.endsWith(".svg"))
    .map((name) => name.replace(/\.svg$/, "")),
  cards: cardTexts,
});

const entries = (page) => page.locator(".card-slot");
const searchBox = (page) => page.getByRole("textbox");
const inTheLanguage = async (page, address) => {
  await speak(page, { file, rulings: rulingTexts() });
  await page.goto(`./?lang=${CODE}&${address}`);
  await expect(page.locator("html")).toHaveAttribute("lang", CODE);
  await expect(entries(page).first()).toBeVisible();
};
const find = (text) => `find=${encodeURIComponent(text)}`;

languageTests(fixtures, {
  file,
  rulings: rulingTexts(),
  ready: (page) => entries(page).first(),
  searchBox,
  word: "cache",
  short: "kind=guild",
  views: [
    { name: "the first dragons, with the panel open and the question shown", address: "", open: openFilters },
    { name: "the cave cards", address: "kind=cave" },
    {
      name: "the guilds and the objectives, down to the footer",
      address: "kind=guild,objective",
      open: (page) => expect(page.getByRole("contentinfo")).toBeVisible(),
    },
    {
      name: "the closest names for a misspelt one",
      address: find(madeUp("mothdragn")),
      open: (page) => expect(page.locator(".suggestion-note")).toContainText(madeUp("Nothing matches")),
    },
    {
      name: "a dragon that was printed twice, with both printings",
      address: find(madeUp("Titanic Coatl")),
      open: (page) => expect(page.locator(".dragon-card .printing-box")).toHaveText([madeUp("BASE GAME"), madeUp("DRAGON ACADEMY")]),
    },
    {
      name: "the caves that were printed twice, with both printings",
      address: find(madeUp("opponent gains 1 benefit")),
      open: (page) => expect(page.locator(".cave-card .printing-box").first()).toHaveText(madeUp("BASE GAME")),
    },
    {
      name: "the rulings of a card",
      address: "rulings=on",
      open: async (page) => {
        await page.locator(".rulings-badge").first().click();
        await expect(page.getByRole("dialog")).toBeVisible();
      },
    },
    {
      name: "the credit of a dragon's silhouette",
      address: "",
      open: async (page) => {
        await page.locator(".silhouette-info").first().click();
        await expect(page.locator(".silhouette-credit")).toBeVisible();
      },
    },
    {
      name: "the credits of all silhouettes",
      address: "",
      open: async (page) => {
        await page.locator(".silhouette-info").first().click();
        await page.locator(".silhouette-credit-all").click();
        await expect(page.locator(".silhouette-credits")).toBeVisible();
      },
    },
  ],
  // What stays English, by name: the titles of the rulebooks a tile is
  // from, who gave a ruling, and the sister site that the credits of the
  // silhouettes name.
  allow: {
    texts: [
      ...new Set(tiles.map((tile) => tile.source.document)),
      ...new Set(Object.values(rulings).flat().flatMap((ruling) => ruling.sources.map((source) => source.author))),
      "Wingsearch",
    ],
  },
});

// The places that used to read English as a pattern.

test("the personalities are highlighted by the language's own words for them", async ({ page }) => {
  const card = cards.find((entry) => / SHY /.test(entry.ability || ""));
  await inTheLanguage(page, find(madeUp(card.name)));
  await expect(entries(page)).toHaveCount(1);
  await expect(page.locator(".dragon-card .highlight-shy")).toHaveText(madeUp("SHY"));
  // The name is printed in capitals, by the language's own rules.
  await expect(page.locator(".dragon-card .upper-container")).toHaveText(madeUp(card.name.toUpperCase()));
});

test("a hatchling's ability is cut where the language ends a sentence", async ({ page }) => {
  const card = cards.find((entry) => entry.size === "Hatchling" && entry.ability.split(".").filter((part) => part.trim()).length === 3);
  await page.goto(`./?${find(card.name)}`);
  await expect(entries(page)).toHaveCount(1);
  await expect(page.locator(".ability-hatchling")).toHaveCount(3);
  await pageAtRest(page);

  await inTheLanguage(page, find(madeUp(card.name)));
  await expect(entries(page)).toHaveCount(1);
  await expect(page.locator(".ability-hatchling")).toHaveCount(3);
  await expect(page.locator(".hatchling-ability-text").first()).toHaveText(new RegExp(`${SENTENCE_END}$`));
});

test("the sentence that waives a dragon's cost ends where the language ends it", async ({ page }) => {
  const card = cards.find((entry) => entry.ignoreCost === "x" && entry.ability.split(".").filter((part) => part.trim()).length > 1);
  const [first] = card.ability.split(".");
  await inTheLanguage(page, find(madeUp(card.name)));
  await expect(entries(page)).toHaveCount(1);
  await expect(page.locator(".first-sentence-text")).toHaveText(`${madeUp(first)}${SENTENCE_END}`);
  await expect(page.locator(".ability-remaining-text")).toBeVisible();
});

// A text the language's file does not carry is the English one, and the
// page draws it as the English page does: cut where English ends a
// sentence, with its symbols named in English, and its element says that it
// is English (src/i18n/provenance.mjs). The made-up language here leaves
// out the ability of one hatchling, has no part for another, and leaves out
// the goal of an objective tile, which is a text though the file calls it
// a name.
const cutInThree = cards.filter((entry) => entry.size === "Hatchling" && !entry.printings && entry.ability.split(".").filter((part) => part.trim()).length === 3);
const [lacking, carried, absent] = cutInThree;
const [goal, otherGoal] = tiles.filter((tile) => tile.type === "Objective");
const leaving = {
  ...file,
  cards: Object.fromEntries(
    Object.entries(cardTexts)
      .filter(([id]) => id !== String(absent.id))
      .map(([id, { ability, name, ...rest }]) => [
        id,
        { ...rest, ...(name && id !== goal.id && { name }), ...(ability && id !== String(lacking.id) && { ability }) },
      ])
  ),
};
const said = (element) => ({ lang: element.getAttribute("lang"), dir: element.getAttribute("dir"), noted: element.hasAttribute("data-translation") });
// How the one dragon on screen draws its ability, and what its texts' elements say of their language.
const drawn = (page) =>
  entries(page).evaluate((place) => {
    const says = (element) => ({ lang: element.getAttribute("lang"), dir: element.getAttribute("dir"), noted: element.hasAttribute("data-translation") });
    const ability = place.querySelector(".lower-container .ability");
    return {
      ability: says(ability),
      name: says(place.querySelector(".upper-container")),
      sentences: ability.querySelectorAll(".ability-hatchling").length,
      symbols: [...ability.querySelectorAll("img")].map((symbol) => symbol.alt),
      html: ability.innerHTML,
    };
  });
const NOTHING_SAID = { lang: null, dir: null, noted: false };
const ENGLISH_TEXT = { lang: "en", dir: "ltr", noted: false };

test("a text the language does not carry is drawn as the English page draws it and says that it is English, and one it carries is not", async ({ page }) => {
  // The English page: the ability in its three sentences, and no word about a language on any element.
  const english = {};
  for (const card of [lacking, carried, absent]) {
    await page.goto(`./?${find(card.name)}`);
    await expect(entries(page)).toHaveCount(1);
    english[card.id] = await drawn(page);
    expect([english[card.id].ability, english[card.id].name]).toEqual([NOTHING_SAID, NOTHING_SAID]);
    expect(english[card.id].sentences).toBe(3);
  }
  await pageAtRest(page);

  await speak(page, { file: leaving, rulings: rulingTexts() });
  const inTheLanguageOf = async (address) => {
    await page.goto(`./?lang=${CODE}&${address}`);
    await expect(page.locator("html")).toHaveAttribute("lang", CODE);
    await expect(entries(page).first()).toBeVisible();
  };

  // The ability the file leaves out: English, drawn to the letter as on the English page.
  await inTheLanguageOf(find(madeUp(lacking.name)));
  await expect(entries(page)).toHaveCount(1);
  const left = await drawn(page);
  expect(left.ability).toEqual(ENGLISH_TEXT);
  expect(left.sentences).toBe(3);
  await expect(page.locator(".hatchling-ability-text").first()).toHaveText(/\.$/);
  expect(left.symbols).toEqual(english[lacking.id].symbols);
  expect(left.html).toBe(english[lacking.id].html);
  // The name the file has for that dragon is the language's, as it was.
  expect(left.name).toEqual(NOTHING_SAID);
  await expect(page.locator(".dragon-card .upper-container")).toHaveText(madeUp(lacking.name.toUpperCase()));

  // An ability the file carries: cut where the language ends a sentence, its symbols named in the language.
  await inTheLanguageOf(find(madeUp(carried.name)));
  await expect(entries(page)).toHaveCount(1);
  const whole = await drawn(page);
  expect(whole.ability).toEqual(NOTHING_SAID);
  expect(whole.sentences).toBe(3);
  await expect(page.locator(".hatchling-ability-text").first()).toHaveText(new RegExp(`${SENTENCE_END}$`));
  expect(whole.symbols.every((name) => !/[A-Za-z]/.test(name))).toBe(true);

  // A dragon the file has no part for: its ability is English; its name stays English
  // and nothing is said of it, as of every dragon's name on this site.
  await inTheLanguageOf(find(absent.name));
  await expect(entries(page)).toHaveCount(1);
  const none = await drawn(page);
  expect([none.ability, none.name]).toEqual([ENGLISH_TEXT, NOTHING_SAID]);
  expect(none.html).toBe(english[absent.id].html);

  // An objective's goal is a text: left out, it says that it is English, and the goal beside it, carried, does not.
  await inTheLanguageOf("kind=objective");
  const goalOf = (text) => page.locator(".objective-name").filter({ hasText: text });
  await expect(goalOf(goal.name)).toHaveCount(1);
  expect(await goalOf(goal.name).evaluate(said)).toEqual(ENGLISH_TEXT);
  await expect(goalOf(madeUp(otherGoal.name))).toHaveCount(1);
  expect(await goalOf(madeUp(otherGoal.name)).evaluate(said)).toEqual(NOTHING_SAID);

  // None of them has a note: the file says of no text that it is not the printed edition's.
  await expect(page.locator("[data-translation]")).toHaveCount(0);
});

test("the search looks in the language's texts, and finds as many as the English one", async ({ page }) => {
  const counters = () => page.locator(".search-count").allInnerTexts();
  await page.goto(`./?${find("cache")}`);
  await expect(entries(page).first()).toBeVisible();
  const english = await counters();
  await pageAtRest(page);

  await inTheLanguage(page, find(madeUp("cache")));
  expect(await counters()).toEqual(english);
  // The English word finds nothing in it, and a name close to it is not a
  // guess either.
  await searchBox(page).fill("cache");
  await expect(entries(page)).toHaveCount(0);
});

test("a card that was printed twice shows both printings in the language, and is found by the words of either", async ({ page }) => {
  const card = cards.find((entry) => entry.printings && entry.name === "Titanic Coatl");
  const [first, second] = card.printings;
  // Words that only one of the two printings has.
  for (const text of ["set of dragon sizes", "fledgling, small"]) {
    await inTheLanguage(page, find(madeUp(text)));
    await expect(entries(page)).toHaveCount(1);
    await expect(page.locator(".dragon-card .upper-container")).toHaveText(madeUp(card.name.toUpperCase()));
    await expect(page.locator(".dragon-card .printing-box")).toHaveText([madeUp("BASE GAME"), madeUp("DRAGON ACADEMY")]);
    // Each printing's own words, in the card's order, ended as the language ends a sentence.
    const words = await page.locator(".dragon-card .printing-words").allTextContents();
    expect(words.map((text) => text.replace(/\s+/g, " ").trim())).toEqual(
      [first, second].map((printing) =>
        madeUpCardText(printing.ability)
          .replace(/\[VP-(\d+)\]/g, "$1")
          .replace(/\[[^\]]*\]/g, "")
          .replace(/\*/g, "")
          .replace(/\s+/g, " ")
          .trim()
      )
    );
    expect(words.every((text) => text.endsWith(SENTENCE_END))).toBe(true);
    await pageAtRest(page);
  }
});

test("a ruling the language has no text for is shown in English", async ({ page }) => {
  const [first, ...rest] = Object.entries(rulingTexts());
  await speak(page, { file, rulings: Object.fromEntries(rest) });
  const cardId = Object.keys(rulings).find((id) => rulings[id].some((ruling) => ruling.id === first[0]));
  const card = [...cards, ...tiles].find((entry) => String(entry.id) === cardId);
  const english = rulings[cardId].find((ruling) => ruling.id === first[0]).text;
  await page.goto(`./?lang=${CODE}&${card.name ? find(madeUp(card.name)) : find(card.number)}`);
  await expect(page.locator("html")).toHaveAttribute("lang", CODE);
  await page.locator(".rulings-badge").first().click();
  const texts = page.getByRole("dialog").locator(".rulings-list li > p:first-child");
  await expect(texts.filter({ hasText: english })).toHaveCount(1);
  expect(rulings[cardId].length - 1).toBe(await texts.filter({ hasText: /[Ａ-ｚ]/ }).count());
});
