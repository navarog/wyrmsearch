// Where the dragon silhouette stands on its card, in the production build.
// Runs at 1280x800 and 390x844; see playwright.config.mjs.
//
// The printed card has the middle of its dragon at 48% of the card's width
// and 48% of its height (measured on the owner's printed cards, 5 Dec 2026),
// and that is where the card puts the middle of the box every shape was
// fitted into. These tests look at the card as it is drawn:
//
// - the list of the few shapes that are moved one by one is what the
//   pictures give (scripts/silhouette-places.mjs);
// - on the cards that were measured, on the moved ones and on a sample of
//   the rest (some of them shapes that are known to fall short of their
//   dragon), what is to be seen of the shape stands where the rule says,
//   and its middle is near the 48% point;
// - over the whole list of dragons no shape lies under the points, the size,
//   the eggs, the caves, the cost or the ability.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, pageAtRest } from "./fixtures.mjs";
import { HALF, GREY, LIMIT, MIDDLE, asText, boxInPage, placesFrom } from "../scripts/silhouette-places.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const IDS = JSON.parse(read("src/assets/silhouettes.json"));
const CARDS = JSON.parse(read("src/assets/cards.json"));
const PLACES = JSON.parse(read("src/assets/silhouette-places.json"));
const DRAGONS = CARDS.filter((card) => card.type === "Dragon");
const cardById = new Map(CARDS.map((card) => [card.id, card]));
const moveById = new Map(PLACES.moved.map((shape) => [shape.id, shape]));

const PICTURE = [450, 685];
/** Where the middle of the shapes' box goes, as shares of the card's width and height. */
const POINT = [0.48, 0.48];
/** How wide the picture is drawn, as a share of the card's width. */
const WIDE = 0.6;

// The dragons whose printed cards were measured.
const MEASURED = ["Chameleon Coatl", "Lilliputian Fae", "Mosaic Guardian", "Customary Grazer", "Titanic Coatl"].map((name) =>
  DRAGONS.find((card) => card.name === name)
);
// Every shape that is moved one by one, of the others every twentieth, and
// of the shapes that are known to fall short of their dragon every tenth.
const MOVED = PLACES.moved.map((shape) => cardById.get(shape.id));
const SAMPLE = IDS.filter((id, index) => index % 20 === 7 && !moveById.has(id)).map((id) => cardById.get(id));
const SHORT = JSON.parse(read("public/silhouettes/shapes.json"))
  .shapes.filter((shape) => shape.shortfall)
  .filter((shape, index) => index % 10 === 4 && !moveById.has(shape.id))
  .map((shape) => cardById.get(shape.id));
const TRIED = [...new Set([...MEASURED, ...MOVED, ...SAMPLE, ...SHORT])];

const searchBox = (page) => page.getByRole("textbox", { name: /^Search the / });
const plain = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Shows a dragon by its name and gives its card, with the picture drawn. */
async function cardOf(page, dragon) {
  await searchBox(page).fill(dragon.name);
  const card = page.locator(".dragon-card").filter({ has: page.locator(".upper-container", { hasText: new RegExp(`^${plain(dragon.name.toUpperCase())}$`) }) });
  await expect(card, dragon.name).toHaveCount(1);
  await card.scrollIntoViewIfNeeded();
  await pageAtRest(page);
  const picture = card.locator("img.silhouette");
  await expect(picture, `${dragon.name}: one picture`).toHaveCount(1);
  await expect.poll(() => picture.evaluate((img) => img.complete && img.naturalWidth), { message: `${dragon.name}: the picture` }).toBe(PICTURE[0]);
  await picture.evaluate((img) => img.decode());
  return card;
}

/** The card's box inside its border, the picture's box, both in px of the window, and the box of the shape in its file. */
async function boxes(card) {
  const fileBox = await card.locator("img.silhouette").evaluate((img, [fn, level]) => new Function(`return (${fn})`)()([img.currentSrc, level]), [
    boxInPage.toString(),
    HALF,
  ]);
  const drawn = await card.evaluate((el) => {
    const own = el.getBoundingClientRect();
    const img = el.querySelector("img.silhouette").getBoundingClientRect();
    return {
      card: { x: own.x + el.clientLeft, y: own.y + el.clientTop, width: el.clientWidth, height: el.clientHeight },
      picture: { x: img.x, y: img.y, width: img.width, height: img.height },
    };
  });
  return { ...drawn, fileBox: fileBox.box, fileSize: [fileBox.width, fileBox.height] };
}

