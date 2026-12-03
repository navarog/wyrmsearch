// The view (search, filters, sorting, "Has rulings") is kept in the address
// bar: a reload keeps it, a copied link shows the same list, and Back and
// Forward step through the changes. Runs at 1280x800 and 390x844.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, ANALYTICS, openFilters } from "./fixtures.mjs";

// The personality is drawn as part of the card's background, so the test
// looks it up by the card's name.
const personalityOf = Object.fromEntries(
  JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8"))
    .filter((card) => card.type === "Dragon")
    .map((card) => [card.name.toUpperCase(), card.personality])
);

const cards = (page) => page.locator(".dragon-card, .cave-card");
const slots = (page) => page.locator(".card-slot");
const searchBox = (page) => page.getByRole("textbox", { name: /^Search the / });
// The counters at the top switch a kind on and off. The objective icon is an
// SVG with a <title>, so the counters are found by their image's name.
const typeCounter = (page, name) =>
  page.locator(".search-count").filter({ has: page.getByRole("img", { name }) });
const personality = (page, name) =>
  page.locator(".search-details").getByRole("img", { name, exact: true });
const sortButton = (page, name) => page.getByRole("button", { name, exact: true });
const rulingsSwitch = (page) => page.getByRole("checkbox", { name: /^Has rulings/ });
const params = (page) => Object.fromEntries(new URL(page.url()).searchParams);
// The address and the list follow a click, a reload or Back a moment later,
// so the checks after an action wait for them (expect.poll) instead of
// reading them once.
const expectParams = (page, expected) => expect.poll(() => params(page), { message: "the address" }).toEqual(expected);

// What is on screen, in order: the text of the first 30 entries.
const shownList = async (page) => {
  await expect(slots(page).first()).toBeVisible();
  return slots(page).evaluateAll((list) => list.map((slot) => slot.innerText));
};
const expectList = (page, expected) =>
  expect
    .poll(() => slots(page).evaluateAll((list) => list.map((slot) => slot.innerText)), { message: "the list on screen" })
    .toEqual(expected);

// Hides the cave cards and the tiles, keeps the shy dragons, sorts by
// victory points, highest first.
async function filterAndSort(page) {
  await typeCounter(page, "Cave Cards").click();
  await typeCounter(page, "Guild Tiles").click();
  await typeCounter(page, "Objective Tiles").click();
  await openFilters(page);
  for (const name of ["Playful", "Helpful", "Aggressive"])
    await personality(page, name).click();
  await sortButton(page, "Victory Points").click();
  await page.getByRole("button", { name: "Sort Order: Ascending" }).click();
  await expect(page.getByRole("button", { name: "Sort Order: Descending" })).toBeVisible();
}

const FILTERED = { kind: "dragon", personality: "shy", sort: "vp", order: "desc" };

// The filtered list: shy dragons only, victory points never going up.
async function expectFilteredList(page) {
  await expect(page.locator(".cave-card")).toHaveCount(0);
  await expect(page.locator(".dragon-card")).toHaveCount(30);
  const shown = await page.locator(".dragon-card").evaluateAll((list) =>
    list.map((card) => ({
      vp: Number(card.querySelector(".VP-value")?.textContent || 0),
      name: card.querySelector(".upper-container").innerText.replace(/\s+/g, " ").trim(),
    }))
  );
  expect(shown.map((card) => personalityOf[card.name])).toEqual(Array(30).fill("Shy"));
  const vps = shown.map((card) => card.vp);
  expect(vps).toEqual([...vps].sort((a, b) => b - a));
  expect(vps[0]).toBeGreaterThan(vps[29]);
}

