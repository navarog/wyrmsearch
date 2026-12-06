// Which dragon silhouettes do not sit in the middle of their place in the
// picture, and how far each has to be moved.
//
//   node scripts/silhouette-places.mjs           writes src/assets/silhouette-places.json
//   node scripts/silhouette-places.mjs --check   says whether that file is what the pictures give
//
// Every shape was fitted into the same box of its 450x685 picture, from
// (50, 100) to (440, 550), and the card puts the middle of that box where
// the printed card has the middle of its dragon (src/card/DragonCard.css).
// The softening fades thin parts, though. Where a long thin tail has faded,
// what is left to see of the dragon stands off the middle. A shape is listed
// here when the middle of what is drawn of it at half its grey or more lies
// further from the middle of the box than LIMIT; the card then moves its
// picture by that much.
//
// This reads public/silhouettes/<id>.webp for the ids of
// src/assets/silhouettes.json, and the cards' numbers and names for the
// list; nothing else, and nothing of the art. A WebP is decoded by the
// Chromium of the browser tests (`npx playwright install chromium`), on an
// empty page: no address is opened.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The middle of the box every shape was fitted into, in pixels of the picture. */
export const MIDDLE = [245, 325];
/** The picture's width in pixels: the unit the card moves a picture in. */
export const PICTURE_WIDTH = 450;
/**
 * How far the middle of the visible shape may lie from MIDDLE, in pixels of
 * the picture, before the shape is listed. The picture is drawn 60% of the
 * card's width wide, so 30 px are 4% of the card's width. On the printed
 * cards that were measured the dragons' own middles lie up to 4.8% of the
 * card's width from their mean place.
 */
export const LIMIT = 30;
/** The shape's grey on white. "Half its grey" is half way between the two. */
export const GREY = 161;
export const HALF = (255 + GREY) / 2;

/**
 * Runs in a page. The box round every pixel of a picture that is as dark as
 * `level` or darker: [left, top, right, bottom] in the picture's pixels, the
 * right and bottom edge just outside the last such pixel. `source` is
 * anything a canvas can draw.
 */
export function boxInPage([source, level]) {
  const draw = async () => {
    const bitmap = typeof source === "string" ? await createImageBitmap(await (await fetch(source)).blob()) : source;
    const canvas = Object.assign(document.createElement("canvas"), { width: bitmap.width, height: bitmap.height });
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0);
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  };
  return draw().then(({ data, width, height }) => {
    const box = [Infinity, Infinity, -1, -1];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        // The files are grey: the three colours agree to a step or two.
        if ((data[i] + data[i + 1] + data[i + 2]) / 3 > level) continue;
        if (x < box[0]) box[0] = x;
        if (y < box[1]) box[1] = y;
        if (x + 1 > box[2]) box[2] = x + 1;
        if (y + 1 > box[3]) box[3] = y + 1;
      }
    }
    return { width, height, box: box[2] < 0 ? null : box };
  });
}

/** How far a picture is to be moved so that the middle of `box` comes to MIDDLE: right and down, in pixels. */
export function moveOf(box) {
  return { right: MIDDLE[0] - (box[0] + box[2]) / 2, down: MIDDLE[1] - (box[1] + box[3]) / 2 };
}

/** Whether a shape with this box is listed. */
export function isOff(box) {
  const { right, down } = moveOf(box);
  return Math.hypot(right, down) > LIMIT;
}

/** The list, from the box of every picture: `boxes` maps a card id to its box, `cards` are the cards of cards.json. */
export function placesFrom(boxes, cards) {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const moved = [...boxes]
    .filter(([, box]) => isOff(box))
    .sort(([a], [b]) => a - b)
    .map(([id, box]) => ({ id, number: byId.get(id).number, name: byId.get(id).name, box, ...moveOf(box) }));
  return {
    note:
      "The silhouettes that do not sit in the middle of their place in the picture: `box` is what is drawn of the shape at half its grey or more, `right` and `down` are how far the card moves the picture, all in pixels of the 450x685 picture. Written by scripts/silhouette-places.mjs from the pictures; do not edit by hand.",
    middle: MIDDLE,
    limit: LIMIT,
    moved,
  };
}

/** One shape per line, so that a change to one shape is one line of a diff. */
export function asText(places) {
  const { moved, ...head } = places;
  const lines = moved.map((shape) => "  " + JSON.stringify(shape)).join(",\n");
  return JSON.stringify(head, null, 1).slice(0, -2) + ',\n "moved": [' + (lines ? "\n" + lines + "\n " : "") + "]\n}\n";
}

async function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const json = (...parts) => JSON.parse(readFileSync(join(root, ...parts), "utf8"));
  const ids = json("src", "assets", "silhouettes.json");
  const target = join(root, "src", "assets", "silhouette-places.json");
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const boxes = new Map();
  for (const id of ids) {
    const file = readFileSync(join(root, "public", "silhouettes", `${id}.webp`));
    const { box } = await page.evaluate(boxInPage, [`data:image/webp;base64,${file.toString("base64")}`, HALF]);
    if (!box) throw new Error(`${id}.webp: nothing in it is as dark as half the shape's grey`);
    boxes.set(id, box);
  }
  await browser.close();
  const text = asText(placesFrom(boxes, json("src", "assets", "cards.json")));
  const listed = JSON.parse(text).moved;
  const off = [...boxes.values()].map((box) => Math.hypot(moveOf(box).right, moveOf(box).down)).sort((a, b) => b - a);
  console.log(`${ids.length} pictures; ${listed.length} lie more than ${LIMIT} px off the middle:`);
  for (const shape of listed) console.log(`  ${shape.number} ${shape.name} (id ${shape.id}): right ${shape.right}, down ${shape.down}`);
  console.log(`the next one lies ${off[listed.length]?.toFixed(1)} px off`);
  if (process.argv.includes("--check")) {
    let now = "";
    try {
      now = readFileSync(target, "utf8");
    } catch {
      // no file yet
    }
    if (now !== text) {
      console.error("src/assets/silhouette-places.json is not what the pictures give: run this script without --check");
      process.exit(1);
    }
    console.log("src/assets/silhouette-places.json is what the pictures give");
    return;
  }
  writeFileSync(target, text);
  console.log("wrote src/assets/silhouette-places.json");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main();
}