/**
 * What is to be seen of the shape on the card: the box round every pixel of
 * the card that the picture darkens by half the shape's grey or more, in px
 * of the window. Read off the pixels: the card as drawn against the card
 * with the picture's layer hidden. Outside the picture's box the layer
 * changes nothing (e2e/silhouettes.spec.mjs), so only that box is read.
 *
 * When the layer goes, the browser draws that part of the card again, and
 * not always as it drew it the first time: a few pixels along the edge of a
 * symbol come out lighter or darker, and such a pixel would be read as a
 * part of the shape. So the layer is hidden and shown once before anything
 * is read, and a reading counts only when the card with its layer looks the
 * same before and after it.
 */
async function seenBox(page, card, picture) {
  const clip = { x: Math.floor(picture.x), y: Math.floor(picture.y) };
  clip.width = Math.ceil(picture.x + picture.width) - clip.x;
  clip.height = Math.ceil(picture.y + picture.height) - clip.y;
  const layer = card.locator(".silhouette-layer");
  const capture = () => page.screenshot({ clip });
  const hide = () => layer.evaluate((el) => (el.style.visibility = "hidden"));
  const show = () => layer.evaluate((el) => (el.style.visibility = ""));
  let shown;
  let bare;
  for (let tries = 0; ; tries++) {
    await hide();
    await capture();
    await show();
    shown = await capture();
    await hide();
    bare = await capture();
    await show();
    if ((await capture()).equals(shown)) break;
    if (tries === 5) throw new Error("the card is still changing");
  }
  const found = await page.evaluate(
    async ([a, b, keeps]) => {
      const pixels = async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const canvas = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height });
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        return { data: ctx.getImageData(0, 0, img.width, img.height).data, width: img.width, height: img.height };
      };
      const [withShape, without] = [await pixels(a), await pixels(b)];
      const { width, height } = without;
      const box = [Infinity, Infinity, -1, -1];
      let count = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const before = without.data[i] + without.data[i + 1] + without.data[i + 2];
          const after = withShape.data[i] + withShape.data[i + 1] + withShape.data[i + 2];
          // The card's own ink (a letter, the cost bar) hides the picture; on
          // the paper a multiplied grey keeps that share of the paper's light.
          if (before < 300 || after > before * keeps) continue;
          count++;
          if (x < box[0]) box[0] = x;
          if (y < box[1]) box[1] = y;
          if (x + 1 > box[2]) box[2] = x + 1;
          if (y + 1 > box[3]) box[3] = y + 1;
        }
      }
      return { box, count, size: [width, height] };
    },
    [shown.toString("base64"), bare.toString("base64"), HALF / 255]
  );
  expect(found.size, "the capture has one pixel per px").toEqual([clip.width, clip.height]);
  expect(found.count, "nothing of the shape is to be seen").toBeGreaterThan(200);
  return [found.box[0] + clip.x, found.box[1] + clip.y, found.box[2] + clip.x, found.box[3] + clip.y];
}

test("the list of moved shapes is what the pictures on the site give", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "the pictures are the same at every size");
  await page.goto("./");
  await expect(page.locator(".dragon-card").first()).toBeVisible();
  const found = new Map();
  for (const id of IDS) {
    const { width, height, box } = await page.evaluate(boxInPage, [`silhouettes/${id}.webp`, HALF]);
    expect([width, height], `${id}.webp`).toEqual(PICTURE);
    expect(box, `${id}.webp: nothing in it is as dark as half the shape's grey`).not.toBeNull();
    found.set(id, box);
  }
  // Which shapes lie further off the middle than the limit, and how far each is moved.
  expect(asText(placesFrom(found, CARDS)), "run `node scripts/silhouette-places.mjs`").toBe(read("src/assets/silhouette-places.json"));
  // The grey the script takes for the shape's is the pictures' own.
  const darkest = await page.evaluate(async (source) => {
    const bitmap = await createImageBitmap(await (await fetch(source)).blob());
    const canvas = Object.assign(document.createElement("canvas"), { width: bitmap.width, height: bitmap.height });
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let least = 255;
    for (let i = 0; i < data.length; i += 4) least = Math.min(least, (data[i] + data[i + 1] + data[i + 2]) / 3);
    return least;
  }, `silhouettes/${IDS[0]}.webp`);
  expect(Math.abs(darkest - GREY)).toBeLessThanOrEqual(3);
  expectHealthyPage(page);
});

