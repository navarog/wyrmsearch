// Data-contract tests for src/assets/cards.json. Run with "npm run test:data".
//
// The schema below is taken from the code that reads the cards:
// src/card/Card.jsx, DragonCard.jsx, CaveCard.jsx and src/search/Search.jsx.
// A card that breaks it either crashes the page (a missing icon file throws
// inside React and the whole list goes blank) or silently disappears from the
// list (an unknown expansion or personality is filtered out).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ASSETS = join(ROOT, "src/assets");
const ICONS = join(ASSETS, "icons");
const SNAPSHOT = join(ROOT, "test/fixtures/card-ids.json");

const cards = JSON.parse(readFileSync(join(ASSETS, "cards.json"), "utf8"));
const iconNames = new Set(
  readdirSync(ICONS).filter((f) => f.endsWith(".svg")).map((f) => f.slice(0, -4))
);

const TYPES = ["Dragon", "Cave"]; // Card.jsx renders nothing for other types.
const EXPANSIONS = ["base", "academy"]; // Search.jsx shows only these.
const PERSONALITIES = ["Shy", "Playful", "Helpful", "Aggressive"]; // DragonCard backgroundMap and Search filter.
const SIZES = ["Hatchling", "Fledgling", "Small", "Medium", "Large"];
const HABITATS = ["Crimson Cavern", "Golden Grotto", "Amethyst Abyss"];
const COSTS = ["Coin", "Meat", "Gold", "Crystal", "Egg", "Milk"]; // costToIcons in DragonCard.jsx

// Known data defects: [card id, check name, why]. Each entry silences one
// failure. Fix the card, then delete its entry. None are known today.
const KNOWN_DEFECTS = [];

const label = (c) =>
  c.type === "Dragon" ? c.name : `Cave card ${c.number} (${c.expansion})`;
const isKnown = (card, check) =>
  KNOWN_DEFECTS.some(([id, name]) => id === card.id && name === check);

/** Runs `check(card)` on every card; collects all failures into one message. */
function eachCard(check, fn, filter = () => true) {
  const failures = [];
  for (const card of cards.filter(filter)) {
    const problems = [fn(card)].flat().filter(Boolean);
    if (isKnown(card, check)) {
      // A fixed card must not keep its exception, or the next defect would hide behind it.
      if (!problems.length) failures.push(`id ${card.id}: fixed, delete its KNOWN_DEFECTS entry`);
      continue;
    }
    for (const p of problems) failures.push(`id ${card.id} "${label(card)}": ${p}`);
  }
  assert.deepEqual(failures, [], `${check}:\n  ${failures.join("\n  ")}\n`);
}

const isInt = (v) => Number.isInteger(v);
const nullOrCount = (v) => v === null || (isInt(v) && v >= 0);

/** Icon names a card's text refers to, as renderTextLine and renderFledglingAbility read them. */
function textIcons(text) {
  return [...String(text).matchAll(/\[(.*?)\]/g)].map((m) => m[1]);
}

/**
 * `[VP-n]` tokens are drawn by renderTextLine as the number n next to VP.svg,
 * so they need no file of their own. That is the only token without a file.
 */
const isPointToken = (name) => name.startsWith("VP");

test("cards.json is a non-empty array", () => {
  assert.ok(Array.isArray(cards) && cards.length > 0);
});

test("every card has the shared fields with the right types", () => {
  eachCard("shared fields", (c) => [
    !isInt(c.id) && `id must be an integer, got ${JSON.stringify(c.id)}`,
    typeof c.sort_id !== "number" && `sort_id must be a number, got ${JSON.stringify(c.sort_id)}`,
    !TYPES.includes(c.type) && `type must be one of ${TYPES}, got ${JSON.stringify(c.type)}`,
    !EXPANSIONS.includes(c.expansion) &&
      `expansion must be one of ${EXPANSIONS}, got ${JSON.stringify(c.expansion)}`,
    !(isInt(c.number) && c.number > 0) && `number must be a positive integer, got ${JSON.stringify(c.number)}`,
    !(typeof c.ability === "string" && c.ability.trim()) && "ability must be a non-empty string",
    !(typeof c.abilityType === "string" && c.abilityType) && "abilityType must be a non-empty string",
  ]);
});

