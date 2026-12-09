// A card that was printed twice with other words shows both printings, one
// under the other, each under the name of its box (src/printings/, README
// "Printings"). Runs at 1280x800 and 390x844, and the tests of the widths
// go through every window width from 320 to 2000 px between them, a band of
// widths each, which is every width the grid gives a card in a window of 320
// px or more. Every card with two printings in cards.json is looked at, so a
// new one is tested the day it is added.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, openFilters, pageAtRest } from "./fixtures.mjs";

const readJson = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const cards = readJson("src/assets/cards.json");
const twice = cards.filter((card) => Array.isArray(card.printings) && card.printings.length > 1);
const dragons = twice.filter((card) => card.type === "Dragon");
const caves = twice.filter((card) => card.type === "Cave");

// The words of the two boxes, as the expansion filter says them; a card
// prints its labels in capitals.
const BOX = { base: "BASE GAME", academy: "DRAGON ACADEMY" };

const slots = (page) => page.locator(".cards-container > .card-slot");
const searchBox = (page) => page.getByRole("textbox", { name: /^Search the / });
const dragon = (page, card) =>
  page.locator(".dragon-card").filter({ has: page.locator(".upper-container", { hasText: new RegExp(`^${card.name.toUpperCase()}$`) }) });
const cave = (page, card) =>
  page.locator(".cave-card").filter({ has: page.locator(".number", { hasText: new RegExp(`^${card.number}$`) }) });
const find = (text) => `./?find=${encodeURIComponent(text)}`;
// A text that finds the caves with two printings and no other cave.
const CAVES = "opponent gains 1 benefit";

/** The words a printing shows: its symbols are pictures, its points a number. */
const shownWords = (ability) =>
  ability
    .replace(/\[VP-(\d+)\]/g, "$1")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
const symbols = (ability) => [...ability.matchAll(/\[(.*?)\]/g)].length;

/** What the page shows of a card's printings. */
const shown = (card) =>
  card.evaluate((element) =>
    [...element.querySelectorAll("dl.printings > .printing")].map((printing) => ({
      parts: [...printing.children].map((child) => child.tagName),
      box: printing.querySelector("dt").textContent,
      words: printing.querySelector("dd").textContent.replace(/\s+/g, " ").trim(),
      pictures: [...printing.querySelectorAll("dd img")].map((img) => img.complete && img.naturalWidth > 0),
    }))
  );

/**
 * Where the printings of each card given stand, in px of the page: the
 * card, the place its ability has, each printing, each label, each line of
 * words and each symbol, the dotted line beside each label, the size of the
 * letters, the room the printings leave in their place, and the place once
 * more with the words' column a little narrower (`narrower`, a part of its
 * width).
 */
