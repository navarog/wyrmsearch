// Smoke tests for the guild tiles and objective tiles, at 1280x800 and 390x844.
import { test, expect, expectHealthyPage, openFilters } from "./fixtures.mjs";

const searchBox = (page) => page.getByRole("textbox", { name: /^Search the / });
const counter = (page, name) =>
  page.locator(".search-count").filter({ has: page.getByRole("img", { name }) });
// The objective icon is an SVG whose <title> ("Objective Tiles") is part of the text,
// so the counters are matched on their leading number
const shows = (n) => new RegExp(`^${n}(\\D|$)`);
const guilds = (page) => page.locator(".guild-tile");
const objectives = (page) => page.locator(".objective-tile");
const cards = (page) => page.locator(".dragon-card, .cave-card");

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(cards(page).first()).toBeVisible();
});

test("the search bar counts 8 guild tiles and 11 objectives", async ({ page }) => {
  await expect(counter(page, "Guild Tiles")).toHaveText(shows(8));
  await expect(counter(page, "Objective Tiles")).toHaveText(shows(11));
  expectHealthyPage(page);
});

test('"tithe" finds the King\'s Guild and nothing else', async ({ page }) => {
  await searchBox(page).fill("tithe");
  await expect(guilds(page)).toHaveCount(1);
  await expect(guilds(page).locator(".tile-name")).toHaveText("King's Guild");
  await expect(cards(page)).toHaveCount(0);
  await expect(objectives(page)).toHaveCount(0);
  // The tile fits inside the window, so nothing is cut off on a phone
  const box = await guilds(page).boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
  expectHealthyPage(page);
});

test("the guild and objective counters together show only the tiles", async ({ page }) => {
  await counter(page, "Guild Tiles").click();
  await counter(page, "Objective Tiles").click();
  await expect(cards(page)).toHaveCount(0);
  await expect(guilds(page)).toHaveCount(8);
  await expect(objectives(page)).toHaveCount(11);
  // Each guild tile shows its rows and its source page
  await expect(guilds(page).first().locator(".tile-row")).toHaveCount(4);
  await expect(guilds(page).first().locator(".tile-source")).toContainText("rulebook");
  expectHealthyPage(page);
});

test("the Dragon Academy filter leaves 4 guilds and 4 objectives", async ({ page }) => {
  await counter(page, "Guild Tiles").click();
  await counter(page, "Objective Tiles").click();
  await openFilters(page);
  await page.getByRole("button", { name: /^Base Game/ }).click();
  await expect(guilds(page)).toHaveCount(4);
  await expect(objectives(page)).toHaveCount(4);
  await expect(counter(page, "Guild Tiles")).toHaveText(shows(4));
  await expect(counter(page, "Objective Tiles")).toHaveText(shows(4));
  const markers = await page.locator(".guild-tile, .objective-tile").locator(".expansion-indicator").allTextContents();
  expect(markers).toEqual(Array(8).fill("DA"));
  expectHealthyPage(page);
});

test("the guild and objective counters each show and hide their own tiles", async ({ page }) => {
  // The first click shows the objectives alone.
  await counter(page, "Objective Tiles").click();
  await expect(cards(page)).toHaveCount(0);
  await expect(guilds(page)).toHaveCount(0);
  await expect(objectives(page)).toHaveCount(11);
  // A click on another counter adds its kind, a click on one in the list hides it.
  await counter(page, "Guild Tiles").click();
  await expect(guilds(page)).toHaveCount(8);
  await expect(objectives(page)).toHaveCount(11);
  await counter(page, "Objective Tiles").click();
  await expect(guilds(page)).toHaveCount(8);
  await expect(objectives(page)).toHaveCount(0);
  expectHealthyPage(page);
});