test("every dragon has the fields DragonCard.jsx reads", () => {
  eachCard(
    "dragon fields",
    (c) => [
      !(typeof c.name === "string" && c.name.trim()) && "name must be a non-empty string",
      !PERSONALITIES.includes(c.personality) &&
        `personality must be one of ${PERSONALITIES}, got ${JSON.stringify(c.personality)}`,
      !SIZES.includes(c.size) && `size must be one of ${SIZES}, got ${JSON.stringify(c.size)}`,
      !(typeof c.VP === "number" && c.VP >= 0) && `VP must be a number >= 0, got ${JSON.stringify(c.VP)}`,
      // Array(Number(capacity)) throws for fractions and negatives.
      !nullOrCount(c.capacity) && `capacity must be null or a whole number >= 0, got ${c.capacity}`,
      ...COSTS.map((f) => !nullOrCount(c[f]) && `${f} must be null or a whole number >= 0, got ${c[f]}`),
      ...HABITATS.map(
        (h) => ![null, "x"].includes(c[h]) && `"${h}" must be null or "x", got ${JSON.stringify(c[h])}`
      ),
      ![null, "x"].includes(c.ignoreCost) && `ignoreCost must be null or "x", got ${JSON.stringify(c.ignoreCost)}`,
      !HABITATS.some((h) => c[h]) && "a dragon must live in at least one cave",
      // Only hatchlings split abilityType on ", "; the others load it as one file name.
      c.size !== "Hatchling" && c.abilityType.includes(",") &&
        `only hatchlings may have several ability types, got "${c.abilityType}"`,
      // renderFledglingAbility needs "<resources><br><effect>".
      c.size === "Fledgling" && c.ability.split("<br>").length !== 2 &&
        "a fledgling's ability must be two lines separated by one <br>",
    ],
    (c) => c.type === "Dragon"
  );
});

test("every cave card has only the fields CaveCard.jsx reads", () => {
  const dragonOnly = ["name", "personality", "size", "VP", "capacity", "ignoreCost", ...COSTS, ...HABITATS];
  eachCard(
    "cave fields",
    (c) => dragonOnly.filter((f) => c[f] !== null).map((f) => `${f} should be null on a cave card`),
    (c) => c.type === "Cave"
  );
});

test("ids are unique, and card numbers are unique per type", () => {
  const seen = new Map();
  const dupes = [];
  for (const c of cards) {
    for (const key of [`id ${c.id}`, `sort_id ${c.sort_id}`, `${c.type} number ${c.number}`]) {
      if (seen.has(key)) dupes.push(`${key}: "${seen.get(key)}" and "${label(c)}"`);
      seen.set(key, label(c));
    }
  }
  assert.deepEqual(dupes, [], `duplicates:\n  ${dupes.join("\n  ")}`);
});

test("ids are stable: no existing id changes meaning or disappears", () => {
  const current = Object.fromEntries(
    [...cards].sort((a, b) => a.id - b.id).map((c) => [String(c.id), label(c)])
  );
  if (process.env.UPDATE_CARD_IDS) {
    writeFileSync(SNAPSHOT, JSON.stringify(current, null, 2) + "\n");
    return;
  }
  const snapshot = JSON.parse(readFileSync(SNAPSHOT, "utf8"));
  const changed = Object.entries(snapshot)
    .filter(([id, name]) => current[id] !== name)
    .map(([id, name]) =>
      current[id] === undefined ? `id ${id} "${name}" is gone` : `id ${id} was "${name}", now "${current[id]}"`
    );
  assert.deepEqual(
    changed,
    [],
    `Card ids changed meaning:\n  ${changed.join("\n  ")}\n\n` +
      "An id should keep pointing at the same card, so data fixes cannot swap cards by accident.\n" +
      "Adding cards is fine. If a change above is intended (for example a corrected card\n" +
      "name), update the snapshot and commit it:\n\n" +
      "  UPDATE_CARD_IDS=1 npm run test:data\n" +
      `  git add ${relative(ROOT, SNAPSHOT)}\n`
  );
});