const placedAll = (elements, narrower = 0) =>
  elements.map((element) => {
    const box = (node) => {
      const { top, bottom, left, right } = node.getBoundingClientRect();
      return { top, bottom, left, right };
    };
    const lines = (node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return [...range.getClientRects()].map(({ top, bottom, left, right }) => ({ top, bottom, left, right }));
    };
    const number = element.querySelector(".number");
    // The letters of a label: from the left of the first to the right of the
    // last, the line they stand on (capitals reach no lower) and how high
    // the capitals reach.
    const letters = (label) => {
      const range = document.createRange();
      range.selectNodeContents(label);
      const { top, left, right } = range.getBoundingClientRect();
      const style = getComputedStyle(label);
      const pen = document.createElement("canvas").getContext("2d");
      pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      // The browser lays a line out with the font's ascent in whole pixels.
      const foot = top + Math.round(pen.measureText(label.textContent).fontBoundingBoxAscent);
      // How high a capital is: read at a large size, where no letter is fitted to whole pixels.
      pen.font = `${style.fontWeight} 100px ${style.fontFamily}`;
      const capital = (pen.measureText(label.textContent).actualBoundingBoxAscent / 100) * parseFloat(style.fontSize);
      return { left, right, foot, head: foot - capital };
    };
    // The dotted line beside a label's letters, to the end of the label's
    // row. It is a part of the label the page cannot be asked about, so its
    // place is worked out: as long and as thick as its style says, at half
    // the height of the row. The test of the line's pixels holds this
    // against what is drawn.
    const dotted = (label) => {
      const row = label.getBoundingClientRect();
      const line = getComputedStyle(label, "::after");
      const thick = parseFloat(line.borderTopWidth) || 0;
      const middle = (row.top + row.bottom) / 2;
      return { style: line.borderTopStyle, left: row.right - (parseFloat(line.width) || 0), right: row.right, top: middle - thick / 2, bottom: middle + thick / 2 };
    };
    const place = element.querySelector(".lower-container, .container");
    const list = element.querySelector(".printings");
    const blocks = [...element.querySelectorAll(".printing")];
    // The room the printings leave: the height of their place without its
    // own padding, less what they take of it. A place that is too low for
    // them grows with them, and then this is nothing.
    const padding = getComputedStyle(place);
    const margin = getComputedStyle(list);
    const height = (styles, ...sides) => sides.reduce((sum, side) => sum + parseFloat(styles[side]), 0);
    const room =
      place.getBoundingClientRect().height -
      height(padding, "paddingTop", "paddingBottom") -
      (blocks[blocks.length - 1].getBoundingClientRect().bottom - blocks[0].getBoundingClientRect().top) -
      height(margin, "marginTop", "marginBottom");
    const found = {
      name: (element.querySelector(".upper-container")?.textContent || `cave ${number.textContent}`).trim(),
      card: box(element),
      place: box(place),
      number: box(number),
      symbol: box(element.querySelector(".ability-icon")),
      list: box(list),
      room,
      printings: blocks.map((printing) => {
        const label = printing.querySelector("dt");
        const words = printing.querySelector("dd");
        return {
          box: box(printing),
          label: box(label),
          letters: letters(label),
          dotted: dotted(label),
          labelLines: Math.round(label.getBoundingClientRect().height / parseFloat(getComputedStyle(label).lineHeight)),
          labelPx: parseFloat(getComputedStyle(label).fontSize),
          wordsPx: parseFloat(getComputedStyle(words).fontSize),
          lines: [...lines(label), ...lines(words)],
          words: lines(words),
          pictures: [...words.querySelectorAll("img")].map(box),
          column: box(words),
        };
      }),
    };
    if (narrower) {
      const all = blocks.map((printing) => printing.querySelector("dd"));
      const widths = all.map((words) => words.getBoundingClientRect().width);
      all.forEach((words, index) => (words.style.width = `${widths[index] * (1 - narrower)}px`));
      found.narrowed = { card: box(element), place: box(place) };
      all.forEach((words) => (words.style.width = ""));
    }
    return found;
  });
const placed = async (card) => (await card.evaluateAll(placedAll))[0];

const HALF = 0.5; // px: where two boxes meet, a browser may round each its own way
// The dotted line beside a label: at least this part of the label's row, and
// this many px from the label's letters and from every word and symbol.
const DOTTED = { least: 0.2, clear: 1 };
const inside = (inner, outer) =>
  inner.top >= outer.top - HALF && inner.bottom <= outer.bottom + HALF && inner.left >= outer.left - HALF && inner.right <= outer.right + HALF;

// A dragon with one printing and a short ability beside one symbol: its
// ability has the place every dragon's ability has.
const plain = cards
  .filter((card) => card.type === "Dragon" && !card.printings && !["Hatchling", "Fledgling"].includes(card.size) && card.ignoreCost !== "x")
  .sort((a, b) => a.ability.length - b.ability.length || a.number - b.number)[0];

/**
 * Where the ability's place begins and ends on a card, as parts of the
 * card's height, and the size of the ability's letters.
 */
const placeOn = (element) => {
  const card = element.getBoundingClientRect();
  const place = element.querySelector(".lower-container");
  const { top, bottom } = place.getBoundingClientRect();
  return {
    top: (top - card.top) / card.height,
    bottom: (bottom - card.top) / card.height,
    lettersPx: parseFloat(getComputedStyle(place).fontSize),
    window: window.innerWidth,
  };
};

