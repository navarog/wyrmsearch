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

// A guild tile is two columns wide, and the narrowest windows have one
// column. There a tile that spanned two made the grid a second column of
// 2 px, and every second entry of the list stood in it, outside the window;
// so under the width at which the grid has two columns a guild tile takes
// one (src/tiles/Tiles.css).
//
// What is read is held against the width the test gave the window, and not
// against what the page says its window is: in a browser's mobile mode a
// page that is wider than the screen is told the page's own width for the
// window's (`innerWidth`), and "wider than its window" is then never true.
//
// The rule goes by the window's width, and so does this test: both take it
// that the browser's scrollbar lies over the page and takes no room, as on
// a phone and in the tests' browser. Where a scrollbar takes room (a desk's
// browser shown while a test runs), the grid has one column in windows a
// little wider than the rule knows, and this test is red there.
const listIn = (page, width) =>
  page.evaluate(async (width) => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const grid = document.querySelector(".cards-container");
    const entries = [...grid.children];
    const style = getComputedStyle(grid);
    const columns = style.gridTemplateColumns.split(" ").map(parseFloat);
    const gap = parseFloat(style.columnGap);
    const widthOf = (entry) => entry.getBoundingClientRect().width;
    // An entry is outside the window by its own box or by a part inside it.
    const outside = (entry) => entry.getBoundingClientRect().left < -0.5 || [entry, ...entry.querySelectorAll("*")].some((part) => part.getBoundingClientRect().right > width + 0.5);
    const name = (entry) => `${entries.indexOf(entry) + 1}: ${entry.className} (${Math.round(widthOf(entry))} px)`;
    const two = columns.length > 1 ? columns[0] + gap + columns[1] : NaN;
    return {
      window: document.documentElement.clientWidth,
      page: document.documentElement.scrollWidth,
      columns: columns.length,
      narrowestColumn: Math.min(...columns),
      entries: entries.length,
      guilds: entries.filter((entry) => entry.matches(".slot-guild")).length,
      outside: entries.filter(outside).slice(0, 5).map(name),
      // A guild tile that is not as wide as two columns and the gap between
      // them, or as the one column there is.
      guildsOfAnotherWidth: entries
        .filter((entry) => entry.matches(".slot-guild") && Math.abs(widthOf(entry) - (columns.length > 1 ? two : columns[0])) > 0.5)
        .slice(0, 5)
        .map(name),
    };
  }, width);

// The reading as it should be: the page no wider than the window was made,
// no entry outside it, every guild tile as wide as its columns.
const inside = (read, width) => ({ ...read, page: Math.min(read.page, width), outside: [], guildsOfAnotherWidth: [] });

// The narrowest windows px by px, on both sides of the width at which the
// grid has two columns, then some phones and the project's own window.
const NARROW = [320, 321, 322, 323, 324, 325, 326, 330, 340, 360];

test("guild tiles stand inside the window beside other entries from 320 px wide: in one column where the list has one, in two from there on", async ({ page }) => {
  const own = page.viewportSize();
  // The tiles alone are a list short enough to be drawn at once: guild
  // tiles, and objectives, which take a column each, beside them.
  await page.goto("./?kind=guild,objective");
  await expect(guilds(page)).toHaveCount(8);
  await expect(objectives(page)).toHaveCount(11);
  const seen = {};
  for (const width of [...NARROW, own.width]) {
    await page.setViewportSize({ width, height: own.height });
    seen[width] = await listIn(page, width);
  }
  for (const [width, read] of Object.entries(seen)) {
    expect.soft(read, `${width} px wide`).toEqual(inside(read, Number(width)));
    // No column but a card's: the grid's own narrowest is 150 px.
    expect.soft(read.narrowestColumn, `${width} px wide`).toBeGreaterThanOrEqual(150);
    expect.soft(read.guilds, `${width} px wide`).toBe(8);
  }
  // Both cases were read: one column, and two with a guild tile across both.
  expect(seen[320].columns).toBe(1);
  expect(seen[326].columns).toBe(2);
  expect(seen[own.width].columns).toBeGreaterThanOrEqual(2);
  expectHealthyPage(page);
});

test("with the whole list shown no entry is outside a window 320 px wide, or narrower than a card", async ({ page }) => {
  const { height } = page.viewportSize();
  await page.setViewportSize({ width: 320, height });
  // The guild tiles are the last but the objectives: every card is drawn
  // before them, and the footer after the last entry.
  for (let i = 0; i < 80 && (await page.locator("footer.site-footer").count()) === 0; i++) {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(100);
  }
  await expect(page.locator("footer.site-footer")).toBeVisible();
  await expect(guilds(page)).toHaveCount(8);
  for (const width of [320, 322, 323]) {
    await page.setViewportSize({ width, height });
    const read = await listIn(page, width);
    expect.soft(read, `${width} px wide`).toEqual(inside(read, width));
    expect.soft(read.narrowestColumn, `${width} px wide`).toBeGreaterThanOrEqual(150);
    expect.soft(read.entries, `${width} px wide`).toBeGreaterThan(300);
  }
  expectHealthyPage(page);
});
