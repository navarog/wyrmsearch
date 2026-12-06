// What a finger can hit: the rulings badge on the cards of the first row and
// the source links in the rulings dialog. Runs at 1280x800 and 390x844.
import { test, expect, expectHealthyPage } from "./fixtures.mjs";

// WCAG 2.2 "Target Size (Minimum)": 24 by 24 CSS pixels, or that much room.
const MIN = 24;

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".rulings-badge").first()).toBeVisible();
});

/** The badges on the cards of the first row of the list. */
async function firstRowBadges(page) {
  const slots = page.locator(".card-slot");
  const rowTop = (await slots.first().boundingBox()).y;
  const badges = [];
  for (const badge of await page.locator(".card-slot .rulings-badge").all()) {
    const slot = badge.locator("xpath=ancestor::div[contains(@class, 'card-slot')][1]");
    if (Math.abs((await slot.boundingBox()).y - rowTop) < 1) badges.push(badge);
  }
  return badges;
}

test("the rulings badge of a first-row card is on screen and takes a tap everywhere", async ({ page }) => {
  const badges = await firstRowBadges(page);
  expect(badges.length, "cards with rulings in the first row").toBeGreaterThan(0);
  const viewport = page.viewportSize();
  // The page itself does not get wider than the screen (no sideways scrolling).
  expect(await page.evaluate(() => document.documentElement.scrollWidth), "page width").toBeLessThanOrEqual(viewport.width);
  for (const badge of badges) {
    const box = await badge.boundingBox();
    expect(box.y, "top edge on screen").toBeGreaterThanOrEqual(0);
    expect(box.y + box.height, "bottom edge on screen").toBeLessThanOrEqual(viewport.height);
    expect(box.x, "left edge on screen").toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, "right edge on screen").toBeLessThanOrEqual(viewport.width);
    // Two pixels in from each edge, inside the rounded ends, and the middle:
    // the badge itself gets the tap.
    const r = box.height / 2;
    const points = [
      [box.x + r, box.y + 2],
      [box.x + box.width / 2, box.y + 2],
      [box.x + box.width - r, box.y + 2],
      [box.x + 2, box.y + r],
      [box.x + box.width / 2, box.y + r],
      [box.x + box.width - 2, box.y + r],
      [box.x + box.width / 2, box.y + box.height - 2],
    ];
    for (const [x, y] of points) {
      const hit = await badge.evaluate((el, [px, py]) => el.contains(document.elementFromPoint(px, py)), [x, y]);
      expect(hit, `a tap at ${Math.round(x - box.x)},${Math.round(y - box.y)} inside the badge reaches it`).toBe(true);
    }
  }
  // A tap on the badge's top edge opens its dialog.
  const box = await badges[0].boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + 2);
  await expect(page.getByRole("dialog")).toBeVisible();
  expectHealthyPage(page);
});

test("each source link in the rulings dialog is 24 px high or has that much room", async ({ page }) => {
  // The first card with rulings; on today's data it has more than one source.
  await page.locator(".rulings-badge").first().click();
  const links = page.getByRole("dialog").locator(".rulings-sources a");
  await expect(links.first()).toBeVisible();
  const boxes = [];
  for (const link of await links.all()) boxes.push(await link.boundingBox());
  expect(boxes.length, "source links in the dialog").toBeGreaterThan(1);
  boxes.forEach((box, i) => {
    if (box.height >= MIN) return;
    // Otherwise the nearest other link must be at least 24 px away.
    const gaps = boxes
      .filter((_, j) => j !== i)
      .map((other) => {
        const dx = Math.max(other.x - (box.x + box.width), box.x - (other.x + other.width), 0);
        const dy = Math.max(other.y - (box.y + box.height), box.y - (other.y + other.height), 0);
        return Math.hypot(dx, dy);
      });
    const nearest = Math.min(...gaps);
    expect(nearest, `link ${i + 1} is ${box.height.toFixed(1)} px high; room to the next link`).toBeGreaterThanOrEqual(MIN);
  });
  expectHealthyPage(page);
});