/** The same of that plain dragon, on a visit of its own. */
async function usualPlace(page) {
  await page.goto(find(plain.name));
  await expect(slots(page)).toHaveCount(1);
  await pageAtRest(page);
  return dragon(page, plain).evaluate(placeOn);
}

// How near two parts of a card's height count as the same: a seventh of a pixel on a card of 150 px.
const SAME_PLACE = 0.0005;

/**
 * What is wrong with where a card's printings stand: a part that is cut
 * off or lies on another part. `usual` is the place of a plain dragon's
 * ability at the same width (placeOn); a cave has none. A list, so that the
 * tests of every width ask the reporter once and not for every card.
 */
function problemsOf(place, name, usual) {
  const problems = [];
  const hold = (right, what) => {
    if (!right) problems.push(`${name}: ${what}`);
  };
  hold(place.printings.length === 2, `both printings (${place.printings.length})`);
  if (place.printings.length !== 2) return problems;
  const [first, second] = place.printings;
  for (const printing of place.printings) {
    hold(inside(printing.box, place.card), "a printing ends outside the card");
    hold(inside(printing.label, place.card), "a label ends outside the card");
    hold(printing.labelLines === 1, `a label is one line (${printing.labelLines})`);
    // Words wider than their place: a word that cannot be broken stands out
    // of the words' column. Measured by the lines' own boxes. The browser's
    // two whole numbers for it, scrollWidth and clientWidth, differ already
    // when a line is a 64th of a pixel longer than its column, which it is
    // on a card of 235.9 px.
    hold(
      [...printing.words, ...printing.pictures].every((part) => part.left >= printing.column.left - HALF && part.right <= printing.column.right + HALF),
      "words are wider than their place"
    );
    hold(printing.lines.every((line) => inside(line, place.card)), "a line of words ends outside the card");
    for (const picture of printing.pictures) {
      hold(inside(picture, place.card), "a symbol ends outside the card");
      // A symbol is higher than its line of words: the box of one under the label must not reach the line the label's letters stand on.
      if (picture.left < printing.letters.right && picture.right > printing.letters.left)
        hold(picture.top >= printing.letters.foot, `a symbol reaches the letters of its label (by ${(printing.letters.foot - picture.top).toFixed(2)} px)`);
    }
    // The dotted line beside the label: right of the letters, no higher and
    // no lower than the capitals, and clear of the words and symbols under it.
    const line = printing.dotted;
    const long = line.right - line.left;
    hold(line.style === "dotted" && line.bottom > line.top, `a label has its dotted line (${line.style}, ${(line.bottom - line.top).toFixed(1)} px)`);
    hold(long >= DOTTED.least * (printing.label.right - printing.label.left), `the dotted line beside a label is ${long.toFixed(1)} px long`);
    hold(line.left >= printing.letters.right + DOTTED.clear, "the dotted line of a label begins in its letters");
    hold(line.top >= printing.letters.head - HALF && line.bottom <= printing.letters.foot + HALF, "the dotted line of a label stands above or below its capitals");
    hold([...printing.words, ...printing.pictures].every((part) => part.top >= line.bottom + DOTTED.clear), "the words or a symbol reach the dotted line of their label");
  }
  // One under the other, and the two do not meet.
  hold(first.box.bottom <= second.box.top + HALF, "the first printing ends where the second begins");
  hold(first.lines.every((line) => line.bottom <= second.label.top + HALF), "a line of the first printing lies on the second");
  hold(first.pictures.every((picture) => picture.bottom <= second.label.top + HALF), "a symbol of the first printing lies on the second");
  hold([...first.words, ...first.pictures].every((part) => part.bottom <= second.dotted.top - DOTTED.clear), "the first printing reaches the dotted line of the second label");
  // Beside the ability's symbol, not on it.
  hold(place.list.left >= place.symbol.right - HALF, "the printings stand beside the symbol");
  hold(inside(place.symbol, place.card), "the symbol ends outside the card");
  if (usual) {
    // Inside the ability's place, which is where it is on every other
    // dragon card: under the dragon's picture, the personality's band and
    // the card number. The two printings fit into it, so the rest of the
    // card is drawn as it was.
    hold(inside(place.list, place.place), "the printings leave the ability's place");
    const height = place.card.bottom - place.card.top;
    const begins = (place.place.top - place.card.top) / height;
    const ends = (place.place.bottom - place.card.top) / height;
    hold(Math.abs(begins - usual.top) < SAME_PLACE, `the ability's place begins at ${begins.toFixed(4)} of the card's height, a plain dragon's at ${usual.top.toFixed(4)}`);
    hold(Math.abs(ends - usual.bottom) < SAME_PLACE, `the ability's place ends at ${ends.toFixed(4)} of the card's height, a plain dragon's at ${usual.bottom.toFixed(4)}`);
    // And not by a hair: a pixel of the place is left over.
    hold(place.room >= 1, `the two printings leave ${place.room.toFixed(2)} px of the ability's place, less than 1`);
  } else {
    // Under the cave's number.
    hold(place.list.top >= place.number.bottom - HALF, "the printings reach the cave's number");
  }
  return problems;
}

