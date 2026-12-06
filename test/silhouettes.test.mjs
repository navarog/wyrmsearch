// The dragon silhouettes: the list of ids the site reads, the pictures in
// public/silhouettes/ and the record beside them belong together, and every
// picture is of the one kind the card can draw. Run with `npm run test:data`.
//
// A dragon that is listed without a file would ask for a picture that is not
// there on every visit; a file that is not listed would be shipped and never
// shown. A picture with transparency, or of another size, would still be
// drawn, but not as the card's style places and blends it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { interfaceTexts } from "../scripts/i18n-texts.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (...parts) => readFileSync(join(root, ...parts));
const json = (...parts) => JSON.parse(read(...parts).toString());

const FOLDER = join("public", "silhouettes");
const ids = json("src", "assets", "silhouettes.json");
const cards = json("src", "assets", "cards.json");
const record = json(FOLDER, "shapes.json");
const inFolder = readdirSync(join(root, FOLDER)).sort();
const pictures = inFolder.filter((name) => name.endsWith(".webp"));
const cardById = new Map(cards.map((card) => [card.id, card]));

/**
 * What a WebP file is, read from its first bytes: the kind of its first chunk
 * ("VP8 " is a plain lossy picture, "VP8L" a lossless one, "VP8X" one with
 * extras such as transparency or animation) and, for a plain lossy picture,
 * its size in pixels.
 */