test("the shape stands where the printed card has its dragon: the measured dragons, the moved shapes and a sample of the rest", async ({ page }) => {
  test.setTimeout(180_000);
  expect(MEASURED.every((card) => card && IDS.includes(card.id)), "the measured dragons have a silhouette").toBe(true);
  expect(MOVED.length, "the moved shapes").toBe(PLACES.moved.length);
  expect(SAMPLE.length).toBeGreaterThanOrEqual(10);
  expect(SHORT.length).toBeGreaterThanOrEqual(3);
  await page.goto("./");
  await expect(page.locator(".dragon-card").first()).toBeVisible();
  const rows = [];
  for (const dragon of TRIED) {
    const card = await cardOf(page, dragon);
    const { card: inner, picture, fileBox, fileSize } = await boxes(card);
    expect(fileSize, dragon.name).toEqual(PICTURE);
    const move = moveById.get(dragon.id) || { right: 0, down: 0 };
    const px = picture.width / PICTURE[0];

    // The picture: 60% of the card's width wide, in its own proportions, and
    // the middle of the shapes' box (for a moved shape: of what is to be seen
    // of it) at 48% of the card's width and height, to a quarter of a px.
    expect(Math.abs(picture.width - WIDE * inner.width), `${dragon.name}: the picture's width`).toBeLessThan(0.25);
    expect(Math.abs(picture.height - (picture.width * PICTURE[1]) / PICTURE[0]), `${dragon.name}: the picture's height`).toBeLessThan(0.25);
    const at = [picture.x + (MIDDLE[0] - move.right) * px, picture.y + (MIDDLE[1] - move.down) * px];
    const point = [inner.x + POINT[0] * inner.width, inner.y + POINT[1] * inner.height];
    expect(Math.abs(at[0] - point[0]), `${dragon.name}: the middle, across`).toBeLessThan(0.25);
    expect(Math.abs(at[1] - point[1]), `${dragon.name}: the middle, down`).toBeLessThan(0.25);

    // What is to be seen of the shape, read off the card's pixels, is the
    // shape of the file in that place: each side to a px and a half. (A
    // picture cut off by its layer, or drawn at another size, is not.)
    const seen = await seenBox(page, card, picture);
    const said = [picture.x + fileBox[0] * px, picture.y + fileBox[1] * px, picture.x + fileBox[2] * px, picture.y + fileBox[3] * px];
    const sides = seen.map((side, index) => side - said[index]);
    expect(Math.max(...sides.map(Math.abs)), `${dragon.name}: the shape as seen ${seen} against the file's in its place ${said.map((v) => v.toFixed(1))}`).toBeLessThan(1.5);

    // And its middle is near the 48% point: how near, in card widths.
    const off = Math.hypot((seen[0] + seen[2]) / 2 - point[0], (seen[1] + seen[3]) / 2 - point[1]) / inner.width;
    rows.push({ name: dragon.name, off });
  }
  const offOf = (dragon) => rows.find((row) => row.name === dragon.name).off;
  // A px of the window is 0.55% of the card's width on a phone, and the
  // reading off the pixels is good to a px and a bit.
  const ONE_PX = 0.0075;
  // Any shape: no further than the limit beyond which a shape is moved (4% of the card's width).
  const limit = (LIMIT / PICTURE[0]) * WIDE;
  for (const row of rows) expect(row.off, `${row.name}: ${(row.off * 100).toFixed(2)}% of the card's width off the point`).toBeLessThan(limit + ONE_PX);
  // The five that were measured on the printed cards: within 2.5%.
  for (const dragon of MEASURED) expect(offOf(dragon), `${dragon.name}: ${(offOf(dragon) * 100).toFixed(2)}%`).toBeLessThan(0.025);
  // A moved shape is moved onto the point.
  for (const dragon of MOVED) expect(offOf(dragon), `${dragon.name}: ${(offOf(dragon) * 100).toFixed(2)}%`).toBeLessThan(ONE_PX);
  test.info().annotations.push({ type: "off the point, in % of the card's width", description: rows.map((row) => `${row.name} ${(row.off * 100).toFixed(2)}`).join("; ") });
  expectHealthyPage(page);
});