test("each dragon that was printed twice shows both printings, each under the name of its box", async ({ page }) => {
  expect(dragons.length).toBeGreaterThan(0);
  for (const card of dragons) {
    await page.goto(find(card.name));
    await expect(slots(page)).toHaveCount(1);
    const face = dragon(page, card);
    await expect(face).toHaveCount(1);
    await pageAtRest(page);
    expect(await shown(face), card.name).toEqual(
      card.printings.map((printing) => ({
        parts: ["DT", "DD"],
        box: BOX[printing.expansion],
        words: shownWords(printing.ability),
        pictures: Array(symbols(printing.ability)).fill(true),
      }))
    );
    // The card's other parts are the entry's own: one symbol for the ability, no mark of the expansion.
    await expect(face.locator(".ability-icon")).toHaveCount(1);
    await expect(face.locator(".expansion-indicator")).toHaveCount(0);
    await expect(face.locator(".number")).toHaveText(String(card.number));
    await pageAtRest(page);
  }
  expectHealthyPage(page);
});

test("each cave that was printed twice shows both printings, each under the name of its box", async ({ page }) => {
  expect(caves.length).toBeGreaterThan(0);
  await page.goto(find(CAVES));
  await expect(slots(page)).toHaveCount(caves.length);
  await pageAtRest(page);
  for (const card of caves) {
    const face = cave(page, card);
    await expect(face).toHaveCount(1);
    expect(await shown(face), `cave ${card.number}`).toEqual(
      card.printings.map((printing) => ({
        parts: ["DT", "DD"],
        box: BOX[printing.expansion],
        words: shownWords(printing.ability),
        pictures: Array(symbols(printing.ability)).fill(true),
      }))
    );
    await expect(face.locator(".ability-icon")).toHaveCount(1);
    await expect(face.locator(".expansion-indicator")).toHaveCount(0);
  }
  expectHealthyPage(page);
});

test("a card with one printing is drawn as before: no label, no list", async ({ page }) => {
  await page.goto("./");
  await expect(slots(page).first()).toBeVisible();
  // The first cards of the list have one printing each.
  await expect(page.locator(".dragon-card")).toHaveCount(30);
  await expect(page.locator(".printings, .printing-box, .printed-twice")).toHaveCount(0);
  await page.goto("./?kind=cave");
  await expect(page.locator(".cave-card")).toHaveCount(30);
  await expect(page.locator(".printings, .printing-box, .printed-twice")).toHaveCount(0);
  expectHealthyPage(page);
});