function webp(buf) {
  assert.equal(buf.toString("latin1", 0, 4), "RIFF", "not a RIFF file");
  assert.equal(buf.toString("latin1", 8, 12), "WEBP", "not a WebP file");
  assert.equal(buf.readUInt32LE(4), buf.length - 8, "the length in the header is not the file's");
  const kind = buf.toString("latin1", 12, 16);
  if (kind !== "VP8 ") return { kind };
  // The frame header: three bytes of tag, the start code 9d 01 2a, then
  // width and height as 14 bits each.
  assert.deepEqual([...buf.subarray(23, 26)], [0x9d, 0x01, 0x2a], "no start code of a lossy frame");
  return { kind, width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
}

test("the list is the ids of dragon cards, each once, in ascending order", () => {
  assert.ok(Array.isArray(ids) && ids.length > 0, "src/assets/silhouettes.json is not a list of ids");
  for (const id of ids) {
    const card = cardById.get(id);
    assert.ok(card, `id ${JSON.stringify(id)} is no card of cards.json`);
    assert.equal(card.type, "Dragon", `id ${id} (${card.name || card.number}) is not a dragon`);
  }
  assert.deepEqual(ids, [...new Set(ids)].sort((a, b) => a - b));
});

test("every listed dragon has a picture and every picture a listed dragon", () => {
  const listed = ids.map((id) => `${id}.webp`).sort();
  assert.deepEqual(listed.filter((name) => !pictures.includes(name)), [], "listed, but no file: the card would ask for a missing picture");
  assert.deepEqual(pictures.filter((name) => !listed.includes(name)), [], "a file, but not listed: shipped and never shown");
});

test("the folder holds the pictures, the record and the README, and nothing else", () => {
  const others = inFolder.filter((name) => !name.endsWith(".webp"));
  assert.deepEqual(others, ["README.md", "shapes.json"]);
});

test("every picture is a plain WebP of 450x685 without transparency", () => {
  for (const name of pictures) {
    const file = read(FOLDER, name);
    const { kind, width, height } = webp(file);
    // "VP8X" would be a file with transparency (or animation): the card
    // multiplies a grey shape on white onto its paper.
    assert.equal(kind, "VP8 ", `${name}: not a plain lossy WebP (first chunk "${kind}")`);
    assert.equal(`${width}x${height}`, "450x685", name);
    // The grey-on-white files are about 1.6 kB each; the same shapes with
    // transparency are 4 kB and more.
    assert.ok(file.length < 3500, `${name}: ${file.length} bytes, too heavy for a grey shape on white`);
  }
});

test("the record has one entry per picture, with the card and the file's checksum", () => {
  assert.deepEqual(record.canvas, [450, 685]);
  assert.deepEqual(record.shapes.map((shape) => shape.id), ids);
  for (const shape of record.shapes) {
    const card = cardById.get(shape.id);
    assert.equal(shape.number, card.number, `id ${shape.id}: card number`);
    assert.equal(shape.name, card.name, `id ${shape.id}: name`);
    const file = read(FOLDER, `${shape.id}.webp`);
    assert.equal(shape.bytes, file.length, `id ${shape.id}: bytes`);
    assert.equal(shape.sha256, createHash("sha256").update(file).digest("hex"), `id ${shape.id}: the file is not the one the record describes`);
    assert.ok(Array.isArray(shape.flags) && Array.isArray(shape.flag_kinds), `id ${shape.id}: flags`);
    assert.equal(typeof shape.cut.numbers, "string", `id ${shape.id}: the numbers of the cut`);
  }
});

test("260 of the 263 dragons have a silhouette, and the three without one are cards 84, 150 and 180", () => {
  const dragons = cards.filter((card) => card.type === "Dragon");
  assert.equal(dragons.length, 263);
  assert.equal(ids.length, 260);
  assert.deepEqual(
    dragons.filter((card) => !ids.includes(card.id)).map((card) => [card.id, card.number, card.name]),
    [
      [83, 84, "Malcontent Venomous Wyrm"],
      [149, 150, "Aerial Recluse"],
      [179, 180, "Beckoning Cricketcatcher"],
    ]
  );
  // The READMEs name the same numbers, and the three dragons.
  const beside = read(FOLDER, "README.md").toString().replace(/\s+/g, " ");
  const front = read("README.md").toString().replace(/\s+/g, " ");
  for (const [name, text] of [["public/silhouettes/README.md", beside], ["README.md", front]])
    assert.ok(text.includes(`${ids.length} of the ${dragons.length} dragons have a silhouette`), `${name}: how many dragons have a silhouette`);
  assert.ok(beside.includes("Three dragons have none: Malcontent Venomous Wyrm (card 84), Aerial Recluse (card 150) and Beckoning Cricketcatcher (card 180)."));
  // What the credit says is counted from the same list.
  const credit = read("src", "silhouettes", "SilhouetteCredit.jsx").toString();
  assert.match(credit, /shown: silhouetteCount/);
  assert.match(read("src", "silhouettes", "silhouettes.js").toString(), /export const silhouetteCount = ids\.length;/);
});

test("the record says of 31 shapes how they fall short of the dragon on the card, in three fixed sentences", () => {
  const PART = "a large part of the animal is left out";
  const PAINT = "an edge follows the stronger paint";
  const TOLD = "a white area could not be told by eye: paper or the animal";
  const short = record.shapes.filter((shape) => "shortfall" in shape);
  const count = (sentence) => short.filter((shape) => shape.shortfall.includes(sentence)).length;
  assert.equal(short.length, 31);
  assert.deepEqual([count(PART), count(PAINT), count(TOLD)], [23, 3, 6]);
  for (const shape of short) {
    const where = `card ${shape.number} (${shape.name})`;
    assert.ok(Array.isArray(shape.shortfall) && shape.shortfall.length > 0, `${where}: no sentence`);
    assert.deepEqual(shape.shortfall, [PART, PAINT, TOLD].filter((sentence) => shape.shortfall.includes(sentence)), `${where}: another sentence, one twice, or another order`);
    // The flags say where: no sentence without a flag of its kind.
    assert.ok(shape.flags.length > 0, `${where}: no flag`);
    if (shape.shortfall.includes(PART)) assert.ok(shape.flag_kinds.includes("part of the animal not in the shape"), `${where}: no flag for the part that is left out`);
  }
  // The other two sentences stand wherever a flag of their kind stands, in
  // every entry of the record, and nowhere else.
  for (const shape of record.shapes) {
    const where = `card ${shape.number} (${shape.name})`;
    const says = (sentence) => (shape.shortfall || []).includes(sentence);
    assert.equal(says(PAINT), shape.flag_kinds.includes("outline follows the stronger paint"), `${where}: the edge that follows the paint`);
    assert.equal(says(TOLD), shape.flag_kinds.includes("could not be told by eye"), `${where}: the area that could not be told`);
    // Such an area is counted, and one of the flags says which it is.
    assert.equal(shape.shape.white_areas_that_could_not_be_told, says(TOLD) ? 1 : undefined, `${where}: the count of areas that could not be told`);
    if (says(TOLD)) assert.equal(shape.flags.filter((flag) => flag.includes("could not be told")).length, 1, `${where}: the flag for the area`);
    for (const key of ["white_areas_closed_as_the_animal", "white_areas_kept_as_paper"]) assert.ok(Number.isInteger(shape.shape[key]) && shape.shape[key] >= 0, `${where}: ${key}`);
    // An entry holds what the README says it holds, and nothing more.
    assert.deepEqual(
      Object.keys(shape),
      ["id", "number", "name", "cut", "shape", "flags", "flag_kinds", ...("shortfall" in shape ? ["shortfall"] : []), "bytes", "sha256"],
      where
    );
  }
  // The README beside the pictures explains the three sentences, with the counts.
  const beside = read(FOLDER, "README.md").toString().replace(/\s+/g, " ");
  assert.ok(beside.includes(`${short.length} of the ${ids.length} shapes are known to fall short of the dragon on the card`));
  for (const sentence of [PART, PAINT, TOLD]) assert.ok(beside.includes(`"${sentence}" (${count(sentence)} shapes)`), `the README does not explain: ${sentence}`);
  assert.equal(short.filter((shape) => shape.shortfall.length > 1).length, 1);
  assert.ok(beside.includes("One shape is in two of these lists."));
  const front = read("README.md").toString().replace(/\s+/g, " ");
  assert.ok(front.includes(`${short.length} of the shapes are known to fall short of the dragon on the card`));
});

test("neither the record nor the README names a file of the publisher's or a path of a computer", () => {
  // The shapes were cut from the publisher's files, which are not in the
  // repository; their names stay out of it too.
  const fileName = /\.(psd|psb|jpe?g|png|tiff?|ai|eps|idml|indd|pdf|zip)\b/i;
  // A path from a root, whatever the root: a slash, a folder, a slash, more.
  // Paths inside the repository are written without the first slash.
  const path = /(^|[\s"'(`])(\/[\w.-]+\/[\w.-]|~\/|[A-Z]:\\)/m;
  for (const name of ["shapes.json", "README.md"]) {
    const text = read(FOLDER, name).toString();
    assert.equal(text.match(fileName)?.[0], undefined, `${name} names a file`);
    assert.equal(text.match(path)?.[0], undefined, `${name} names a path`);
  }
});

test("the card draws a picture only for a listed dragon, lazily, from the site's own folder", () => {
  const card = read("src", "card", "DragonCard.jsx").toString();
  // Drawn only when useSilhouette says so ...
  assert.match(card, /const withSilhouette = useSilhouette\(data\.id\);/);
  const picture = card.match(/\{withSilhouette && \(\s*<div className="silhouette-layer"[\s\S]*?<\/div>\s*\)\}/)?.[0];
  assert.ok(picture, "DragonCard.jsx: no picture that is drawn only when useSilhouette(data.id) says so");
  assert.equal(picture.match(/<img\b/g).length, 1, "one picture");
  assert.match(picture, /src=\{silhouetteUrl\(data\.id\)\}/);
  assert.match(picture, /loading="lazy"/);
  assert.match(picture, /alt=""/);
  assert.equal(card.match(/silhouetteUrl\(/g).length, 1, "the picture is drawn in one place");
  // ... which is for a listed dragon whose picture has not failed. A picture
  // that does not arrive says so, and is then not drawn: no broken-picture box.
  assert.match(picture, /onError=\{\(\) => silhouetteMissing\(data\.id\)\}/);
  const module = read("src", "silhouettes", "silhouettes.js").toString();
  assert.match(module, /useSyncExternalStore\(subscribe, \(\) => listed\.has\(cardId\) && !missing\.has\(cardId\)\)/);
  assert.match(module, /`\$\{process\.env\.PUBLIC_URL\}\/silhouettes\/\$\{cardId\}\.webp`/);
  assert.equal(module.match(/https?:\/\//), null, "silhouettes.js names another address");
  // The credit follows the same answer.
  const credit = read("src", "silhouettes", "SilhouetteCredit.jsx").toString();
  assert.match(credit, /const withSilhouette = useSilhouette\(card\.id\);/);
  assert.match(credit, /if \(!withSilhouette\) \{\s*return null;/);
});

test("the credit says how the shapes were made and names no owner of the art itself", () => {
  const FILE = "src/silhouettes/SilhouetteCredit.jsx";
  const credit = read("src", "silhouettes", "SilhouetteCredit.jsx").toString();
  // What the credit says is what it hands to the lookup (README, "Languages"),
  // each sentence whole; scripts/i18n-texts.mjs reads the texts off the code.
  const said = interfaceTexts(root)
    .texts.filter((entry) => entry.files.includes(FILE))
    .flatMap((entry) => (entry.kind === "plural" ? [entry.one, entry.text] : [entry.text]));
  // The panel of one card and the list of all say how in the same words.
  const how = said.filter((text) => text.includes("cut from the publisher's card art by a script, with no drawing"));
  assert.equal(how.length, 2, "the panel and the list each say how the shapes were made");
  // The cards' own art: the page's background picture is art of the game too.
  assert.ok(said.includes("The card's own art is not shown. The note at the foot of the page says whose the game and its art are."));
  assert.ok(
    said.some((text) =>
      text.startsWith("The cards' own art is not shown, and no part of it is in the shapes. The note at the foot of the page, after the last card,")
    )
  );
  // Whose the game and its art are is the footer's sentence, not the credit's.
  assert.doesNotMatch(credit.replace(/\s+/g, " "), /Stonemaier/);
  const footer = read("src", "footer", "Footer.jsx").toString().replace(/\s+/g, " ");
  assert.match(footer, /card names, text and art belong to Stonemaier Games/);
  // A name that is written the same in every language is put in as a value.
  for (const text of said) assert.doesNotMatch(text, /Wingsearch/, text);
  assert.match(credit, /as the bird silhouettes on \{site\} are\.", \{ site: "Wingsearch" \}\)/);
  // The names a screen reader says are texts too: of the mark and its
  // panel, with the card's name put in, of the list, and of its close button.
  for (const text of ["Silhouette credit for {name}", "Silhouette credits", "Silhouette credits ({count})", "Close"])
    assert.ok(said.includes(text), `not handed to the lookup: ${text}`);
  // Nothing is said past the lookup: no words between two tags, and no
  // label or title written out as an attribute.
  assert.equal(credit.match(/>[^<>{}]*[A-Za-z][^<>{}]*<\//)?.[0], undefined, "words between tags");
  assert.equal(credit.match(/\b(aria-label|title|alt|placeholder)="[^"]*[A-Za-z]/)?.[0], undefined, "a label written out");
  // The picture itself has no description to translate: it is decoration,
  // and the card's name says which dragon it is.
  assert.match(read("src", "card", "DragonCard.jsx").toString(), /className="silhouette"\s+src=\{silhouetteUrl\(data\.id\)\}\s+alt=""/);
});

test("the visual comparison asks for the lazy pictures each time it looks whether all are there", () => {
  // A card that is drawn after a view's steps has a lazy picture again. Asked
  // for once, before the wait, such a picture would never load below the
  // window, and the view would not be compared.
  const tool = read("scripts", "visual-diff.mjs").toString();
  const wait = tool.match(/await page\.waitForFunction\(\(\) => \{([\s\S]*?)\}\);/)?.[1];
  assert.ok(wait, "visual-diff.mjs: no wait for the pictures");
  assert.match(wait, /for \(const img of document\.querySelectorAll\('img\[loading="lazy"\]'\)\) img\.loading = "eager";/);
  assert.match(wait, /return \[\.\.\.document\.images\]\.every\(\(img\) => img\.complete\);/);
});
