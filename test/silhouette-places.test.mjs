// Where the dragon card puts its silhouette. Run with `npm run test:data`.
//
// The card's style puts the middle of the box every shape was fitted into at
// one place of the card, and src/assets/silhouette-places.json lists the few
// shapes whose visible part does not sit in the middle of that box, with how
// far each picture is moved. The style, the list and the script that writes
// the list have to agree on the numbers: a picture is placed by all three.
//
// Whether the list is what the pictures give needs a WebP decoder, so that
// is checked in the browser (e2e/silhouette-places.spec.mjs), as is the place
// of the shapes on the card.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { LIMIT, MIDDLE, PICTURE_WIDTH, asText, isOff, moveOf, placesFrom } from "../scripts/silhouette-places.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (...parts) => readFileSync(join(root, ...parts), "utf8");
const json = (...parts) => JSON.parse(read(...parts));

const PICTURE = [450, 685];
const ids = json("src", "assets", "silhouettes.json");
const cards = json("src", "assets", "cards.json");
const places = json("src", "assets", "silhouette-places.json");
const cardById = new Map(cards.map((card) => [card.id, card]));

/** The rule that places the picture: the text of the nested `.silhouette-layer` rule, and the value of one of its properties. */
const style = read("src", "card", "DragonCard.css");
const rule = style.match(/\n  \.silhouette-layer \{([\s\S]*?)\n  \}/)?.[1];
const property = (name) => rule?.match(new RegExp(`\\n\\s*${name}:\\s*([^;]+);`))?.[1].replace(/\s+/g, " ");

test("the card puts the middle of the shapes' box at 48% of its width and 48% of its height, the picture 60% of its width wide", () => {
  assert.ok(rule, "DragonCard.css: no nested rule for .silhouette-layer");
  assert.equal(property("--shape-width"), "60cqw");
  assert.equal(property("--shape-height"), "calc(var(--shape-width) * 685 / 450)");
  const left = property("--shape-left").match(/^calc\((\d+(?:\.\d+)?)cqw \+ \(var\(--shape-right, 0\) - (0\.\d+)\) \* var\(--shape-width\)\)$/);
  const top = property("--shape-top").match(/^calc\((\d+(?:\.\d+)?)% \+ var\(--shape-down, 0\) \* var\(--shape-width\) - (0\.\d+) \* var\(--shape-height\)\)$/);
  assert.ok(left, `--shape-left is written another way: ${property("--shape-left")}`);
  assert.ok(top, `--shape-top is written another way: ${property("--shape-top")}`);
  // Where on the card: measured on the owner's printed cards (5 Dec 2026).
  assert.equal(Number(left[1]), 48, "of the card's width");
  assert.equal(Number(top[1]), 48, "of the card's height");
  // Which point of the picture: the middle of the box the shapes were fitted
  // into, as the script that lists the moved shapes has it.
  assert.ok(Math.abs(Number(left[2]) - MIDDLE[0] / PICTURE[0]) < 0.00006, `${left[2]} of the picture's width is not ${MIDDLE[0]} of ${PICTURE[0]} px`);
  assert.ok(Math.abs(Number(top[2]) - MIDDLE[1] / PICTURE[1]) < 0.00006, `${top[2]} of the picture's height is not ${MIDDLE[1]} of ${PICTURE[1]} px`);
});

test("the picture and the cut of its layer are placed by the same four properties", () => {
  // The layer is cut to the picture's box, so that outside it the card is
  // drawn as without a silhouette. A picture moved without its cut would be
  // cut off, or leave a second copy of the paper where no picture is.
  const picture = style.match(/\n  \.silhouette \{([\s\S]*?)\n  \}/)?.[1].replace(/\s+/g, " ");
  assert.ok(picture, "DragonCard.css: no nested rule for .silhouette");
  for (const line of ["left: var(--shape-left);", "top: var(--shape-top);", "width: var(--shape-width);", "height: var(--shape-height);"])
    assert.ok(picture.includes(line), `.silhouette: ${line}`);
  assert.equal(
    property("clip-path"),
    "inset( var(--shape-top) calc(100% - var(--shape-left) - var(--shape-width)) calc(100% - var(--shape-top) - var(--shape-height)) var(--shape-left) )"
  );
  // Nothing else in the stylesheets places them.
  for (const file of [["src", "card", "DragonCard.css"], ["src", "silhouettes", "Silhouettes.css"], ["src", "App.css"], ["src", "index.css"]]) {
    const text = read(...file);
    const set = [...text.matchAll(/(--shape-[a-z]+)\s*:/g)].map((match) => match[1]);
    assert.deepEqual(set, file[2] === "DragonCard.css" ? ["--shape-width", "--shape-height", "--shape-left", "--shape-top"] : [], file.join("/"));
  }
});

