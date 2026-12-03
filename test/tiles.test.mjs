// Data checks for the guild tiles and objective tiles. Run with `npm run test:data`.
//
// Sources (Stonemaier's own PDFs, linked from stonemaiergames.com/games/wyrmspan/rules-faq/):
// - Wyrmspan rulebook r19, 16 pages. p.1 component list: "4 (double-sided) Dragon Guild tiles",
//   "10 (double-sided) objective tiles". The 4-5 player side of the 4 guilds is drawn on p.1
//   (Seafarers also full size on p.12); 4 objective faces are drawn on p.1 and 4 others on p.14.
// - Wyrmspan Automa rulebook r6, 8 pages (named as a possible source; no entry uses it now).
// - Dragon Academy rulebook r10, 8 pages. p.1 component list: "5 double-sided Dragon Guild
//   tiles", "7 double-sided objective tiles"; p.1 draws the 4-5 player side of 4 guilds and
//   4 objective faces.
// Each guild tile is one guild: one side for 2-3 players, the other for 4-5 players.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const cards = read("../src/assets/cards.json");
const tiles = read("../src/assets/tiles.json");
const guilds = tiles.filter((t) => t.type === "Guild");
const objectives = tiles.filter((t) => t.type === "Objective");

// Tiles per box, from the component lists above
const BOX = {
  base: { guildTiles: 4, objectiveTiles: 10 },
  academy: { guildTiles: 5, objectiveTiles: 7 },
};

// Pages in each source PDF
const DOCUMENTS = {
  "Wyrmspan rulebook (r19)": { pages: 16, expansion: "base" },
  "Wyrmspan Automa rulebook (r6)": { pages: 8, expansion: "base" },
  "Dragon Academy rulebook (r10)": { pages: 8, expansion: "academy" },
};

const count = (list, expansion) => list.filter((t) => t.expansion === expansion).length;

test("only the two tile types, each from a known box", () => {
  for (const tile of tiles) {
    assert.ok(["Guild", "Objective"].includes(tile.type), `${tile.id}: type ${tile.type}`);
    assert.ok(tile.expansion in BOX, `${tile.id}: expansion ${tile.expansion}`);
  }
});

test("no box has more guild sides or objective faces than its tiles have", () => {
  for (const [expansion, box] of Object.entries(BOX)) {
    const names = new Set(guilds.filter((g) => g.expansion === expansion).map((g) => g.name));
    assert.ok(names.size <= box.guildTiles, `${expansion}: ${names.size} guilds`);
    assert.ok(count(guilds, expansion) <= 2 * box.guildTiles, `${expansion}: guild sides`);
    assert.ok(count(objectives, expansion) <= 2 * box.objectiveTiles, `${expansion}: objective faces`);
  }
  for (const name of new Set(guilds.map((g) => g.name))) {
    const sides = guilds.filter((g) => g.name === name).map((g) => g.players);
    assert.equal(new Set(sides).size, sides.length, `${name}: the same side twice`);
    assert.ok(sides.every((p) => p === "2-3" || p === "4-5"), `${name}: players ${sides}`);
  }
});

test("the site lists every side the rulebooks show in full, and only those", () => {
  // Base: the 4-5 side of all 4 guilds (p.1); DA: the 4-5 side of 4 of its 5 guilds (p.1).
  // The Guild of Magicians and every 2-3 player side are not shown in full.
  assert.equal(count(guilds, "base"), 4);
  assert.equal(count(guilds, "academy"), 4);
  assert.ok(guilds.every((g) => g.players === "4-5"));
  // Base: 4 faces on p.1 and 4 on p.14 (Hatchlings is on both); DA: 4 faces on p.1
  assert.equal(count(objectives, "base"), 7);
  assert.equal(count(objectives, "academy"), 4);
});

