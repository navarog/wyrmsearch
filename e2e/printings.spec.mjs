// A card that was printed twice with other words shows both printings, one
// under the other, each under the name of its box (src/printings/, README
// "Printings"). Runs at 1280x800 and 390x844, and one test goes through
// other window widths. Every card with two printings in cards.json is looked
// at, so a new one is tested the day it is added.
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
 * Where a card's printings stand, in px of the page: the card, the place
 * its ability has, each printing, each label, each line of words and each
 * symbol, and the size of the letters.
 */
const placed = (card) =>
  card.evaluate((element) => {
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
    // last, and the line they stand on (capitals reach no lower).
    const letters = (label) => {
      const range = document.createRange();
      range.selectNodeContents(label);
      const { top, left, right } = range.getBoundingClientRect();
      const style = getComputedStyle(label);
      const pen = document.createElement("canvas").getContext("2d");
      pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      // The browser lays a line out with the font's ascent in whole pixels.
      return { left, right, foot: top + Math.round(pen.measureText(label.textContent).fontBoundingBoxAscent) };
    };
    return {
      card: box(element),
      place: box(element.querySelector(".lower-container, .container")),
      number: box(number),
      symbol: box(element.querySelector(".ability-icon")),
      list: box(element.querySelector(".printings")),
      printings: [...element.querySelectorAll(".printing")].map((printing) => {
        const label = printing.querySelector("dt");
        const words = printing.querySelector("dd");
        return {
          box: box(printing),
          label: box(label),
          letters: letters(label),
          labelLines: Math.round(label.getBoundingClientRect().height / parseFloat(getComputedStyle(label).lineHeight)),
          labelPx: parseFloat(getComputedStyle(label).fontSize),
          wordsPx: parseFloat(getComputedStyle(words).fontSize),
          lines: [...lines(label), ...lines(words)],
          pictures: [...words.querySelectorAll("img")].map(box),
          // Words wider than their place: a word that cannot be broken.
          tooWide: words.scrollWidth > words.clientWidth,
        };
      }),
    };
  });

const HALF = 0.5; // px: where two boxes meet, a browser may round each its own way
const inside = (inner, outer) =>
  inner.top >= outer.top - HALF && inner.bottom <= outer.bottom + HALF && inner.left >= outer.left - HALF && inner.right <= outer.right + HALF;

// A dragon with one printing and a short ability beside one symbol: its
// ability has the place every dragon's ability has.
const plain = cards
  .filter((card) => card.type === "Dragon" && !card.printings && !["Hatchling", "Fledgling"].includes(card.size) && card.ignoreCost !== "x")
  .sort((a, b) => a.ability.length - b.ability.length || a.number - b.number)[0];

/** Where the ability's place begins and ends on that card, as parts of the card's height. */
async function usualPlace(page) {
  await page.goto(find(plain.name));
  await expect(slots(page)).toHaveCount(1);
  await pageAtRest(page);
  return dragon(page, plain).evaluate((element) => {
    const card = element.getBoundingClientRect();
    const place = element.querySelector(".lower-container").getBoundingClientRect();
    return { top: (place.top - card.top) / card.height, bottom: (place.bottom - card.top) / card.height };
  });
}

/**
 * Fails when a part of a card's printings is cut off, or lies on another
 * part. `usual` is the place of a dragon's ability (usualPlace); a cave has
 * none.
 */
function expectNothingCutOff(place, name, usual) {
  expect(place.printings, `${name}: both printings`).toHaveLength(2);
  const [first, second] = place.printings;
  for (const printing of place.printings) {
    expect(inside(printing.box, place.card), `${name}: a printing ends outside the card`).toBe(true);
    expect(inside(printing.label, place.card), `${name}: a label ends outside the card`).toBe(true);
    expect(printing.labelLines, `${name}: a label is one line`).toBe(1);
    expect(printing.tooWide, `${name}: words are wider than their place`).toBe(false);
    for (const line of printing.lines) expect(inside(line, place.card), `${name}: a line of words ends outside the card`).toBe(true);
    for (const picture of printing.pictures) {
      expect(inside(picture, place.card), `${name}: a symbol ends outside the card`).toBe(true);
      // A symbol is higher than its line of words: one under the label must not reach the label's letters.
      if (picture.left < printing.letters.right && picture.right > printing.letters.left)
        expect(picture.top, `${name}: a symbol reaches the letters of its label`).toBeGreaterThanOrEqual(printing.letters.foot);
    }
  }
  // One under the other, and the two do not meet.
  expect(first.box.bottom, `${name}: the first printing ends where the second begins`).toBeLessThanOrEqual(second.box.top + HALF);
  for (const line of first.lines) expect(line.bottom, `${name}: a line of the first printing lies on the second`).toBeLessThanOrEqual(second.label.top + HALF);
  for (const picture of first.pictures) expect(picture.bottom, `${name}: a symbol of the first printing lies on the second`).toBeLessThanOrEqual(second.label.top + HALF);
  // Beside the ability's symbol, not on it.
  expect(place.list.left, `${name}: the printings stand beside the symbol`).toBeGreaterThanOrEqual(place.symbol.right - HALF);
  expect(inside(place.symbol, place.card), `${name}: the symbol ends outside the card`).toBe(true);
  if (usual) {
    // Inside the ability's place, which is where it is on every other
    // dragon card: under the dragon's picture, the personality's band and
    // the card number. The two printings fit into it, so the rest of the
    // card is drawn as it was.
    expect(inside(place.list, place.place), `${name}: the printings leave the ability's place`).toBe(true);
    const height = place.card.bottom - place.card.top;
    expect((place.place.top - place.card.top) / height, `${name}: where the ability's place begins`).toBeCloseTo(usual.top, 3);
    expect((place.place.bottom - place.card.top) / height, `${name}: where the ability's place ends`).toBeCloseTo(usual.bottom, 3);
  } else {
    // Under the cave's number.
    expect(place.list.top, `${name}: the printings reach the cave's number`).toBeGreaterThanOrEqual(place.number.bottom - HALF);
  }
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
    expectNothingCutOff(place, card.name, usual);
    // Letters a card can still be read by: no smaller than these.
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
    expectNothingCutOff(place, `cave ${card.number}`);
    for (const printing of place.printings) {
      expect(printing.wordsPx, `cave ${card.number}: the size of the words`).toBeGreaterThanOrEqual(10);
      expect(printing.labelPx, `cave ${card.number}: the size of a label`).toBeGreaterThanOrEqual(8);
    }
  }
  expectHealthyPage(page);
});

test("the two printings fit their card at other window widths too", async ({ page }, testInfo) => {
  test.skip(!!testInfo.project.use.hasTouch, "the widths are gone through once");
  test.slow();
  for (const width of [320, 360, 414, 600, 850, 1000, 1600, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const usual = await usualPlace(page);
    for (const card of dragons) {
      await page.goto(find(card.name));
      await expect(slots(page)).toHaveCount(1);
      await pageAtRest(page);
      expectNothingCutOff(await placed(dragon(page, card)), `${card.name} at ${width} px`, usual);
    }
    await page.goto(find(CAVES));
    await expect(slots(page)).toHaveCount(caves.length);
    await pageAtRest(page);
    for (const card of caves) expectNothingCutOff(await placed(cave(page, card)), `cave ${card.number} at ${width} px`);
  }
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
