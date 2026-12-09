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
// is held to the same.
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