test("every [Icon] token in card text has an icon file", () => {
  eachCard("text icons", (c) =>
    textIcons(c.ability)
      .filter((name) => !isPointToken(name) && !iconNames.has(name))
      .map((name) => `[${name}] has no src/assets/icons/${name}.svg`)
  );
});

test("every [VP-n] token is a whole number of points", () => {
  eachCard("point tokens", (c) =>
    textIcons(c.ability)
      .filter((name) => isPointToken(name) && !/^VP-\d+$/.test(name))
      .map((name) => `[${name}] should look like [VP-3]`)
  );
});

test("every ability type and cost has an icon file", () => {
  eachCard("ability and cost icons", (c) => [
    ...c.abilityType
      .split(", ")
      .filter((name) => !iconNames.has(name))
      .map((name) => `abilityType "${name}" has no src/assets/icons/${name}.svg`),
    ...COSTS.filter((f) => c[f] && !iconNames.has(f)).map((f) => `cost ${f} has no icon file`),
  ]);
});

test("card text has balanced [icon] and *bold* markers", () => {
  eachCard("markers", (c) => [
    (c.ability.match(/\[/g) || []).length !== (c.ability.match(/\]/g) || []).length &&
      "unbalanced [ ]",
    (c.ability.match(/\*/g) || []).length % 2 !== 0 && "odd number of * (bold)",
  ]);
});

test("every image and font in src/assets is used", () => {
  // A file counts as used when the source code names it, or when card data
  // refers to it by name (icons are loaded with require(`../assets/icons/${name}.svg`)).
  const source = listFiles(join(ROOT, "src"))
    .filter((f) => /\.(jsx?|css|scss)$/.test(f))
    .map((f) => readFileSync(f, "utf8").replace(/\\/g, ""))
    .join("\n");
  const dataNames = new Set([
    ...cards.flatMap((c) => textIcons(c.ability)),
    ...cards.flatMap((c) => c.abilityType.split(", ")),
    ...COSTS.filter((f) => cards.some((c) => c[f])),
    "NoResourceCost", // costToIcons shows it when a dragon costs nothing
  ]);
  const orphans = listFiles(ASSETS)
    .filter((f) => !f.endsWith(".json"))
    .filter((f) => {
      const name = f.split("/").pop();
      if (source.includes(name)) return false;
      return !(f.startsWith(ICONS) && dataNames.has(name.replace(/\.svg$/, "")));
    })
    .map((f) => relative(ROOT, f));
  assert.deepEqual(orphans, [], `files nothing refers to:\n  ${orphans.join("\n  ")}`);
});

test("card counts match the publisher's component lists", () => {
  // Sources (Stonemaier Games component lists, read 2026-12-03):
  //   https://stonemaiergames.com/games/wyrmspan/
  //     "183 dragon cards (148 full-grown dragons and 35 hatchlings)", "75 cave cards"
  //   https://stonemaiergames.com/games/wyrmspan/dragon-academy/
  //     "80 dragon cards", "25 cave cards"
  //     (its "5 updated dragon cards and 2 updated cave cards" replace base
  //     cards and are not extra cards)
  const count = (fn) => cards.filter(fn).length;
  assert.deepEqual(
    {
      "base dragons": count((c) => c.expansion === "base" && c.type === "Dragon"),
      "base hatchlings": count((c) => c.expansion === "base" && c.size === "Hatchling"),
      "base caves": count((c) => c.expansion === "base" && c.type === "Cave"),
      "academy dragons": count((c) => c.expansion === "academy" && c.type === "Dragon"),
      "academy caves": count((c) => c.expansion === "academy" && c.type === "Cave"),
    },
    {
      "base dragons": 183,
      "base hatchlings": 35,
      "base caves": 75,
      "academy dragons": 80,
      "academy caves": 25,
    }
  );
});

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listFiles(join(dir, e.name)) : [join(dir, e.name)]
  );
}