test("nothing of the two printings is cut off, and neither lies on the other or on another part of the card", async ({ page }) => {
  const usual = await usualPlace(page);
  for (const card of dragons) {
    await page.goto(find(card.name));
    await expect(slots(page)).toHaveCount(1);
    await pageAtRest(page);
    const place = await placed(dragon(page, card));
    expect(problemsOf(place, card.name, usual)).toEqual([]);
    // Letters a card can still be read by, at these two window sizes. They
    // follow the card's width; the tests of every width hold the least.
    for (const printing of place.printings) {
      expect(printing.wordsPx, `${card.name}: the size of the words`).toBeGreaterThanOrEqual(9);
      expect(printing.labelPx, `${card.name}: the size of a label`).toBeGreaterThanOrEqual(7.5);
    }
    await pageAtRest(page);
  }

  await page.goto(find(CAVES));
  await expect(slots(page)).toHaveCount(caves.length);
  await pageAtRest(page);
  for (const card of caves) {
    const place = await placed(cave(page, card));
    expect(problemsOf(place, `cave ${card.number}`)).toEqual([]);
    for (const printing of place.printings) {
      expect(printing.wordsPx, `cave ${card.number}: the size of the words`).toBeGreaterThanOrEqual(10);
      expect(printing.labelPx, `cave ${card.number}: the size of a label`).toBeGreaterThanOrEqual(8);
    }
  }
  expectHealthyPage(page);
});

// A card is as wide as the grid makes it, and the same widths come round
// again with every column the window gains. The letters follow the card's
// width, and this browser sets each letter on whole pixels, so a line of
// words that fits at one width can be too long a pixel further on. Hence
// every window width, on a page that is made wider step by step.
// Windows of 320 to 2000 px give cards of 150 to 242 px, and of 307 to 309
// px in the three narrowest. From 2000 px on a card's width stays as it is
// (the list is no wider than 1400 px and the gap no wider than 60 px), so
// nothing wider is left out. Windows under 320 px, where one card of 230 to
// 306 px fills the row, are not visited.
const WIDTHS = { from: 320, to: 2000 };
// The widths are gone through in bands, a test each: a page of its own, made
// wider step by step from the band's first width to its last. As one test
// they took 4.6 and 6 minutes in the workflow's runs of 7 and 8 Dec 2026,
// on one worker, and the part of the browser tests that held the test could
// not be shorter than that. The bands follow each other without a gap and
// are of one length, to a width; the first test below holds that every
// width is in one of them, once.
const BANDS = 8;
const bands = Array.from({ length: BANDS }, (_, index) => {
  const widths = WIDTHS.to - WIDTHS.from + 1;
  const begins = (band) => WIDTHS.from + Math.floor((band * widths) / BANDS);
  return { from: begins(index), to: begins(index + 1) - 1 };
});
// The words' column may be this much narrower and the printings still fit:
// room for a browser that sets the letters a little wider.
const NARROWER = 0.03;
// The smallest letters, on the narrowest card: the words are 85% of a plain
// dragon's ability there as everywhere, and no smaller than this in px.
const LEAST = { dragon: { words: 7.5, label: 6, ofUsual: 0.85 }, cave: { words: 9, label: 6.5 } };
// A text that finds every dragon with two printings and plain dragons beside them.
const DRAGONS = "on your player mat";

test(`the bands of window widths are every width from ${WIDTHS.from} to ${WIDTHS.to} px, each once`, () => {
  const widths = bands.flatMap(({ from, to }) => Array.from({ length: to - from + 1 }, (_, index) => from + index));
  expect(widths).toEqual(Array.from({ length: WIDTHS.to - WIDTHS.from + 1 }, (_, index) => WIDTHS.from + index));
});