test("the list of moved shapes holds listed dragons, in ascending order, each further off the middle than the limit and moved by exactly that", () => {
  assert.deepEqual(places.middle, MIDDLE);
  assert.equal(places.limit, LIMIT);
  assert.ok(Array.isArray(places.moved));
  const moved = places.moved.map((shape) => shape.id);
  assert.deepEqual(moved, [...new Set(moved)].sort((a, b) => a - b));
  for (const shape of places.moved) {
    const card = cardById.get(shape.id);
    assert.ok(ids.includes(shape.id), `id ${shape.id} has no silhouette`);
    assert.equal(shape.number, card.number, `id ${shape.id}: card number`);
    assert.equal(shape.name, card.name, `id ${shape.id}: name`);
    const [left, top, right, bottom] = shape.box;
    assert.ok(shape.box.length === 4 && shape.box.every(Number.isInteger), `id ${shape.id}: box`);
    assert.ok(0 <= left && left < right && right <= PICTURE[0] && 0 <= top && top < bottom && bottom <= PICTURE[1], `id ${shape.id}: the box is not in the picture`);
    assert.ok(isOff(shape.box), `id ${shape.id}: lies ${Math.hypot(shape.right, shape.down).toFixed(1)} px off, which is within the limit`);
    assert.deepEqual({ right: shape.right, down: shape.down }, moveOf(shape.box), `id ${shape.id}: the move is not the one its box gives`);
  }
  // As the script writes it: one shape per line.
  const boxes = new Map(places.moved.map((shape) => [shape.id, shape.box]));
  assert.equal(read("src", "assets", "silhouette-places.json"), asText(placesFrom(boxes, cards)));
});

test("the list is kept short: a shape is moved only when it lies 4% of the card's width off or more", () => {
  // 30 px of a picture that is drawn 60% of the card's width wide.
  assert.equal(LIMIT, 30);
  assert.equal(PICTURE_WIDTH, PICTURE[0]);
  assert.ok(Math.abs((LIMIT / PICTURE_WIDTH) * 0.6 - 0.04) < 1e-9);
  // More than a handful would be a sign that the rule for all is off.
  assert.ok(places.moved.length <= 8, `${places.moved.length} shapes are moved one by one`);
});

test("a box in the middle is not listed, one beyond the limit is, and the move brings its middle to the middle", () => {
  const boxAt = (x, y) => [x - 80, y - 120, x + 80, y + 120];
  assert.equal(isOff(boxAt(...MIDDLE)), false);
  assert.equal(isOff(boxAt(MIDDLE[0], MIDDLE[1] - LIMIT)), false, "at the limit: not listed");
  assert.equal(isOff(boxAt(MIDDLE[0], MIDDLE[1] - LIMIT - 1)), true);
  assert.equal(isOff(boxAt(MIDDLE[0] + 22, MIDDLE[1] - 22)), true, "the distance counts, not each direction alone");
  assert.deepEqual(moveOf(boxAt(MIDDLE[0] - 7, MIDDLE[1] - 40)), { right: 7, down: 40 });
  const list = placesFrom(
    new Map([
      [3, boxAt(MIDDLE[0], MIDDLE[1] - 50)],
      [1, boxAt(MIDDLE[0] + 2, MIDDLE[1])],
      [0, boxAt(MIDDLE[0] - 40, MIDDLE[1])],
    ]),
    [0, 1, 3].map((id) => ({ id, number: id + 1, name: `Dragon ${id}` }))
  );
  assert.deepEqual(list.moved.map((shape) => [shape.id, shape.number, shape.right, shape.down]), [[0, 1, 40, 0], [3, 4, 0, 50]]);
  assert.deepEqual(JSON.parse(asText(list)), list);
  assert.deepEqual(JSON.parse(asText({ ...list, moved: [] })).moved, []);
});

test("the card hands a moved shape's move to its layer, in picture widths", () => {
  const card = read("src", "card", "DragonCard.jsx");
  assert.match(card, /<div className="silhouette-layer" style=\{\{ backgroundImage: `url\("\$\{backgroundImage\}"\)`, \.\.\.silhouettePlace\(data\.id\) \}\}>/);
  const module = read("src", "silhouettes", "silhouettes.js");
  assert.match(module, /import places from "\.\.\/assets\/silhouette-places\.json";/);
  assert.match(module, new RegExp(`const PICTURE_WIDTH = ${PICTURE_WIDTH};`));
  assert.match(module, /\{ "--shape-right": shape\.right \/ PICTURE_WIDTH, "--shape-down": shape\.down \/ PICTURE_WIDTH \}/);
});

test("the script that lists the moved shapes reads the pictures and the card list, and nothing of the art", () => {
  const script = read("scripts", "silhouette-places.mjs");
  // What it opens: the list of ids, the pictures, the cards' names and its own output.
  const opened = [...script.matchAll(/\b(?:json|readFileSync|writeFileSync)\(([^;\n]*)/g)].map((match) => match[1]);
  assert.ok(opened.length >= 4, "the script opens files another way");
  for (const what of opened)
    assert.match(what, /^("src", "assets", "(silhouettes|cards)\.json"\)|join\(root, "public", "silhouettes", `\$\{id\}\.webp`\)\)|target\b|join\(root, \.\.\.parts\))/, what);
  assert.match(script, /const target = join\(root, "src", "assets", "silhouette-places\.json"\);/);
  // No address is opened: the browser only decodes the files it is handed.
  assert.equal(script.match(/https?:\/\//), null);
  assert.equal(script.match(/\.goto\(/), null);
});