test("over the whole list no shape lies under the card's points, size, eggs, caves, number, cost or ability", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("./?kind=dragon");
  await expect(page.locator(".dragon-card").first()).toBeVisible();
  // The whole list: down until the footer stands after the last card.
  await expect(async () => {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(page.getByRole("contentinfo")).toHaveCount(1, { timeout: 500 });
  }).toPass({ timeout: 120_000 });
  await expect(page.locator(".dragon-card")).toHaveCount(DRAGONS.length);
  // The pictures are lazy; all are needed here.
  await page.evaluate(() => {
    for (const img of document.querySelectorAll("img.silhouette")) img.loading = "eager";
  });
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll("img.silhouette")].every((img) => img.complete && img.naturalWidth > 0)), { timeout: 120_000 }).toBe(true);
  await page.evaluate(() => document.fonts.ready);

  const found = await page.evaluate(
    async ([level, size]) => {
      const canvas = Object.assign(document.createElement("canvas"), { width: size[0], height: size[1] });
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const PARTS = {
        "the points": ".VP img",
        "the size": ".size",
        per: ".per-text",
        "an egg": ".egg-icon",
        "a cave": ".habitats > *",
        "the number": ".number",
        "the cost": ".cost",
        "the ability": ".lower-container",
      };
      const out = { cards: 0, pictures: 0, under: [] };
      for (const card of document.querySelectorAll(".dragon-card")) {
        out.cards++;
        const img = card.querySelector("img.silhouette");
        if (!img) continue;
        out.pictures++;
        await img.decode();
        ctx.drawImage(img, 0, 0, size[0], size[1]);
        const { data } = ctx.getImageData(0, 0, size[0], size[1]);
        const place = img.getBoundingClientRect();
        const px = size[0] / place.width;
        const width = card.clientWidth;
        for (const [name, selector] of Object.entries(PARTS)) {
          for (const part of card.querySelectorAll(selector)) {
            const box = part.getBoundingClientRect();
            // The part's box in the picture's pixels.
            const left = Math.max(0, Math.floor((box.left - place.left) * px));
            const right = Math.min(size[0], Math.ceil((box.right - place.left) * px));
            const top = Math.max(0, Math.floor((box.top - place.top) * px));
            const bottom = Math.min(size[1], Math.ceil((box.bottom - place.top) * px));
            // How far the shape reaches into it, at half its grey or more: the
            // box round those pixels, and the lesser of its two sides.
            let reach = [Infinity, Infinity, -1, -1];
            for (let y = top; y < bottom; y++) {
              for (let x = left; x < right; x++) {
                const i = (y * size[0] + x) * 4;
                if ((data[i] + data[i + 1] + data[i + 2]) / 3 > level) continue;
                reach = [Math.min(reach[0], x), Math.min(reach[1], y), Math.max(reach[2], x + 1), Math.max(reach[3], y + 1)];
              }
            }
            if (reach[2] < 0) continue;
            const deep = Math.min(reach[2] - reach[0], reach[3] - reach[1]) / px / width;
            out.under.push({ card: card.querySelector(".upper-container").textContent, part: name, deep });
          }
        }
      }
      return out;
    },
    [HALF, PICTURE]
  );
  expect(found.cards).toBe(DRAGONS.length);
  expect(found.pictures).toBe(IDS.length);
  // A corner of a soft edge that reaches a px into a part's box is not "under" it: 1% of the card's width.
  const under = found.under.filter((hit) => hit.deep > 0.01).map((hit) => `${hit.card}: under ${hit.part} by ${(hit.deep * 100).toFixed(1)}% of the card's width`);
  expect(under).toEqual([]);
  test.info().annotations.push({ type: "reaches into a part's box by less than 1%", description: found.under.map((hit) => `${hit.card} ${hit.part} ${(hit.deep * 100).toFixed(2)}`).join("; ") || "none" });
  expectHealthyPage(page);
});
