// The search panel's own text can be read: the field's label and hint while
// the field is in use, and every label and button of the filter panel, in
// each state a visitor can put it in. "Can be read" is the contrast line of
// WCAG 2 (4.5:1, or 3:1 for large text), worked out from the colours the
// browser computed; see contrast.mjs. Runs at 1280x800 and 390x844.
//
// The count chips beside the field and the faces of the cards are not looked
// at here. A button that cannot be pressed ("All" when everything is on) has
// no line to reach.
import { test, expect, expectHealthyPage, openFilters } from "./fixtures.mjs";
import { expectReadable } from "./contrast.mjs";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".cards-container > *").first()).toBeVisible();
});

const panel = (page) => page.locator("#panel1-content");
const texts = (rows) => rows.map((row) => row.text);

/** Presses buttons matching `selector` in the panel until none is left that can be pressed. */
async function pressEach(page, selector) {
  const buttons = panel(page).locator(`${selector}:not(:disabled)`);
  for (let i = 0; i < 20 && (await buttons.count()) > 0; i++) await buttons.first().click();
  await expect(buttons).toHaveCount(0);
}

test("the search field's label and hint can be read while the field is in use", async ({ page }) => {
  const field = page.locator(".search-input");
  // In the field and nothing typed: the label is raised and the hint shows.
  await field.locator("input").click();
  await expect(field.locator("label")).toHaveClass(/Mui-focused/);
  const empty = await expectReadable(field, "the empty field in use");
  expect(empty.map((row) => row.kind).sort(), "what the empty field shows").toEqual(["placeholder", "text"]);

  await field.locator("input").pressSequentially("cache");
  const typed = await expectReadable(field, "the field with a search in it");
  expect(typed.map((row) => row.kind).sort(), "what the field shows with a search in it").toEqual(["field text", "text"]);
  expectHealthyPage(page);
});

test("every text of the filter panel can be read as the panel opens", async ({ page }) => {
  await openFilters(page);
  const rows = await expectReadable(panel(page), "the filter panel as it opens");
  // What the reading must have met: a "Clear" that can be pressed, a sorting
  // that is not chosen and the three caves, which start switched off.
  expect(rows.filter((row) => row.text === "Clear" && !row.disabled).length, "Clear buttons that can be pressed").toBeGreaterThan(0);
  expect(texts(rows)).toContain("Victory Points");
  for (const cave of ["Crimson", "Golden", "Amethyst"]) {
    expect(texts(rows).some((text) => text.startsWith(cave)), `the ${cave} chip was read`).toBe(true);
  }
  expectHealthyPage(page);
});

test("every text of the filter panel can be read with every group cleared", async ({ page }) => {
  await openFilters(page);
  await pressEach(page, ".filter-clear-all");
  const rows = await expectReadable(panel(page), "the filter panel with every group cleared");
  expect(texts(rows).some((text) => text.startsWith("Hatchling")), "a switched-off type chip was read").toBe(true);
  expect(texts(rows).some((text) => text.startsWith("Base Game")), "a switched-off expansion chip was read").toBe(true);
  expectHealthyPage(page);
});

test("every text of the filter panel can be read with every chip switched on", async ({ page }) => {
  await openFilters(page);
  const caves = panel(page).locator(".cave-icon");
  for (const cave of await caves.all()) await cave.click();
  await expect(panel(page).locator(".cave-icon.active")).toHaveCount(await caves.count());
  const rows = await expectReadable(panel(page), "the filter panel with every chip on");
  expect(rows.filter((row) => row.element.includes("cave-icon")).length, "cave chips read").toBe(3);
  expectHealthyPage(page);
});

test("a Clear button can be read with the pointer over it", async ({ page }) => {
  await openFilters(page);
  const clear = panel(page).locator(".filter-clear-all:not(:disabled)").first();
  await clear.hover();
  const [row] = await expectReadable(clear, "Clear under the pointer");
  // The button has a colour of its own under the pointer; make sure that is
  // the one that was read.
  await page.mouse.move(0, 0);
  const [away] = await expectReadable(clear, "Clear without the pointer");
  expect(row.ground, "the ground under the pointer differs from the ground at rest").not.toBe(away.ground);
  expectHealthyPage(page);
});