/** The test of one band of widths: every width from `band.from` to `band.to`. */
const fitsAtEveryWidthOf = (band) => async ({ page }, testInfo) => {
  test.skip(!!testInfo.project.use.hasTouch, "the widths are gone through once");
  // Two minutes a band; the one test of all the widths had fifteen.
  test.setTimeout(2 * 60_000);
  const twicePrinted = (kind) => page.locator(kind).filter({ has: page.locator(".printings") });

  await page.goto(`${find(DRAGONS)}&kind=dragon`);
  await expect(twicePrinted(".dragon-card")).toHaveCount(dragons.length);
  // A plain dragon of this page, to hold the ability's place against.
  const names = await page.locator(".dragon-card .upper-container").allTextContents();
  const beside = cards
    .filter((card) => card.type === "Dragon" && !card.printings && !["Hatchling", "Fledgling"].includes(card.size) && card.ignoreCost !== "x")
    .filter((card) => names.includes(card.name.toUpperCase()))
    .sort((a, b) => a.ability.length - b.ability.length || a.number - b.number)[0];
  expect(beside, "a plain dragon on the page").toBeTruthy();
  await pageAtRest(page);
  const seen = new Set();
  const problems = [];
  const hold = (right, what) => {
    if (!right) problems.push(what);
  };
  for (let width = band.from; width <= band.to && problems.length < 20; width++) {
    await page.setViewportSize({ width, height: 800 });
    const usual = await dragon(page, beside).evaluate(placeOn);
    hold(usual.window === width, `the window is ${usual.window} px wide, not ${width}`);
    for (const place of await twicePrinted(".dragon-card").evaluateAll(placedAll, NARROWER)) {
      const name = `${place.name} at ${width} px (card ${(place.card.right - place.card.left).toFixed(1)} px)`;
      seen.add(place.name);
      problems.push(...problemsOf(place, name, usual));
      // With a narrower column for the words the place is still where it was.
      const begins = (place.narrowed.place.top - place.narrowed.card.top) / (place.narrowed.card.bottom - place.narrowed.card.top);
      hold(Math.abs(begins - usual.top) < SAME_PLACE, `${name}: with the words' column ${NARROWER * 100}% narrower the ability's place begins at ${begins.toFixed(4)} of the card's height, a plain dragon's at ${usual.top.toFixed(4)}`);
      for (const printing of place.printings) {
        hold(printing.wordsPx / usual.lettersPx >= LEAST.dragon.ofUsual - 0.005, `${name}: the words are ${(printing.wordsPx / usual.lettersPx).toFixed(3)} of a plain dragon's letters`);
        hold(printing.wordsPx >= LEAST.dragon.words, `${name}: the words are ${printing.wordsPx.toFixed(2)} px`);
        hold(printing.labelPx >= LEAST.dragon.label, `${name}: a label is ${printing.labelPx.toFixed(2)} px`);
      }
    }
  }
  expect(problems).toEqual([]);
  expect([...seen].sort()).toEqual(dragons.map((card) => card.name.toUpperCase()).sort());
  await pageAtRest(page);

  await page.setViewportSize({ width: band.from, height: 800 });
  await page.goto(find(CAVES));
  await expect(twicePrinted(".cave-card")).toHaveCount(caves.length);
  await pageAtRest(page);
  for (let width = band.from; width <= band.to && problems.length < 20; width++) {
    await page.setViewportSize({ width, height: 800 });
    for (const place of await twicePrinted(".cave-card").evaluateAll(placedAll)) {
      const name = `${place.name} at ${width} px (card ${(place.card.right - place.card.left).toFixed(1)} px)`;
      problems.push(...problemsOf(place, name));
      for (const printing of place.printings) {
        hold(printing.wordsPx >= LEAST.cave.words, `${name}: the words are ${printing.wordsPx.toFixed(2)} px`);
        hold(printing.labelPx >= LEAST.cave.label, `${name}: a label is ${printing.labelPx.toFixed(2)} px`);
      }
    }
  }
  expect(problems).toEqual([]);
  await pageAtRest(page);
  expectHealthyPage(page);
};

for (const band of bands)
  test(`the two printings fit their card at every window width from ${band.from} to ${band.to} px, with room to spare`, fitsAtEveryWidthOf(band));

