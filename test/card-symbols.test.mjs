// The ability symbol of a card: the picture beside its ability that says when
// the ability is used (WhenPlayed, Adventurer, OncePerRound and EndGame in
// src/assets/icons/). It is `abilityType` in src/assets/cards.json and the
// column of that name in the sheet "Master" of scripts/cards.xlsx, which
// scripts/cards_to_json.py makes the file from. The card draws it, and the
// panel's filter "Filter by ability type" lists a dragon by it.
//
// Three dragons had another symbol on the site than on the card as printed,
// and were mended together. Each is held here with its ground. And the sheet
// and the made file must say the same symbol for every card: a symbol mended
// in the file alone would be gone with the next run of the script, and one
// mended in the sheet alone would not be on the site.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

const cards = JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8"));

// Number and name of the dragon, the symbol of the printed card, the symbol
// the site had, and what the mend rests on.
const MENDED = [
  { number: 244, name: "Rancorous Lindworm", symbol: "WhenPlayed", was: "Adventurer", ground: "a visitor's report (issue 52) and the card as printed" },
  { number: 103, name: "Miserly Amphiptere", symbol: "Adventurer", was: "EndGame", ground: "the card as printed" },
  { number: 262, name: "Machiavelli's Dragon", symbol: "OncePerRound", was: "Adventurer", ground: "the card as printed" },
];

// A workbook is a zip of XML files. Node reads neither by itself and the
// suite takes no package for it, so the next three functions read what this
// check needs of each: the files of a zip that are stored or deflated, and
// the cells of a sheet that hold a text or a number. Anything they do not
// know fails the test; it is not passed over.

/** The files of a zip, by name. */
function unzip(bytes) {
  const end = bytes.lastIndexOf(Buffer.from("PK\x05\x06", "latin1"));
  assert.ok(end >= 0, "the workbook is not a zip");
  const files = {};
  let at = bytes.readUInt32LE(end + 16);
  for (let left = bytes.readUInt16LE(end + 10); left > 0; left--) {
    assert.equal(bytes.readUInt32LE(at), 0x02014b50, "the zip's list of files");
    const method = bytes.readUInt16LE(at + 10);
    const packed = bytes.readUInt32LE(at + 20);
    const nameLength = bytes.readUInt16LE(at + 28);
    const name = bytes.toString("utf8", at + 46, at + 46 + nameLength);
    const local = bytes.readUInt32LE(at + 42);
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    const data = bytes.subarray(start, start + packed);
    assert.ok(method === 0 || method === 8, `${name} is packed in a way this test does not read (${method})`);
    files[name] = (method === 8 ? inflateRawSync(data) : data).toString("utf8");
    at += 46 + nameLength + bytes.readUInt16LE(at + 30) + bytes.readUInt16LE(at + 32);
  }
  return files;
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const plain = (text) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, name) => {
    if (name[0] !== "#") return ENTITIES[name] ?? assert.fail(`the entity ${whole}`);
    return String.fromCodePoint(name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1)));
  });
const attributes = (tag) => Object.fromEntries([...tag.matchAll(/([\w:]+)="([^"]*)"/g)].map(([, name, value]) => [name, plain(value)]));
/** The text of an element that holds `<t>` parts: all of them, one after the other. */
const textOf = (xml) => [...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map(([, text]) => plain(text)).join("");

/** The rows of a sheet of the workbook, each an object by the names of the first row. */
function sheetRows(path, sheetName) {
  const files = unzip(readFileSync(new URL(path, import.meta.url)));
  const strings = [...(files["xl/sharedStrings.xml"] || "").matchAll(/<si\b[^>]*?(?:\/>|>(.*?)<\/si>)/gs)].map(([, si = ""]) =>
    textOf(si.replace(/<rPh\b.*?<\/rPh>/gs, ""))
  );
  const sheet = [...files["xl/workbook.xml"].matchAll(/<sheet\b[^>]*>/g)].map(([tag]) => attributes(tag)).find(({ name }) => name === sheetName);
  assert.ok(sheet, `the workbook has no sheet "${sheetName}"`);
  const link = [...files["xl/_rels/workbook.xml.rels"].matchAll(/<Relationship\b[^>]*>/g)]
    .map(([tag]) => attributes(tag))
    .find(({ Id }) => Id === sheet["r:id"]);
  const xml = files[`xl/${link.Target.replace(/^\/?(xl\/)?/, "")}`];
  assert.ok(xml, `the sheet "${sheetName}" has no file in the workbook`);

  const rows = [...xml.matchAll(/<row\b[^>]*>(.*?)<\/row>/gs)].map(([, row]) =>
    Object.fromEntries(
      [...row.matchAll(/<c\b([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)].map(([, tag, inside = ""]) => {
        const { r, t } = attributes(tag);
        const value = inside.match(/<v>([^<]*)<\/v>/)?.[1];
        const column = r.replace(/\d+$/, "");
        if (t === "s") return [column, strings[Number(value)] ?? assert.fail(`${r} names a text the workbook does not have`)];
        if (t === "inlineStr") return [column, textOf(inside)];
        if (t === "str") return [column, plain(value ?? "")];
        assert.ok(t === undefined || t === "n", `${r} holds a kind of value this test does not read (${t})`);
        return [column, value === undefined ? null : Number(value)];
      })
    )
  );
  const [header, ...rest] = rows;
  return rest.map((row) => Object.fromEntries(Object.entries(header).map(([column, name]) => [name, row[column] ?? null])));
}

const rows = sheetRows("../scripts/cards.xlsx", "Master");
const called = (card) => `${card.type} ${card.number}`;

for (const { number, name, symbol, was, ground } of MENDED) {
  test(`${number} ${name} has the symbol ${symbol}, not ${was}: ${ground}`, () => {
    const made = cards.filter((card) => card.type === "Dragon" && card.number === number);
    const written = rows.filter((row) => row.type === "Dragon" && row.number === number);
    assert.deepEqual(
      { "cards.json": made.map((card) => [card.name, card.abilityType]), "cards.xlsx": written.map((row) => [row.name, row.abilityType]) },
      { "cards.json": [[name, symbol]], "cards.xlsx": [[name, symbol]] }
    );
  });
}

test("the sheet and cards.json say the same symbol for every card", () => {
  // The reading above is of the right sheet: it has the cards, each once.
  assert.ok(cards.some((card) => card.type === "Dragon") && cards.some((card) => card.type === "Cave"));
  assert.equal(new Set(rows.map(called)).size, rows.length, "a card stands twice in the sheet");
  assert.equal(new Set(cards.map(called)).size, cards.length, "a card stands twice in cards.json");
  assert.deepEqual(
    Object.fromEntries(rows.map((row) => [called(row), row.abilityType])),
    Object.fromEntries(cards.map((card) => [called(card), card.abilityType]))
  );
});
