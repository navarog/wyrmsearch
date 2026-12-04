// Sorting by a key that some kinds of entry do not have: cave cards have no
// points and no name, guild and objective tiles have no points. Those kinds
// come after the ones that have the key, in card number order, whichever way
// the list is sorted (src/search/sorting.mjs). Runs at 1280x800 and 390x844.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, openFilters } from "./fixtures.mjs";

const cards = JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8"));
// The name is drawn on the card; the size and the caves are not text, so the
// test looks them up by name.
const dragonByName = Object.fromEntries(
  cards.filter((card) => card.type === "Dragon").map((card) => [card.name.toUpperCase(), card])
);
const caveNumbers = cards.filter((card) => card.type === "Cave").map((card) => card.number);

const anyCard = (page) => page.locator(".dragon-card, .cave-card");
const slots = (page) => page.locator(".card-slot");
const counter = (page, name) =>
  page.locator(".search-count").filter({ has: page.getByRole("img", { name }) });
// The objective counter's SVG <title> is part of its text: match the number
const shows = (n) => new RegExp(`^${n}(\\D|$)`);
const shownKinds = (page) =>
  slots(page).evaluateAll((list) =>
    list.map((slot) =>
      ["dragon-card", "cave-card", "guild-tile", "objective-tile"].find((kind) => slot.querySelector(`.${kind}`))
    )
  );
const shownDragons = (page) =>
  page.locator(".dragon-card").evaluateAll((list) =>
    list.map((card) => ({
      name: card.querySelector(".upper-container").innerText.replace(/\s+/g, " ").trim(),
      vp: Number(card.querySelector(".VP-value")?.textContent || 0),
    }))
  );
const shownCaveNumbers = (page) =>
  page.locator(".cave-card").evaluateAll((list) => list.map((card) => Number(card.innerText.match(/\d+/)[0])));

test("sorting by points for a small dragon that fits the Golden Grotto shows dragons first", async ({ page }) => {
  await page.goto("./");
  await expect(anyCard(page).first()).toBeVisible();
  await openFilters(page);
  const sizes = page.locator(".filter-section").filter({ has: page.getByText("Type:", { exact: true }) });
  await sizes.getByRole("button", { name: "Clear" }).click();
  await sizes.getByRole("button", { name: /^Small \(/ }).click();
  await page.locator(".cave-icon.golden").click();
  await page.getByRole("button", { name: "Victory Points", exact: true }).click();
  await expect.poll(() => Object.fromEntries(new URL(page.url()).searchParams)).toEqual({
    size: "small",
    cave: "golden",
    sort: "vp",
  });

  for (const order of ["asc", "desc"]) {
    if (order === "desc") {
      await page.getByRole("button", { name: "Sort Order: Ascending" }).click();
      await expect(page.getByRole("button", { name: "Sort Order: Descending" })).toBeVisible();
    }
    await expect.poll(async () => (await shownKinds(page))[0]).toBe("dragon-card");
    // 34 such dragons: the first 30 entries on screen are all dragons
    expect(await shownKinds(page)).toEqual(Array(30).fill("dragon-card"));
    const shown = await shownDragons(page);
    for (const { name } of shown) {
      expect(dragonByName[name]?.size, name).toBe("Small");
      expect(dragonByName[name]?.["Golden Grotto"], name).toBe("x");
    }
    const vps = shown.map((dragon) => dragon.vp);
    expect(vps).toEqual([...vps].sort((a, b) => (order === "desc" ? b - a : a - b)));
  }
  // The filters themselves work as before: the caves and tiles are still counted
  await expect(counter(page, "Dragon Cards")).toHaveText(shows(34));
  await expect(counter(page, "Cave Cards")).toHaveText(shows(100));
  await expect(counter(page, "Guild Tiles")).toHaveText(shows(8));
  await expect(counter(page, "Objective Tiles")).toHaveText(shows(11));
  expectHealthyPage(page);
});

test("a shared link sorted by points shows the dragons first too", async ({ page }) => {
  await page.goto("./?size=small&cave=golden&sort=vp");
  await expect(anyCard(page).first()).toBeVisible();
  expect(await shownKinds(page)).toEqual(Array(30).fill("dragon-card"));
  expectHealthyPage(page);
});

test("caves alone, sorted by points either way, are in card number order", async ({ page }) => {
  for (const query of ["?kind=cave&sort=vp", "?kind=cave&sort=vp&order=desc"]) {
    await page.goto(`./${query}`);
    await expect(anyCard(page).first()).toBeVisible();
    expect(await shownCaveNumbers(page)).toEqual(caveNumbers.slice(0, 30));
  }
  await expect(counter(page, "Cave Cards")).toHaveText(shows(100));
  expectHealthyPage(page);
});

test("tiles alone, sorted by points, keep their usual order: guilds, then objectives", async ({ page }) => {
  await page.goto("./?kind=guild,objective");
  await expect(page.locator(".guild-tile").first()).toBeVisible();
  const usual = await slots(page).evaluateAll((list) => list.map((slot) => slot.innerText));
  expect(usual).toHaveLength(19);
  for (const query of ["?kind=guild,objective&sort=vp", "?kind=guild,objective&sort=vp&order=desc"]) {
    await page.goto(`./${query}`);
    await expect(page.locator(".guild-tile").first()).toBeVisible();
    await expect
      .poll(() => slots(page).evaluateAll((list) => list.map((slot) => slot.innerText)))
      .toEqual(usual);
  }
  expectHealthyPage(page);
});

test("dragons alone, sorted by points, run from the most points down", async ({ page }) => {
  await page.goto("./?kind=dragon&sort=vp&order=desc");
  await expect(anyCard(page).first()).toBeVisible();
  const vps = (await shownDragons(page)).map((dragon) => dragon.vp);
  expect(vps).toHaveLength(30);
  expect(vps).toEqual([...vps].sort((a, b) => b - a));
  expect(vps[0]).toBe(Math.max(...cards.filter((card) => card.type === "Dragon").map((card) => card.VP)));
  expectHealthyPage(page);
});

test("everything sorted by points starts with the dragons with the fewest points", async ({ page }) => {
  await page.goto("./?sort=vp");
  await expect(anyCard(page).first()).toBeVisible();
  await expect(counter(page, "Dragon Cards")).toHaveText(shows(263));
  const kinds = await shownKinds(page);
  expect(kinds).toEqual(Array(30).fill("dragon-card"));
  const vps = (await shownDragons(page)).map((dragon) => dragon.vp);
  expect(vps).toEqual([...vps].sort((a, b) => a - b));
  expectHealthyPage(page);
});
