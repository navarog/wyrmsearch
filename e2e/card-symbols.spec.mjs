// The ability symbol of a card, in the real build. 244 Rancorous Lindworm
// draws the symbol of an ability that is used when the dragon is played, and
// the panel's filter by ability type lists the card under that symbol. It
// drew the Adventurer symbol until a visitor reported it (issue 52);
// test/card-symbols.test.mjs holds the data of this card and of two more.
// No other browser test says which symbol a card draws.
// Runs at 1280x800 and 390x844.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage } from "./fixtures.mjs";

const NUMBER = 244;
const NAME = "Rancorous Lindworm";
// A symbol's picture is its file in src/assets/icons, as the build copies it.
const icon = (name) => readFileSync(new URL(`../src/assets/icons/${name}.svg`, import.meta.url), "utf8");

const found = (also = "") => `./?find=${encodeURIComponent(NAME)}${also}`;
const card = (page) =>
  page.locator(".dragon-card").filter({ has: page.locator(".number", { hasText: new RegExp(`^${NUMBER}$`) }) });

test(`${NUMBER} ${NAME} draws the symbol "when played", and the filter lists it under that symbol`, async ({ page }) => {
  await page.goto(found());
  await expect(card(page)).toHaveCount(1);
  await expect(card(page).locator(".upper-container")).toHaveText(NAME, { ignoreCase: true });

  // One symbol beside the ability, named for those who cannot see it.
  const symbol = card(page).locator("img.ability-icon");
  await expect(symbol).toHaveCount(1);
  await expect(symbol).toHaveAttribute("alt", "WhenPlayed");
  // The picture has arrived, and it is the icon's file and no other symbol's.
  await expect.poll(() => symbol.evaluate((image) => image.complete && image.naturalWidth > 0)).toBe(true);
  const drawn = await symbol.evaluate(async (image) => (await fetch(image.currentSrc)).text());
  expect(drawn).toBe(icon("WhenPlayed"));
  expect(drawn).not.toBe(icon("Adventurer"));

  // The filter by ability type, one symbol switched on: "when played" lists
  // the card, and the symbol it had before does not.
  await page.goto(found("&ability=when-played"));
  await expect(card(page)).toHaveCount(1);
  await page.goto(found("&ability=adventurer"));
  await expect(page.locator(".search-count").first()).toHaveText("0");
  await expect(card(page)).toHaveCount(0);
  expectHealthyPage(page);
});
