// Where a dragon's ability begins (README, "Languages").
//
// The place of a dragon's ability is the card's lower part, under the torn
// line and the personality's band, which are printed in the card's paper.
// The English words were set to that place. The words a language gives can
// be a row or two longer; the place then grew up the card, and its first
// rows lay on the band's word and along the line. So a card that shows a
// language's words is fitted to its place (src/card/fit.js).
//
// Every dragon of the list is read here, in English and in every language
// the site ships (e2e/languages.site.mjs, so a language that is added is
// read too), at both window sizes:
// - the first letters of the ability begin under the lowest pixel of the
//   line and the band, which is read from the card's own paper;
// - the ability's place begins where its share of the card's height puts
//   it, which is where a dragon with a short ability has it. English is
//   drawn as it was set and is not fitted: one English ability is taller
//   than its place by less than a row (SET_HIGHER), its letters under the
//   line all the same;
// - no ability's letters are smaller than those of a card with two
//   printings, the smallest a dragon's ability is set in
//   (src/printings/Printings.css), and no word reaches past the card.
// One ability in made-up words, a row taller than the tallest that ships,
// is held to the same. It is also what the last tests are made of: what
// arrives or changes after a card is drawn (a symbol's file, a font, the
// window's width) has the place fitted again.
//
// What is not seen here is what a symbol draws: its box is larger than its
// drawing, and a first row with a symbol has the box above the line's
// lowest pixel on the English page too. A symbol is held by its row: a
// place that begins where it should has its first row under the line. A
// points symbol is drawn larger than its row, as it is printed, and on a
// few cards, English ones among them, its hook touches the lowest pixels of
// the line. No test looks at that.
import { readFileSync } from "node:fs";
import * as fixtures from "./fixtures.mjs";
import ships from "./languages.site.mjs";
import { CODE, SENTENCE_END, languageFile, speak } from "./made-up-language.mjs";

const { test, expect, expectHealthyPage, pageAtRest } = fixtures;

const cards = JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8"));
const DRAGONS = cards.filter((card) => card.type === "Dragon");

// A dragon with one printing and a short ability beside one symbol: its
// ability has the place every dragon's ability has (as in
// e2e/printings.spec.mjs).
const plain = DRAGONS.filter((card) => !card.printings && !["Hatchling", "Fledgling"].includes(card.size) && card.ignoreCost !== "x").sort(
  (a, b) => a.ability.length - b.ability.length || a.number - b.number
)[0];

// The English abilities that are taller than their place, by the card's
// number, with how far the place may begin above its usual start, in px.
// Regal Ice Dragon's is, at the phone's width only: by 1.6 px there.
const SET_HIGHER = { 260: 2 };

const HALF = 0.5; // px: where two boxes meet, a browser may round each its own way
// How far a place may begin above its usual start, in px. The fit leaves an
// ability as it is that is taller than its place by half a pixel or less
// (src/card/fit.js).
const LEFT = 2 * HALF;
// Where the line and the band are looked for in a paper, as shares of its
// height, and what is not plain paper there: a pixel with no channel as
// bright as `dark`, or with its channels further apart than `colour` of the
// brightest. The plain paper's darkest pixel has a channel of 227, and its
// channels are 0.14 apart at most.
const PAPER = { from: 0.5, to: 0.85, dark: 200, colour: 0.25 };

/**
 * In the page: every dragon card's ability, as it stands on its card. In px
 * from the card's top: where the place begins (`top`), where the capitals
 * of the first row of letters begin (`letters`) and where the line and the
 * band of the card's paper end (`line`). `lettersShare` is the size of the
 * ability's letters as a share of the card's width, `past` how far a word
 * or symbol reaches past the card's inside, in px, and `english` whether
 * the words are English ones.
 */