// The dotted line is a part of its label that the page cannot be asked
// about; the tests above work its place out. Here it is read off the picture:
// right of the label's letters the label's row holds dots in one place, where
// the measure says, and nothing else.
test("the dotted line beside each label is drawn where the measure says, alone in its part of the row", async ({ page }) => {
  // For each row of pixels of a part of the window: how much of it is drawn
  // on, that is, differs clearly from the ground (the lightness most of the
  // part has).
  const drawnOn = async (clip) => {
    const png = await page.screenshot({ clip });
    return page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const canvas = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height });
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, img.width, img.height);
      const light = [];
      for (let i = 0; i < data.length; i += 4) light.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
      const ground = [...light].sort((a, b) => a - b)[light.length >> 1];
      const rows = [];
      for (let y = 0; y < img.height; y++) {
        let drawn = 0;
        for (let x = 0; x < img.width; x++) if (Math.abs(light[y * img.width + x] - ground) > 60) drawn++;
        rows.push(drawn / img.width);
      }
      return rows;
    }, png.toString("base64"));
  };
  const read = async (face, name) => {
    await face.scrollIntoViewIfNeeded();
    await pageAtRest(page);
    const place = await placed(face);
    for (const [index, printing] of place.printings.entries()) {
      // The label's row, from a little right of the letters to its end, in whole pixels.
      const x = Math.ceil(printing.letters.right + DOTTED.clear);
      const y = Math.ceil(printing.label.top);
      const rows = await drawnOn({ x, y, width: Math.floor(printing.label.right) - x, height: Math.floor(printing.label.bottom) - y });
      const dots = rows.map((part, row) => ({ part, top: y + row })).filter((row) => row.part > 0);
      const what = `${name}, label ${index + 1}`;
      // Dots and gaps: a good part of a row of pixels, and not all of it.
      expect(dots.length, `${what}: rows of pixels with something drawn (${JSON.stringify(dots)})`).toBeGreaterThanOrEqual(1);
      for (const row of dots) {
        expect(row.part, `${what}: how much of the row at ${row.top} px is drawn on`).toBeGreaterThanOrEqual(0.25);
        expect(Math.abs(row.top - printing.dotted.top), `${what}: a drawn row at ${row.top} px, the line worked out at ${printing.dotted.top} px`).toBeLessThanOrEqual(1);
      }
      expect(dots.length, `${what}: the line is a pixel or two thick`).toBeLessThanOrEqual(2);
    }
  };
  for (const card of dragons) {
    await page.goto(find(card.name));
    await expect(slots(page)).toHaveCount(1);
    await read(dragon(page, card), card.name);
  }
  await page.goto(find(CAVES));
  await expect(slots(page)).toHaveCount(caves.length);
  for (const card of caves) await read(cave(page, card), `cave ${card.number}`);
  expectHealthyPage(page);
});