test.describe("changing the view on the page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(cards(page).first()).toBeVisible();
  });

  test("the plain address stays plain", async ({ page }) => {
    expect(new URL(page.url()).search).toBe("");
    expectHealthyPage(page);
  });

  test("a filtered and sorted view survives a reload", async ({ page }) => {
    await filterAndSort(page);
    await expectParams(page, FILTERED);
    await expectFilteredList(page);
    const before = await shownList(page);
    await page.reload();
    await expect(cards(page).first()).toBeVisible();
    await expectParams(page, FILTERED);
    await expectList(page, before);
    await expect(typeCounter(page, "Cave Cards")).toHaveClass(/disabled/);
    await openFilters(page);
    await expect(personality(page, "Shy")).not.toHaveClass(/disabled/);
    await expect(personality(page, "Playful")).toHaveClass(/disabled/);
    await expect(sortButton(page, "Victory Points")).toHaveClass(/active/);
    await expect(page.getByRole("button", { name: "Sort Order: Descending" })).toBeVisible();
    expectHealthyPage(page);
  });

  test("a copied address opens the same list in a fresh browser", async ({ page, browser }) => {
    await searchBox(page).fill("cache");
    await filterAndSort(page);
    await rulingsSwitch(page).check();
    // The address and the list have taken the switch in before they are copied.
    await expectParams(page, { q: "cache", ...FILTERED, rulings: "on" });
    await expect(page.locator(".card-slot:not(:has(.rulings-badge))")).toHaveCount(0);
    const before = await shownList(page);
    expect(before.length).toBeGreaterThan(0);
    const copied = page.url();

    const fresh = await browser.newContext({ viewport: page.viewportSize() });
    await fresh.route(ANALYTICS, (route) => route.abort());
    const other = await fresh.newPage();
    await other.goto(copied);
    await expectList(other, before);
    await expect(searchBox(other)).toHaveValue("cache");
    await expect(rulingsSwitch(other)).toBeChecked();
    await expect(other).toHaveURL(copied);
    await fresh.close();
    expectHealthyPage(page);
  });

  test("Back undoes the last filter and Forward redoes it", async ({ page }) => {
    const full = await shownList(page);
    await typeCounter(page, "Dragon Cards").click();
    await expect(page.locator(".dragon-card")).toHaveCount(0);
    const cavesOnly = await shownList(page);
    await openFilters(page);
    await sortButton(page, "Name").click();
    await expectParams(page, { kind: "cave,guild,objective", sort: "name" });
    // As it reads in the address bar.
    expect(new URL(page.url()).search).toBe("?kind=cave,guild,objective&sort=name");

    await page.goBack();
    await expectParams(page, { kind: "cave,guild,objective" });
    await expect(sortButton(page, "Number")).toHaveClass(/active/);
    await expectList(page, cavesOnly);

    await page.goBack();
    await expectParams(page, {});
    await expect(typeCounter(page, "Dragon Cards")).not.toHaveClass(/disabled/);
    await expectList(page, full);

    await page.goForward();
    await expectParams(page, { kind: "cave,guild,objective" });
    await expect(page.locator(".dragon-card")).toHaveCount(0);

    await page.goForward();
    await expectParams(page, { kind: "cave,guild,objective", sort: "name" });
    await expect(sortButton(page, "Name")).toHaveClass(/active/);
    expectHealthyPage(page);
  });

  test("a search is one Back step, not one per letter", async ({ page }) => {
    await searchBox(page).pressSequentially("grazer");
    await expectParams(page, { q: "grazer" });
    await page.goBack();
    await expectParams(page, {});
    await expect(searchBox(page)).toHaveValue("");
    await expect(cards(page)).toHaveCount(30);
    expectHealthyPage(page);
  });

  test("the Has rulings switch is kept in the address", async ({ page }) => {
    await rulingsSwitch(page).check();
    await expectParams(page, { rulings: "on" });
    // Only entries with rulings are left before the list is read.
    await expect(page.locator(".card-slot:not(:has(.rulings-badge))")).toHaveCount(0);
    const withRulings = await shownList(page);
    expect(withRulings.length).toBeGreaterThan(0);
    await page.reload();
    await expect(rulingsSwitch(page)).toBeChecked();
    await expectList(page, withRulings);
    await page.goBack();
    await expect(rulingsSwitch(page)).not.toBeChecked();
    await expectParams(page, {});
    expectHealthyPage(page);
  });

  test("Back closes an open rulings dialog along with the last change", async ({ page }) => {
    await rulingsSwitch(page).check();
    await page.locator(".rulings-badge").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.goBack();
    await expectParams(page, {});
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(rulingsSwitch(page)).not.toBeChecked();
    expectHealthyPage(page);
  });
});

// These open an address of their own.
test("Back from the first view leaves the site as before", async ({ page }) => {
  await page.goto("about:blank");
  await page.goto("./?sort=name");
  await expect(cards(page).first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("about:blank");
});

test("a broken address shows the full list and is tidied", async ({ page }) => {
  await page.goto("./?kind=wyrm&sort=sideways&rulings=maybe&order=desc");
  // Highest number first: the tiles, then the cards.
  await expect(slots(page)).toHaveCount(30);
  await expect(typeCounter(page, "Dragon Cards")).toHaveText("263");
  // Only the part that makes sense is kept.
  await expectParams(page, { order: "desc" });
  expectHealthyPage(page);
});