const read = async (paper) => {
  // The row under the lowest pixel of the line and the band, by the paper's address.
  const ends = new Map();
  const endOf = async (address) => {
    if (!ends.has(address)) {
      const picture = new Image();
      picture.src = address;
      await picture.decode();
      const canvas = document.createElement("canvas");
      canvas.width = picture.naturalWidth;
      canvas.height = picture.naturalHeight;
      const context = canvas.getContext("2d");
      context.drawImage(picture, 0, 0);
      const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
      let end = 0;
      for (let y = Math.ceil(paper.to * height) - 1; y >= Math.floor(paper.from * height) && !end; y--) {
        for (let x = 0; x < width && !end; x++) {
          const at = (y * width + x) * 4;
          const most = Math.max(data[at], data[at + 1], data[at + 2]);
          const least = Math.min(data[at], data[at + 1], data[at + 2]);
          if (data[at + 3] > 127 && (most < paper.dark || (most - least) / most > paper.colour)) end = y + 1;
        }
      }
      ends.set(address, { end, width, height });
    }
    return ends.get(address);
  };
  // How far the capitals begin under the top of a row's box, by the font:
  // the line the letters stand on is where the browser has it at this size
  // (whole pixels under the box's top, in this Chromium), and the capitals
  // are as high over it as the font draws them. Their height is measured
  // on a large letter, where no pixel rounds it.
  const pen = document.createElement("canvas").getContext("2d");
  const LARGE = 1000;
  const capitals = new Map();
  const capitalsOf = (element) => {
    const style = getComputedStyle(element);
    const face = `${style.fontStyle} ${style.fontWeight}`;
    const font = `${face} ${style.fontSize} ${style.fontFamily}`;
    if (!capitals.has(font)) {
      pen.font = font;
      const line = pen.measureText("H").fontBoundingBoxAscent;
      pen.font = `${face} ${LARGE}px ${style.fontFamily}`;
      const high = pen.measureText("H").actualBoundingBoxAscent / LARGE;
      capitals.set(font, line - high * parseFloat(style.fontSize));
    }
    return capitals.get(font);
  };

  const out = [];
  for (const card of document.querySelectorAll(".cards-container .dragon-card")) {
    const box = card.getBoundingClientRect();
    const style = getComputedStyle(card);
    const border = parseFloat(style.borderTopWidth) || 0;
    const width = box.width - 2 * border;
    const height = box.height - 2 * border;
    const place = card.querySelector(".lower-container");
    const ability = place.querySelector(".ability");
    // The paper covers the card's inside from its top left corner.
    const address = /url\("?([^")]+)"?\)/.exec(style.backgroundImage)?.[1];
    const picture = address ? await endOf(address) : null;
    const line = picture ? border + picture.end * Math.max(width / picture.width, height / picture.height) : NaN;
    let letters = Infinity;
    let past = -Infinity;
    const walker = document.createTreeWalker(ability, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.nodeValue.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const under = capitalsOf(node.parentElement);
      for (const row of range.getClientRects()) {
        if (!row.width || !row.height) continue;
        letters = Math.min(letters, row.top + under - box.top);
        past = Math.max(past, box.left + border - row.left, row.right - (box.right - border), row.bottom - (box.bottom - border));
      }
    }
    for (const symbol of ability.querySelectorAll("img")) {
      const at = symbol.getBoundingClientRect();
      if (at.width && at.height) past = Math.max(past, box.left + border - at.left, at.right - (box.right - border), at.bottom - (box.bottom - border));
    }
    out.push({
      number: Number(card.querySelector(".number").textContent),
      name: card.querySelector(".upper-container").textContent,
      cardHeight: box.height,
      top: place.getBoundingClientRect().top - box.top,
      letters,
      line,
      lettersShare: parseFloat(getComputedStyle(place).fontSize) / width,
      twice: place.classList.contains("printed-twice"),
      past,
      english: document.documentElement.lang === "en" || ability.getAttribute("lang") === "en",
    });
  }
  return out;
};

