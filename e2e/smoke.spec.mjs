// Smoke tests for the production build. They run at 1280x800 ("desktop") and
// 390x844 ("phone"); see playwright.config.mjs.
import { test, expect, expectHealthyPage, imagesSettled, openFilters } from "./fixtures.mjs";

const cards = (page) => page.locator(".dragon-card, .cave-card");
// The label names what can be searched ("Search the cards, guilds and objectives")
const searchBox = (page) => page.getByRole("textbox", { name: /^Search the / });
const typeCounter = (page, alt) =>
  page.locator(".search-count").filter({ has: page.getByAltText(alt) });

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(cards(page).first()).toBeVisible();
});

test("the page is not blank and cards render", async ({ page, context }) => {
  await expect(page).toHaveTitle("Wyrmspan Card Search");
  await expect(searchBox(page)).toBeVisible();
  // The first 30 cards are shown; infinite scroll adds more later.
  await expect(cards(page)).toHaveCount(30);
  await expect(typeCounter(page, "Dragon Cards")).toHaveText("263");
  await expect(typeCounter(page, "Cave Cards")).toHaveText("100");
  await imagesSettled(page);
  // Nothing asks Google for anything until the visitor accepts (e2e/consent.spec.mjs).
  expect(context.analyticsBlocked).toEqual([]);
  expectHealthyPage(page);
});

test("a search finds a known card", async ({ page }) => {
  await searchBox(page).fill("White-Bellied Grazer");
  const card = cards(page).filter({ hasText: "WHITE-BELLIED GRAZER" });
  await expect(card).toHaveCount(1);
  await expect(cards(page).first()).toContainText("WHITE-BELLIED GRAZER");
  expectHealthyPage(page);
});

test("a nonsense search shows no cards and zero counts", async ({ page }) => {
  // The site has no "no results" message; the empty state is an empty list
  // with both counters at 0.
  await searchBox(page).fill("qqzzxxvv");
  await expect(cards(page)).toHaveCount(0);
  await expect(typeCounter(page, "Dragon Cards")).toHaveText("0");
  await expect(typeCounter(page, "Cave Cards")).toHaveText("0");
  expectHealthyPage(page);
});

test("the card type filter narrows the list to cave cards", async ({ page }) => {
  await typeCounter(page, "Cave Cards").click();
  await expect(page.locator(".dragon-card")).toHaveCount(0);
  await expect(page.locator(".cave-card")).toHaveCount(30);
  await expect(typeCounter(page, "Cave Cards")).toHaveText("100");
  expectHealthyPage(page);
});

test("the expansion filter narrows the list to Dragon Academy", async ({ page }) => {
  await openFilters(page);
  const base = page.getByRole("button", { name: /^Base Game/ });
  // The counts include the guild and objective tiles: 258 cards + 4 guilds + 7 objectives
  await expect(base).toHaveText("Base Game (269)");
  await base.click();
  await expect(page.getByRole("button", { name: /^Dragon Academy/ })).toHaveText(
    // 105 cards + the 7 cards of the base game it brings an updated card for
    // (e2e/printings.spec.mjs) + 4 guilds + 4 objectives
    "Dragon Academy (120)"
  );
  await expect(cards(page)).toHaveCount(30);
  // The first five are the dragons the expansion updates, which show both
  // printings; every other card shown carries the "DA" expansion marker.
  // (The count and the Dragon Academy button read the same before the click
  // takes effect, so the markers themselves are waited for.)
  await expect(cards(page).locator(".expansion-indicator")).toHaveText(Array(25).fill("DA"));
  await expect(cards(page).filter({ has: page.locator(".printings") })).toHaveCount(5);
  await expect(cards(page).filter({ has: page.locator(".printings, .expansion-indicator") })).toHaveCount(30);
  expectHealthyPage(page);
});

test("a card's details are readable", async ({ page }) => {
  await searchBox(page).fill("White-Bellied Grazer");
  const card = cards(page).first();
  await expect(card.locator(".upper-container")).toHaveText("WHITE-BELLIED GRAZER");
  await expect(card.locator(".size")).toHaveText("HATCHLING");
  await expect(card.locator(".VP-value")).toHaveText("4");
  await expect(card.locator(".number")).toHaveText("1");
  await expect(card.locator(".ability")).toContainText("from your supply here");
  // Card text icons such as [Milk] and [Egg] are drawn and loaded.
  await expect(card.locator(".ability img[alt='Milk']").first()).toBeVisible();
  await imagesSettled(page);
  const broken = await card
    .locator("img")
    .evaluateAll((imgs) => imgs.filter((i) => !i.naturalWidth).map((i) => i.alt));
  expect(broken, "card images that did not load").toEqual([]);
  // The card fits inside the window, so nothing is cut off on a phone.
  const box = await card.boundingBox();
  const viewport = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expectHealthyPage(page);
});

test("scrolling down loads more cards", async ({ page }) => {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => cards(page).count()).toBeGreaterThan(30);
  expectHealthyPage(page);
});
