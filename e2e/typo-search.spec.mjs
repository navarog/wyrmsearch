// Name suggestions (src/suggest/suggest.mjs) in the real build: a misspelt
// name shows the closest entries under a note saying it is a guess; a search
// that finds something, or nothing close to any name, is as it was. Runs at
// 1280x800 and 390x844.
import { test, expect, expectHealthyPage, openFilters } from "./fixtures.mjs";
import { stopOtherHosts } from "./other-hosts.mjs";

const slots = (page) => page.locator(".card-slot");
const searchBox = (page) => page.getByRole("textbox", { name: /^Search the / });
const note = (page) => page.locator(".suggestion-note");
const typeCounter = (page, name) =>
  page.locator(".search-count").filter({ has: page.getByRole("img", { name }) });
const rulingsFilter = (page) => page.locator(".rulings-filter");
const personality = (page, name) =>
  page.locator(".search-details").getByRole("img", { name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(slots(page).first()).toBeVisible();
});

test("a misspelt dragon shows the closest names under a note", async ({ page }) => {
  await searchBox(page).fill("mothdragn");
  await expect(note(page)).toHaveText("Nothing matches “mothdragn”. Showing the closest names instead.");
  await expect(note(page)).toHaveAttribute("role", "status");
  await expect(slots(page)).toHaveCount(2);
  await expect(slots(page).nth(0)).toContainText("GENIAL MOTHDRAGON");
  await expect(slots(page).nth(1)).toContainText("TENDERING MOTHDRAGON");
  // The counters count what is shown.
  await expect(typeCounter(page, "Dragon Cards")).toHaveText("2");
  expectHealthyPage(page);
});

test("a misspelt guild tile is found too", async ({ page }) => {
  await searchBox(page).fill("seafarrers");
  await expect(note(page)).toBeVisible();
  await expect(slots(page)).toHaveCount(1);
  await expect(slots(page).first()).toContainText("Guild of Seafarers");
});

test("a search that finds something shows no note", async ({ page }) => {
  await searchBox(page).fill("mothdragon");
  await expect(slots(page)).toHaveCount(2);
  await expect(note(page)).toHaveCount(0);
});

test("a search with no name near it stays empty, without a note", async ({ page }) => {
  await searchBox(page).fill("xylophone");
  await expect(slots(page)).toHaveCount(0);
  await expect(note(page)).toHaveCount(0);
  await expect(typeCounter(page, "Dragon Cards")).toHaveText("0");
  expectHealthyPage(page);
});

test("a guess is never an entry the filters remove", async ({ page }) => {
  // Genial Mothdragon is Helpful; with Helpful off only Tendering Mothdragon is offered.
  await openFilters(page);
  await personality(page, "Helpful").click();
  await expect(personality(page, "Helpful")).toHaveClass(/disabled/);
  await searchBox(page).fill("mothdragn");
  await expect(note(page)).toBeVisible();
  await expect(slots(page)).toHaveCount(1);
  await expect(slots(page).first()).toContainText("TENDERING MOTHDRAGON");
});

test("a text whose matches the filters remove is not a typo", async ({ page }) => {
  // "both" is in the text of two Aggressive dragons. With Aggressive off the
  // list is empty, and the mothdragons, one letter from "moth", are not offered.
  await page.goto("./?q=both&personality=shy,playful,helpful");
  await expect(searchBox(page)).toHaveValue("both");
  await expect(typeCounter(page, "Dragon Cards")).toHaveText("0");
  await expect(slots(page)).toHaveCount(0);
  await expect(note(page)).toHaveCount(0);
});

test("the guesses follow the Has rulings switch", async ({ page }) => {
  // Of the two mothdragons only Genial Mothdragon has rulings.
  await searchBox(page).fill("mothdragn");
  await expect(slots(page)).toHaveCount(2);
  await expect(rulingsFilter(page)).toHaveText("Has rulings (1)");
  await page.getByRole("checkbox", { name: /^Has rulings/ }).check();
  await expect(slots(page)).toHaveCount(1);
  await expect(slots(page).first()).toContainText("GENIAL MOTHDRAGON");
  await expect(note(page)).toBeVisible();
  await expect(page).toHaveURL(/[?&]find=mothdragn&rulings=on$/);
});

test("Has rulings counts the closest names with rulings, not those among the six", async ({ page }) => {
  // None of the six closest names to "fierdragon" has rulings; the two closest
  // that do are Mellifera Feydragon and Zestful Feydragon.
  await searchBox(page).fill("fierdragon");
  await expect(slots(page)).toHaveCount(6);
  await expect(rulingsFilter(page)).toHaveText("Has rulings (2)");
  await page.getByRole("checkbox", { name: /^Has rulings/ }).check();
  await expect(slots(page)).toHaveCount(2);
  await expect(slots(page).nth(0)).toContainText("MELLIFERA FEYDRAGON");
  await expect(slots(page).nth(1)).toContainText("ZESTFUL FEYDRAGON");
  await expect(note(page)).toBeVisible();
  await expect(rulingsFilter(page)).toHaveText("Has rulings (2)");
});

test("a shared link with a typo shows the same guesses, and Back and Forward work as before", async ({ page, browser, baseURL }) => {
  await searchBox(page).fill("mothdragn");
  await expect(page).toHaveURL(/\?find=mothdragn$/);
  await expect(slots(page)).toHaveCount(2);

  // The same address in a fresh browser.
  const context = await browser.newContext({ viewport: page.viewportSize() });
  await context.route(/google-analytics\.com|googletagmanager\.com|analytics\.google\.com/, (route) => route.abort());
  // A context made by hand has none of the fixtures' routes: every other
  // host is stopped here too, the counter's among them.
  await stopOtherHosts(context, baseURL);
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(other.locator(".suggestion-note")).toHaveText("Nothing matches “mothdragn”. Showing the closest names instead.");
  await expect(other.locator(".card-slot")).toHaveCount(2);
  await context.close();

  // Back leaves the search (one step for the whole word), Forward brings the guesses back.
  await page.goBack();
  await expect(searchBox(page)).toHaveValue("");
  await expect(note(page)).toHaveCount(0);
  await expect(slots(page)).toHaveCount(30);
  await page.goForward();
  await expect(searchBox(page)).toHaveValue("mothdragn");
  await expect(note(page)).toBeVisible();
  await expect(slots(page)).toHaveCount(2);
  expectHealthyPage(page);
});