/** The whole list of dragons, in `language` ("en" or a language's code). */
async function allDragons(page, language) {
  await page.goto(`./?kind=dragon${language === "en" ? "" : `&lang=${language}`}`);
  // The page says its language as the language's file writes it ("pt-BR").
  await expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${language}$`, "i"));
  await expect(page.locator(".dragon-card").first()).toBeVisible();
  // The list shows thirty more each time its end is reached.
  await expect
    .poll(() => page.evaluate(() => (window.scrollTo(0, document.documentElement.scrollHeight), document.querySelectorAll(".dragon-card").length)), { intervals: [50], timeout: 60_000 })
    .toBe(DRAGONS.length);
  await pageAtRest(page);
}

/**
 * What is wrong with where the abilities of `list` stand (read): each by
 * its dragon. `usual` is where the place of the plain dragon begins at this
 * width, and `least` the smallest letters a dragon's ability is set in, as
 * a share of the card's width.
 */
function problemsOf(list, { usual, least }) {
  const problems = [];
  for (const card of list) {
    const hold = (right, what) => {
      if (!right) problems.push(`${card.number} ${card.name}: ${what}`);
    };
    hold(card.letters > card.line, `the first letters begin ${(card.line - card.letters).toFixed(1)} px above the end of the torn line`);
    const above = usual - card.top;
    const may = (card.english && SET_HIGHER[card.number]) || LEFT;
    hold(above <= may, `the ability's place begins ${above.toFixed(1)} px above its usual start`);
    hold(card.lettersShare >= least - 0.0001, `letters of ${(card.lettersShare * 100).toFixed(2)}% of the card's width, smaller than the smallest of ${(least * 100).toFixed(2)}%`);
    hold(card.past <= HALF, `a word or a symbol reaches ${card.past.toFixed(1)} px past the card`);
  }
  return problems;
}

/** What `problemsOf` holds the list of a page against, read from that list. */
function measureOf(list) {
  const usual = list.find((card) => card.number === plain.number).top;
  const least = Math.min(...list.filter((card) => card.twice).map((card) => card.lettersShare));
  return { usual, least };
}

for (const language of ["en", ...ships.languages.map((entry) => entry.code)]) {
  test(`every dragon's ability begins under the torn line: ${language}`, async ({ page }) => {
    test.setTimeout(120_000);
    await allDragons(page, language);
    const list = await page.evaluate(read, PAPER);
    expect(list.map((card) => card.number).sort((a, b) => a - b)).toEqual(DRAGONS.map((card) => card.number).sort((a, b) => a - b));
    // The line was found in every paper, and under the middle of the card.
    for (const card of list) expect(card.line / card.cardHeight, `${card.name}: where its paper's line ends`).toBeGreaterThan(PAPER.from);
    const measure = measureOf(list);
    expect(problemsOf(list, measure)).toEqual([]);
    test.info().annotations.push({
      type: "the least room between the line and the first letters, in px",
      description: `${Math.min(...list.map((card) => card.letters - card.line)).toFixed(2)}; the place that begins highest above its usual start: ${Math.max(...list.map((card) => measure.usual - card.top)).toFixed(2)}`,
    });
    expectHealthyPage(page);
  });
}

// ---- Made-up words

// The tallest abilities that ship have this many rows of words at the usual
// size of the letters, at both window sizes: the German ones of Quarrelsome
// Firevern, Solicitous Coatl and Euphonious Fae (9 Dec 2026). English has
// six at most.
const TALLEST = 8;
// The dragon of the first: its ability stands in two parts, each beside a
// symbol, which leaves the words the narrowest column.
const tall = DRAGONS.find((card) => card.name === "Quarrelsome Firevern");
// Words of no language, in the two sentences that dragon's ability has and
// with a symbol among them, as many as make a row more than TALLEST.
const WORDS = ["brannog", "ulvest", "kiremal", "dosk", "fenuri", "tavlom", "ysk", "grenna", "polvit", "amrek", "soltuva", "drim", "eknolar", "vust", "hallimek", "ro", "tinsavel", "uk"];
const words = (count, from) => Array.from({ length: count }, (_, at) => WORDS[(from + at) % WORDS.length]).join(" ");
const sentence = (text) => `${text[0].toUpperCase()}${text.slice(1)}${SENTENCE_END}`;
const MADE_UP = `${sentence(words(17, 0))} ${sentence(`${words(13, 5)} [DragonCard] ${words(13, 9)}`)}`;
// What a fitted place carries (src/card/fit.js): the step it is at.
const STEP = "data-fit";