test("the white words of a cave's two printings stand on the dark foot of the picture", async ({ page }) => {
  await page.goto(find(CAVES));
  await expect(slots(page)).toHaveCount(caves.length);
  await pageAtRest(page);
  const face = cave(page, caves[0]);
  await expect(face).toHaveClass(/(^|\s)printed-twice(\s|$)/);
  // The foot is the first layer of the card's background: black up to where
  // it is said to fade, which is above the first label.
  const foot = await face.evaluate((element) => {
    const card = element.getBoundingClientRect();
    const label = element.querySelector(".printing-box").getBoundingClientRect();
    return {
      background: getComputedStyle(element).backgroundImage,
      labelFromFoot: (card.bottom - label.top) / card.height,
      colour: getComputedStyle(element.querySelector(".printing-words")).color,
    };
  });
  expect(foot.colour).toBe("rgb(255, 255, 255)");
  const stops = /^linear-gradient\(0deg, rgb\(0, 0, 0\) (\d+)%, rgba\(0, 0, 0, (0\.\d+)\) (\d+)%, rgba\(0, 0, 0, 0\) (\d+)%\), url\(/.exec(foot.background);
  expect(stops, foot.background).not.toBeNull();
  const [, , strength, upTo, end] = stops.map(Number);
  // At the first label the foot still has three quarters of its black, and it ends well above it.
  expect(strength).toBeGreaterThanOrEqual(0.75);
  expect(upTo / 100).toBeGreaterThanOrEqual(foot.labelFromFoot - 0.05);
  expect(end / 100).toBeGreaterThan(foot.labelFromFoot + 0.1);
  // A cave with one printing keeps the foot it had.
  await page.goto("./?kind=cave");
  await expect(page.locator(".cave-card").first()).toBeVisible();
  expect(await page.locator(".cave-card").first().evaluate((element) => getComputedStyle(element).backgroundImage)).toMatch(
    /^linear-gradient\(0deg, rgb\(0, 0, 0\)( 0%)?, rgba\(0, 0, 0, 0\) 45%\), url\(/
  );
  expectHealthyPage(page);
});

test("the search finds a card by the words of either printing", async ({ page }) => {
  const titanic = dragons.find((card) => card.name === "Titanic Coatl");
  await page.goto("./");
  await expect(slots(page).first()).toBeVisible();
  // Words only the base game's card has, then words only the updated card has.
  for (const text of ["set of dragon sizes", "fledgling, small"]) {
    await searchBox(page).fill(text);
    await expect(slots(page)).toHaveCount(1);
    await expect(dragon(page, titanic)).toHaveCount(1);
    await expect(dragon(page, titanic).locator(".printing-box")).toHaveText([BOX.base, BOX.academy]);
  }
  await searchBox(page).fill("opponent gains 1 benefit");
  await expect(slots(page)).toHaveCount(caves.length);
  await expect(page.locator(".cave-card .number")).toHaveText(caves.map((card) => String(card.number)));
  await searchBox(page).fill("all opponents gain");
  for (const card of caves) await expect(cave(page, card)).toHaveCount(1);
  expectHealthyPage(page);
});

test("the expansion filter lists a card that was printed twice under either box, with both printings", async ({ page }) => {
  const card = dragons[0];
  await page.goto(find(card.name));
  await expect(dragon(page, card)).toHaveCount(1);
  await openFilters(page);
  const base = page.getByRole("button", { name: /^Base Game/ });
  const academy = page.getByRole("button", { name: /^Dragon Academy/ });
  // The entry counts for each box it came in.
  await expect(base).toHaveText("Base Game (1)");
  await expect(academy).toHaveText("Dragon Academy (1)");

  await base.click();
  await expect(page).toHaveURL(/[?&]expansion=academy(&|$)/);
  await expect(dragon(page, card)).toHaveCount(1);
  await expect(dragon(page, card).locator(".printing-box")).toHaveText([BOX.base, BOX.academy]);

  await base.click();
  await academy.click();
  await expect(page).toHaveURL(/[?&]expansion=base(&|$)/);
  await expect(dragon(page, card)).toHaveCount(1);
  await expect(dragon(page, card).locator(".printing-box")).toHaveText([BOX.base, BOX.academy]);
  expectHealthyPage(page);
});

test("with the base game switched off the list holds the expansion's cards and the cards it updates", async ({ page }) => {
  await page.goto("./?expansion=academy&kind=dragon,cave");
  await expect(slots(page).first()).toBeVisible();
  await openFilters(page);
  const own = cards.filter((card) => card.expansion === "academy").length;
  await expect(page.getByRole("button", { name: /^Dragon Academy/ })).toHaveText(`Dragon Academy (${own + twice.length})`);
  await expect(page.getByRole("button", { name: /^Base Game/ })).toHaveText(`Base Game (${twice.length})`);
  // The dragons the expansion updates come first, by their numbers; each
  // shows both printings and has no mark, because the entry is the base
  // game's. Every other card has the expansion's mark.
  const faces = page.locator(".dragon-card");
  await expect(faces).toHaveCount(30);
  const first = await faces.evaluateAll((list) =>
    list.map((face) => ({
      number: Number(face.querySelector(".number").textContent),
      mark: face.querySelector(".expansion-indicator")?.textContent || "",
      printings: face.querySelectorAll(".printing").length,
    }))
  );
  expect(first.slice(0, dragons.length)).toEqual(dragons.map((card) => ({ number: card.number, mark: "", printings: 2 })));
  for (const face of first.slice(dragons.length)) expect(face).toEqual({ number: face.number, mark: "DA", printings: 0 });
  expectHealthyPage(page);
});
