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