/** In the page: the rows of words a card's ability has when it is not fitted. */
const rowsUnfitted = (card, step) => {
  const place = card.querySelector(".lower-container");
  const fitted = place.getAttribute(step);
  place.removeAttribute(step);
  const size = parseFloat(getComputedStyle(place).fontSize);
  const tops = [];
  const walker = document.createTreeWalker(place.querySelector(".ability"), NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.nodeValue.trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const row of range.getClientRects()) if (row.width && row.height) tops.push(row.top);
  }
  // The boxes of one row begin less than a third of a letter apart.
  const rows = tops.sort((a, b) => a - b).filter((top, at) => !at || top - tops[at - 1] >= size / 3).length;
  if (fitted !== null) place.setAttribute(step, fitted);
  return rows;
};

test("an ability in made-up words, a row taller than any that ships, begins under the torn line", async ({ page }) => {
  test.setTimeout(120_000);
  await speak(page, { file: languageFile({ cards: { [tall.id]: { ability: MADE_UP } } }) });
  await allDragons(page, CODE);
  const list = await page.evaluate(read, PAPER);
  const card = list.find((one) => one.number === tall.number);
  // Its words are the made-up ones; every other dragon's are left in English.
  expect(card.english, `${tall.name}: its ability is in English`).toBe(false);
  expect(list.filter((one) => !one.english).length).toBe(1);
  expect(problemsOf(list, measureOf(list))).toEqual([]);
  const place = page.locator(".dragon-card").filter({ has: page.locator(".number", { hasText: new RegExp(`^${tall.number}$`) }) });
  await expect(place).toHaveCount(1);
  await expect(place.locator(".ability")).toContainText(WORDS[0], { ignoreCase: true });
  const rows = await place.evaluate(rowsUnfitted, STEP);
  expect(rows, "the rows of words at the usual size of the letters").toBeGreaterThan(TALLEST);
  test.info().annotations.push({ type: "rows of words at the usual size of the letters", description: `${rows}; fitted with letters of ${(card.lettersShare * 100).toFixed(2)}% of the card's width` });
  expectHealthyPage(page);
});

// ---- What comes after a card is drawn
//
// A place is fitted when its card is drawn. Three things change the rows of
// an ability after that, and the place is fitted again for each
// (src/card/fit.js):
// - a symbol of the ability whose file arrives. Until then the symbol's box
//   is narrower than the symbol, so the words beside it have a wider column
//   and fewer rows. A dragon that is found by its name on an open page is
//   drawn before the files of the symbols that no card before it used;
// - a font that arrives;
// - another width of the window.
// Each is tried on the dragon of the made-up ability, so nothing here rests
// on the words of a language that ships.

// That dragon alone in the list, in the made-up language.
const ALONE = `./?lang=${CODE}&find=${encodeURIComponent(tall.name)}&kind=dragon`;
const theTall = (page) => page.locator(".dragon-card").filter({ has: page.locator(".number", { hasText: new RegExp(`^${tall.number}$`) }) });
const spoken = (page) => speak(page, { file: languageFile({ cards: { [tall.id]: { ability: MADE_UP } } }) });
const inMadeUp = (page) => expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${CODE}$`, "i"));

/** Waits until what has arrived is drawn: the page at rest, its fonts there, and two frames more. */
async function drawn(page) {
  await pageAtRest(page);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

/** The tall dragon's card as `read` has it, with the step its place is at ("0" at none). */
async function tallCard(page) {
  const card = (await page.evaluate(read, PAPER)).find((one) => one.number === tall.number);
  expect(card, `${tall.name} is in the list`).toBeTruthy();
  expect(card.english, `${tall.name}: its ability is in English`).toBe(false);
  return { ...card, step: (await theTall(page).locator(".lower-container").getAttribute(STEP)) || "0" };
}

/** Holds the tall dragon's ability to what does not need the rest of the list: under the line, inside the card. */
function expectUnderTheLine(card) {
  expect(card.letters, `${tall.name}: where the capitals of the first row begin, in px from the card's top; the torn line ends at ${card.line.toFixed(1)}`).toBeGreaterThan(card.line);
  expect(card.past, `${tall.name}: how far a word or a symbol reaches past the card, in px`).toBeLessThanOrEqual(HALF);
}

/**
 * The step the tall dragon's place is at once it has been fitted anew: the
 * window is made a pixel wider and as wide as it was again, and every card
 * with it.
 */