test("ids are unique, and none matches a card id", () => {
  const ids = tiles.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate tile id");
  const cardIds = new Set(cards.map((c) => String(c.id)));
  for (const id of ids) {
    assert.match(id, /^(guild|objective)-[a-z0-9-]+$/);
    assert.ok(!cardIds.has(id), `${id} is also a card id`);
  }
});

test("existing tile ids are unchanged", () => {
  assert.deepEqual(tiles.map((t) => t.id).sort(), [
    "guild-gamblers-4-5", "guild-highlands-4-5", "guild-kings-4-5", "guild-merchants-4-5",
    "guild-plains-4-5", "guild-rainforest-4-5", "guild-seafarers-4-5", "guild-veterinary-4-5",
    "objective-amethyst-abyss", "objective-cached-resources", "objective-cost-gold",
    "objective-cost-meat", "objective-crimson-cavern", "objective-eggs", "objective-entice-coins",
    "objective-hatchlings", "objective-large-dragons", "objective-medium-dragons",
    "objective-printed-4-vp",
  ]);
});

test("the cards themselves are unchanged (ids, types, numbers, names)", () => {
  assert.equal(cards.length, 363);
  const digest = createHash("sha256")
    .update(JSON.stringify(cards.map((c) => [c.id, c.type, c.number, c.name])))
    .digest("hex");
  assert.equal(digest, "cfbfb4068e276af578f22c751be050ebdac5932ac0ecad92c0d567a401317f0e");
});

test("every entry names its source document and real page numbers", () => {
  for (const tile of tiles) {
    const doc = DOCUMENTS[tile.source?.document];
    assert.ok(doc, `${tile.id}: unknown source ${tile.source?.document}`);
    assert.equal(doc.expansion, tile.expansion, `${tile.id}: source from the other box`);
    assert.ok(tile.source.pages.length > 0, `${tile.id}: no page`);
    for (const page of tile.source.pages) {
      assert.ok(Number.isInteger(page) && page >= 1 && page <= doc.pages, `${tile.id}: page ${page}`);
    }
  }
});

function texts(tile) {
  return [tile.name, tile.note, ...(tile.rows || []).map((r) => r.text)].filter(Boolean);
}

test("every icon token resolves to an icon file", () => {
  const icons = new URL("../src/assets/icons/", import.meta.url);
  let seen = 0;
  for (const tile of tiles) {
    for (const text of texts(tile)) {
      for (const [, token] of text.matchAll(/\[(.*?)\]/g)) {
        seen++;
        if (token.startsWith("VP")) {
          assert.match(token, /^VP-\d+$/, `${tile.id}: ${token}`);
        } else {
          assert.ok(existsSync(new URL(`${token}.svg`, icons)), `${tile.id}: no icon for [${token}]`);
        }
      }
      assert.doesNotMatch(text.replace(/\[.*?\]/g, ""), /[[\]]/, `${tile.id}: unbalanced brackets`);
      assert.equal((text.match(/\*/g) || []).length % 2, 0, `${tile.id}: unbalanced *bold*`);
    }
  }
  assert.ok(seen > 50, `only ${seen} icon tokens found`);
});

test("guild tiles are complete: rows with marker squares and the end-game row", () => {
  for (const g of guilds) {
    assert.ok(g.rows.length >= 4, `${g.id}: ${g.rows.length} rows`);
    for (const row of g.rows) {
      assert.ok([2, 3].includes(row.spaces), `${g.id}: ${row.spaces} squares`);
      assert.ok(row.text.trim().length > 5, `${g.id}: empty row`);
    }
    assert.ok(Array.isArray(g.endGame) && g.endGame.every((vp) => Number.isInteger(vp) && vp > 0));
    assert.ok(Number.isInteger(g.endGameUnlimited) && g.endGameUnlimited > 0);
  }
});

test("objective faces have four Automa numbers, one per round", () => {
  for (const o of objectives) {
    assert.equal(o.automa.length, 4, o.id);
    assert.ok(o.automa.every((n) => Number.isInteger(n) && n >= 0), o.id);
    assert.ok(o.name.length > 5, o.id);
  }
});
