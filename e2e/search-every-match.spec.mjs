// A text search lists every entry that holds the text. The index hands back
// a hundred matches for each field unless it is asked for more
// (src/search/textSearch.mjs), so a common word used to list a part of what
// matches. Here such a word is typed into the real build: the count chips,
// "Has rulings" and the list itself must have what a plain reading of the
// data finds. test/search-every-match.test.mjs holds the same reading
// without a browser. Runs at 1280x800 and 390x844.
import { readFileSync } from "node:fs";
import { forTextIndex } from "../src/printings/printings.mjs";
import { test, expect, expectHealthyPage } from "./fixtures.mjs";

const readJson = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const cards = readJson("src/assets/cards.json");
// A tile is found by the text of its rows and its note (src/tiles/tiles.js).
const tiles = readJson("src/assets/tiles.json").map((tile) => ({
  ...tile,
  ability: [...(tile.rows || []).map((row) => row.text), ...(tile.note ? [tile.note] : [])].join(" "),
}));
const withRulings = readJson("src/assets/rulings.json");

// The count chips, in the order they are drawn.
const KINDS = ["Dragon", "Cave", "Guild", "Objective"];

// The entries that hold the word: it stands inside a word of the name, the
// ability or the number, whatever the case of its letters.
const WORD = "gain";
const wordsOf = (text) => String(text ?? "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const holding = [...cards, ...tiles].filter((entry) =>
  ["name", "ability", "number"].some((field) => wordsOf(forTextIndex(entry)[field]).some((word) => word.includes(WORD)))
);
const ofKind = (kind) => holding.filter((entry) => entry.type === kind);

const slots = (page) => page.locator(".cards-container > .card-slot");
const searchBox = (page) => page.getByRole("textbox", { name: /^Search the / });
const chip = (page, kind) => page.locator(".search-count").nth(KINDS.indexOf(kind));

test(`a search for "${WORD}" counts and lists every entry that holds it`, async ({ page }) => {
  // More than the hundred the index gave unasked, or this would hold nothing.
  expect(holding.length).toBeGreaterThan(100);

  await page.goto("./");
  await expect(slots(page).first()).toBeVisible();
  await searchBox(page).fill(WORD);

  // The chips and the switch count the whole list, not the part on screen.
  for (const kind of KINDS)
    await expect.poll(async () => parseInt(await chip(page, kind).textContent(), 10), { message: kind }).toBe(ofKind(kind).length);
  await expect(page.locator(".rulings-filter")).toHaveText(`Has rulings (${holding.filter((entry) => entry.id in withRulings).length})`);

  // The list shows thirty more each time its end is reached.
  await expect
    .poll(() => page.evaluate(() => (window.scrollTo(0, document.documentElement.scrollHeight), document.querySelectorAll(".cards-container > .card-slot").length)), { intervals: [50], timeout: 30_000 })
    .toBe(holding.length);
  await expect(page.getByRole("contentinfo")).toBeVisible();

  // Each of them, in the order of the card numbers: the dragons by the name
  // drawn on the card, the caves by their number.
  const dragons = await page
    .locator(".dragon-card .upper-container")
    .evaluateAll((names) => names.map((name) => name.innerText.replace(/\s+/g, " ").trim()));
  expect(dragons).toEqual(ofKind("Dragon").map((dragon) => dragon.name.toUpperCase()));
  const caves = await page.locator(".cave-card").evaluateAll((list) => list.map((cave) => Number(cave.innerText.match(/\d+/)[0])));
  expect(caves).toEqual(ofKind("Cave").map((cave) => cave.number));
  expect(await page.locator(".slot-guild").count()).toBe(ofKind("Guild").length);
  expect(await page.locator(".slot-objective").count()).toBe(ofKind("Objective").length);
  expectHealthyPage(page);
});