async function fittedAnew(page) {
  const size = page.viewportSize();
  const width = () => theTall(page).evaluate((card) => card.getBoundingClientRect().width);
  const was = await width();
  await page.setViewportSize({ ...size, width: size.width + 1 });
  await drawn(page);
  expect(await width(), "the card's width in a window a pixel wider").not.toBe(was);
  await page.setViewportSize(size);
  await drawn(page);
  return (await tallCard(page)).step;
}

/** Holds the tall dragon's ability to its place as it stands now: under the line, and at the step a new fit gives it. */
async function expectFitted(page) {
  const card = await tallCard(page);
  expectUnderTheLine(card);
  expect(card.step, `${tall.name}: the step its place is at, against the step of a place that is fitted anew`).toBe(await fittedAnew(page));
}

// What can arrive after the card is drawn: the files that are held back,
// and how the page shows that they are not there yet.
const LATE = [
  {
    what: "a symbol",
    files: /\.svg$/,
    waiting: (page) =>
      theTall(page)
        .locator(".ability img")
        .evaluateAll((symbols) => symbols.length > 0 && symbols.every((symbol) => !symbol.complete)),
  },
  { what: "a font", files: /\.woff2$/, waiting: (page) => page.evaluate(() => document.fonts.status === "loading") },
];

for (const { what, files, waiting } of LATE) {
  test(`an ability is fitted again when ${what} arrives after its card is drawn`, async ({ page }) => {
    // Every file of the kind waits until the card is drawn.
    let arrive;
    const cardDrawn = new Promise((done) => (arrive = done));
    await page.route(files, async (route) => {
      await cardDrawn;
      await route.fallback();
    });
    try {
      await spoken(page);
      // The page has not loaded while a file of its own is held back.
      await page.goto(ALONE, { waitUntil: "domcontentloaded" });
      await inMadeUp(page);
      await expect(theTall(page)).toBeVisible();
      await expect.poll(() => waiting(page), `the card is drawn while ${what} of its ability has not arrived`).toBe(true);
    } finally {
      arrive();
    }
    await drawn(page);
    await expectFitted(page);
    expectHealthyPage(page);
  });
}

// As a visitor does it, with nothing held back. Whether a file of the
// dragon's symbols is still to come when its card is drawn rests on what
// the first cards of the list use; the test above does not.
test("a dragon found by its name on an open page has its ability fitted", async ({ page }) => {
  await spoken(page);
  await page.goto(`./?kind=dragon&lang=${CODE}`);
  await inMadeUp(page);
  await expect(page.locator(".dragon-card").first()).toBeVisible();
  await pageAtRest(page);
  // It is not among the cards the page shows first, so it is drawn only now.
  await expect(theTall(page)).toHaveCount(0);
  await page.getByRole("textbox").fill(tall.name);
  await expect(theTall(page)).toBeVisible();
  await drawn(page);
  await expectFitted(page);
  expectHealthyPage(page);
});

// A window width at which the made-up ability takes fewer steps than at the
// width of the test's own window: 1100 px against 1280 px (step 5 against
// 8), 414 px against 390 px (6 against 8), read on 9 Dec 2026. A card's
// width decides, and it does not grow with the window's.
const fewerSteps = (width) => (width > 700 ? 1100 : 414);

test("an ability is fitted again when the window's width changes", async ({ page }) => {
  const own = page.viewportSize();
  const other = { ...own, width: fewerSteps(own.width) };
  await page.setViewportSize(other);
  await spoken(page);
  await page.goto(ALONE);
  await inMadeUp(page);
  await expect(theTall(page)).toBeVisible();
  await drawn(page);
  const first = await tallCard(page);
  expectUnderTheLine(first);

  await page.setViewportSize(own);
  await drawn(page);
  const second = await tallCard(page);
  expectUnderTheLine(second);
  // A place that is fitted again takes more steps here. (Should the two
  // widths ever need the same step, this test would hold nothing: choose
  // another width above.)
  expect(Number(second.step), `the step at ${own.width} px after the step ${first.step} at ${other.width} px`).toBeGreaterThan(Number(first.step));

  // And back: the steps that are not needed any more are taken off.
  await page.setViewportSize(other);
  await drawn(page);
  const third = await tallCard(page);
  expect(third.step, `the step at ${other.width} px again`).toBe(first.step);
  expectUnderTheLine(third);
  expectHealthyPage(page);
});
