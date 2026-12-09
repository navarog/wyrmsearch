// The languages this site ships (README, "Languages"): the file of each
// language of public/i18n/languages.js, and its rulings file, held against
// the site's own cards, tiles, rulings and texts. Every file is a machine translation that nobody has
// read, made outside the repository; these tests do not judge a wording.
// They hold what the site relies on: that a file is what the browser can
// load, that it gives texts only where the site has one, that it says of
// every card text where the text came from, and that the list says of each
// language what its file is. Run with `npm run test:data`;
// e2e/languages.spec.mjs opens each language in a browser.
//
// This file is the site's own. test/languages.test.mjs, which is the same
// on every card search, holds the list against e2e/languages.site.mjs and
// the folder against the list.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { languageCode } from "../src/i18n/i18n.mjs";
import { provenanceOf } from "../src/i18n/provenance.mjs";
import { interfaceTexts } from "../scripts/i18n-texts.mjs";

const url = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(url(path), "utf8");
const readJson = (path) => JSON.parse(read(path));
// A file of public/i18n as the browser's import() reads it: what it exports.
const load = async (path) => (await import(`data:text/javascript,${encodeURIComponent(read(path))}`)).default;

// ---- This site: its entries, and the texts of each that a language can
// replace (src/search/catalogue.js)

const CARDS = readJson("src/assets/cards.json");
const TILES = readJson("src/assets/tiles.json");
const ENTRIES = [...CARDS, ...TILES];
const isTile = (entry) => TILES.includes(entry);
// The site's rulings, by id (src/assets/rulings.json has them card by card).
const RULING_IDS = new Set(
  Object.values(readJson("src/assets/rulings.json"))
    .flat()
    .map((ruling) => ruling.id)
);
// What the note of a card or a tile calls each of its texts, by the key a
// file names the text with in `m`, and the other keys of a file that hold
// the same text, as src/search/catalogue.js has them.
const CARD_TEXTS = { name: "name", ability: "ability" };
const TILE_TEXTS = { name: "name", rows: "ability", note: "text" };
const SAME_TEXT = { ability: ["printings"] };
// The texts of an entry, one by one: `key` is what `m` names it by, `kind`
// what it is counted as, `give` the text a language's part for the entry
// has for it. A card that was printed twice has its ability in the words
// of each printing, and `m` names them all "ability". The rows of a guild
// are its abilities. The name of a dragon or a guild stays English; what an
// objective tile has under `name` is the wording of its goal, a text like
// any other.
const textsOf = (entry) =>
  isTile(entry)
    ? [
        { key: "name", kind: "goal", english: entry.name, give: (over) => over?.name, name: entry.type !== "Objective" },
        ...(entry.rows || []).map((row, index) => ({ key: "rows", kind: "tile text", english: row.text, give: (over) => over?.rows?.[index]?.text })),
        { key: "note", kind: "tile text", english: entry.note, give: (over) => over?.note },
      ]
    : [
        { key: "name", kind: "name", english: entry.name, give: (over) => over?.name, name: true },
        { key: "ability", kind: "ability", english: entry.ability, give: (over) => over?.ability },
        ...(entry.printings || []).map((printing, index) => ({ key: "ability", kind: "ability", english: printing.ability, give: (over) => over?.printings?.[index]?.ability })),
      ];
// The text a language's part for an entry (`over`) gives for one of them.
const given = (over, text) => text.give(over);
// The texts of the interface that stay English on purpose, in every
// language: who the game belongs to, that the site is not official, and
// the line under the rulings, which says whose words they rest on.
const STAY_ENGLISH = [
  "Rulings are based on Stonemaier Games' public answers on stonemaiergames.com; follow the links for their exact words. Wyrmsearch is a fan site, not an official Stonemaier Games product.",
  "This is not an official Stonemaier Games app and has no official connection to {game}",
  "This site is a fan-made card search for {game}. {game} and its card names, text and art belong to Stonemaier Games; see the <page>{game} page on stonemaiergames.com</page>.",
];
// The texts of the interface that no file has yet: each was written after
// the files were made, and is shown in English until they are made again
// (the files are not edited here). A file that has one fails the test below
// until the text is taken off this list.
const NOT_YET = [
  // The footer, on what is kept for a language (src/footer/Footer.jsx).
  "A language you choose is kept nowhere but in this browser, and the site sends it to no one else. Clearing this site's data in the browser removes what was kept.",
];

// ---- The list and the files

const list = await load("public/i18n/languages.js");
const files = new Map();
for (const entry of list) files.set(entry.code, await load(`public/i18n/${languageCode(entry.code)}.js`));
const byId = new Map(ENTRIES.map((entry) => [String(entry.id), entry]));
const has = (value) => typeof value === "string" && value.trim() !== "";

test("each language of the list has a file that is one default export and says which language it is", () => {
  assert.ok(list.length > 0, "the list has a language");
  for (const entry of list) {
    const text = read(`public/i18n/${entry.code}.js`);
    // One statement: `export default { … };` and nothing that runs.
    assert.match(text, /^export default \{\n[\s\S]*\n\};\n$/, entry.code);
    assert.equal(text.match(/^(export|import)\b/gm).length, 1, `${entry.code}: one export, no import`);
    assert.doesNotThrow(() => JSON.parse(text.replace(/^export default /, "").replace(/;\n$/, "")), `${entry.code}: data and no code`);
    const file = files.get(entry.code);
    // The entry's code but for case ("pt-BR" in pt-br.js), or that code with a script after it ("sr-Latn" in sr.js).
    assert.ok(
      file.language.toLowerCase() === entry.code || new RegExp(`^${entry.code}-[A-Z][a-z]{3}$`).test(file.language),
      `${entry.code}: its file says it is ${file.language}`
    );
    // Only what the README names.
    for (const key of Object.keys(file)) assert.ok(["language", "dir", "sentenceEnd", "texts", "symbols", "cards", "machine"].includes(key), `${entry.code}: ${key}`);
    // Its interface is a machine's translation: the footer says so only then.
    assert.equal(file.machine, true, `${entry.code}: machine`);
  }
});

test("every text of the interface in a file is one the site's code asks for, and a text with a count has the language's forms", () => {
  const asked = interfaceTexts();
  assert.deepEqual(asked.problems, []);
  const plain = new Set(asked.texts.filter((entry) => entry.kind !== "plural").map((entry) => entry.text));
  const counted = new Map(asked.texts.filter((entry) => entry.kind === "plural").map((entry) => [entry.text, entry.one]));
  const ones = new Set(counted.values());
  for (const [code, file] of files) {
    const forms = new Intl.PluralRules(file.language).resolvedOptions().pluralCategories;
    for (const [key, value] of Object.entries(file.texts)) {
      assert.ok(plain.has(key) || counted.has(key) || ones.has(key), `${code}: the site asks for no text "${key}"`);
      if (counted.has(key)) {
        assert.deepEqual(Object.keys(value).sort(), [...forms].sort(), `${code}: the forms of "${key}"`);
        for (const form of Object.values(value)) assert.ok(has(form), `${code}: a form of "${key}"`);
      } else assert.ok(has(value), `${code}: "${key}"`);
    }
    // What the site asks for and the file leaves out is shown in English:
    // the sentences that stay English on purpose and the ones no file has
    // yet, and no other.
    const left = [...plain, ...counted.keys(), ...ones].filter((key) => file.texts[key] === undefined);
    assert.deepEqual(left.sort(), [...STAY_ENGLISH, ...NOT_YET].sort(), `${code}: texts of the interface without a translation`);
    // A symbol is named by its picture's file.
    const icons = new Set(readdirSync(url("src/assets/icons")).map((name) => name.replace(/\.\w+$/, "")));
    for (const [name, word] of Object.entries(file.symbols)) assert.ok(icons.has(name) && has(word), `${code}: the symbol ${name}`);
  }
});

// No file holds a text of a printed edition: every text a file gives a
// card or a tile is a machine's and is named in the entry's `m`. So every
// entry with a text in a language has the ⓘ, its box names each of its
// texts, and no box says "The other texts on this card are from the printed
// edition." The day a printed edition's texts come into a file, those texts
// are in neither list, and this test changes with them.
test("every text a file gives a card or a tile is the site's entry's and is named in the entry's `m`: none is from a printed edition", () => {
  // What the site itself says the note calls each text.
  const catalogue = read("src/search/catalogue.js");
  const written = (object) => `{ ${Object.entries(object).map(([key, value]) => `${key}: ${JSON.stringify(value).replace(/,/g, ", ")}`).join(", ")} }`;
  for (const [name, object] of Object.entries({ CARD_TEXTS, TILE_TEXTS, SAME_TEXT }))
    assert.ok(catalogue.includes(`const ${name} = ${written(object)};`), `src/search/catalogue.js has another ${name}`);
  for (const [code, file] of files) {
    for (const [id, over] of Object.entries(file.cards)) {
      const entry = byId.get(id);
      assert.ok(entry, `${code}: the site has no entry ${id}`);
      const texts = textsOf(entry);
      const m = over.m ?? [];
      // The keys a file may have for this entry, and the shape of each.
      const keys = isTile(entry) ? ["name", "rows", "note"] : ["ability", "printings"];
      for (const key of Object.keys(over)) assert.ok(key === "m" || keys.includes(key), `${code}, ${id}: the site's entry has no text "${key}" to replace`);
      for (const key of ["name", "ability", "note"]) if (key in over) assert.ok(has(over[key]) && has(entry[key]), `${code}, ${id}: "${key}"`);
      for (const [key, part] of [
        ["printings", "ability"],
        ["rows", "text"],
      ]) {
        if (!(key in over)) continue;
        assert.ok(Array.isArray(over[key]) && over[key].length === entry[key]?.length, `${code}, ${id}: "${key}" has not one part for each of the entry's`);
        over[key].forEach((one, index) => {
          assert.deepEqual(Object.keys(one), [part], `${code}, ${id}: ${key} ${index}`);
          assert.ok(has(one[part]) && has(entry[key][index][part]), `${code}, ${id}: ${key} ${index}`);
        });
      }
      // The name of a dragon or a guild stays English: no file gives one.
      for (const text of texts) if (text.name) assert.equal(given(over, text), undefined, `${code}, ${id}: a name`);
      // `m` names every text the file gives, and nothing else.
      const inFile = [...new Set(texts.filter((text) => has(given(over, text))).map((text) => text.key))];
      assert.deepEqual([...m].sort(), inFile.sort(), `${code}, ${id}: \`m\``);
      assert.equal("c" in over, false, `${code}, ${id}: no text of this site has a credit`);
      // As the site reads it (src/i18n/provenance.mjs): every text is
      // named, each a machine's, and none is left for the printed edition.
      const { named, printed } = provenanceOf(over, isTile(entry) ? TILE_TEXTS : CARD_TEXTS, SAME_TEXT);
      assert.equal(printed, false, `${code}, ${id}: a text that the note would call the printed edition's`);
      assert.deepEqual(
        named.map((row) => [row.key, row.from]),
        Object.keys(isTile(entry) ? TILE_TEXTS : CARD_TEXTS)
          .filter((key) => inFile.includes(key))
          .map((key) => [key, "machine"]),
        `${code}, ${id}`
      );
      assert.ok(named.length > 0, `${code}, ${id}: an entry with a text and no note`);
    }
  }
});

test("an entry of the list offers its language in a sentence of its own, and names no printed edition and no reader", () => {
  for (const entry of list) {
    for (const key of Object.keys(entry)) assert.ok(["code", "name", "english", "rulings", "state", "offer", "dir"].includes(key), `${entry.code}: ${key}`);
    for (const key of ["name", "english", "offer"]) assert.ok(has(entry[key]), `${entry.code}: ${key}`);
    // The sentence is whole: no value is left to be put in.
    assert.doesNotMatch(entry.offer, /[{}]/, entry.code);
    // Nobody has read a file and none holds a printed text, so no language
    // is shown by itself: `edition` and `read` are facts for the owner to set.
    assert.equal("edition" in entry || "read" in entry, false, `${entry.code}: edition or read`);
    // It says `rulings: true` exactly where the rulings file is.
    assert.equal(entry.rulings, existsSync(url(`public/i18n/${entry.code}.rulings.js`)), `${entry.code}: rulings`);
  }
});

test("a language's rulings file is one default export and gives a text to rulings of the site, and to nothing else", async () => {
  for (const entry of list.filter((one) => one.rulings)) {
    const path = `public/i18n/${entry.code}.rulings.js`;
    const text = read(path);
    assert.match(text, /^export default \{\n[\s\S]*\n\};\n$/, path);
    assert.equal(text.match(/^(export|import)\b/gm).length, 1, `${path}: one export, no import`);
    assert.doesNotThrow(() => JSON.parse(text.replace(/^export default /, "").replace(/;\n$/, "")), `${path}: data and no code`);
    const rulings = await load(path);
    assert.ok(Object.keys(rulings).length > 0, `${path}: no ruling`);
    for (const [id, ruling] of Object.entries(rulings)) {
      assert.ok(RULING_IDS.has(id), `${path}: the site has no ruling ${id}`);
      assert.ok(has(ruling), `${path}: ${id} is no text`);
    }
  }
});

// A rulings file need not have every ruling of the site: a ruling it lacks
// is shown in English. Which rulings each file lacks is written down here,
// in one list, so that README and NOTICE need not count them: they say
// that the files hold machine translations of the summaries, which is true
// whatever a file holds. A file that lacks a ruling the list does not name
// for it fails, and so does a file that has gained one the list names,
// until the list is shortened.
const RULINGS_LACKED = [{ ruling: "c-solitary-remora", in: ["de", "es", "it", "nl", "pt-br", "pt-pt"] }];

test("a rulings file lacks exactly the rulings that the list names for it", async () => {
  const withFile = list.filter((one) => one.rulings).map((one) => one.code);
  // The list names rulings of the site and languages that have a rulings file, each once.
  for (const { ruling, in: codes } of RULINGS_LACKED) {
    assert.ok(RULING_IDS.has(ruling), `the list: the site has no ruling ${ruling}`);
    assert.ok(codes.length > 0, `the list: ${ruling} is lacked by no file; take it out`);
    assert.deepEqual([...codes].sort(), [...new Set(codes)].sort(), `the list: ${ruling} names a language twice`);
    for (const code of codes) assert.ok(withFile.includes(code), `the list: ${code} has no rulings file`);
  }
  assert.equal(new Set(RULINGS_LACKED.map((one) => one.ruling)).size, RULINGS_LACKED.length, "the list names a ruling twice");
  for (const code of withFile) {
    const path = `public/i18n/${code}.rulings.js`;
    const rulings = await load(path);
    const lacked = [...RULING_IDS].filter((id) => !has(rulings[id])).sort();
    const named = RULINGS_LACKED.filter((one) => one.in.includes(code)).map((one) => one.ruling).sort();
    for (const id of lacked) assert.ok(named.includes(id), `${path} lacks the ruling ${id}, which RULINGS_LACKED does not name for ${code}: it is shown in English there. If that is meant, add it to the list`);
    for (const id of named) assert.ok(lacked.includes(id), `${path} has the ruling ${id} now: take ${code} out of RULINGS_LACKED for it`);
    assert.deepEqual(lacked, named, path);
  }
});

// ---- The state, by count

// A language ships while at most 2 in 100 of the card texts that have a
// word are left in English by its file; over that it is listed: in the
// picker with the tag "partly translated", and neither shown nor offered to
// a browser that asks for it. Each English text counts once, however many
// cards have it. A name does not count (the names of dragons and guilds
// stay English here; the wording of an objective's goal is a text and
// counts), and neither does a text of symbols only, which has no word to
// translate.
const LIMIT = 2;
const hasAWord = (english) => /\p{L}/u.test(String(english).replace(/\[[^[\]]{1,30}\]/g, " "));
function countOf(file) {
  const worded = new Map();
  for (const entry of ENTRIES)
    for (const text of textsOf(entry)) {
      if (text.name || !has(text.english) || !hasAWord(text.english)) continue;
      const id = `${text.kind}\n${text.english}`;
      worded.set(id, (worded.get(id) ?? true) && has(given(file.cards[entry.id], text)));
    }
  return { worded: worded.size, english: [...worded.values()].filter((inFile) => !inFile).length };
}
const stateOf = ({ worded, english }) => (100 * english > LIMIT * worded ? "listed" : "shipped");

test("a language is shipped while at most 2 in 100 of its card texts are left in English, and listed over that", () => {
  assert.deepEqual([stateOf({ worded: 100, english: 2 }), stateOf({ worded: 100, english: 3 }), stateOf({ worded: 359, english: 7 }), stateOf({ worded: 359, english: 8 })], ["shipped", "listed", "shipped", "listed"]);
  for (const entry of list) {
    const count = countOf(files.get(entry.code));
    assert.equal(entry.state, stateOf(count), `${entry.code}: ${count.english} of ${count.worded} card texts are left in English`);
  }
  // The count itself: the same file with the abilities of every tenth
  // entry taken out is over the line.
  const first = list.find((entry) => entry.state === "shipped");
  const cardsLeft = Object.fromEntries(Object.entries(files.get(first.code).cards).map(([id, over], index) => [id, index % 10 ? over : { ...over, ability: undefined }]));
  const thinned = countOf({ cards: cardsLeft });
  assert.ok(thinned.english > countOf(files.get(first.code)).english + 5);
  assert.equal(stateOf(thinned), "listed");
});

// ---- What the README and NOTICE say of them

// A language's file holds the publisher's card texts in translation, which
// the MIT licence does not cover: NOTICE has each by name in its list of
// the game's content, and each rulings file, which holds the site's own
// summaries in translation, in the list of the site's own writing
// (test/licence.test.mjs holds that every file is in exactly one list).
test("NOTICE has each language's file in the list of the game's content and each rulings file in the site's own list", () => {
  const notice = read("NOTICE");
  const listed = (number) =>
    notice
      .split(/^(?=\d+\. )/m)
      .find((part) => part.startsWith(`${number}. `))
      .split("\n")
      .filter((line) => /^ {2}public\/i18n\//.test(line))
      .map((line) => line.trim().replace("public/i18n/", ""))
      .sort();
  assert.deepEqual(listed(2), list.map((entry) => `${entry.code}.js`).sort(), "list 2");
  assert.deepEqual(listed(1), ["languages.js", ...list.filter((entry) => entry.rulings).map((entry) => `${entry.code}.rulings.js`)].sort(), "list 1");
  for (const text of [notice, read("README.md").split(/^## Licence and credits$/m)[1] ?? ""]) assert.match(text, /machine translation that no person has read/);
});

test("the README's table of languages says of each what the list and the count say", () => {
  const rows = [...read("README.md").matchAll(/^\| ([^|]+) \| ([^|]+) \| `([\w-]+)` \| (shipped|listed) \| (\d+) of (\d+) \|$/gm)].map(([, name, english, code, state, left, worded]) => ({
    name,
    english,
    code,
    state,
    count: { worded: Number(worded), english: Number(left) },
  }));
  assert.deepEqual(
    rows,
    list.map((entry) => ({ name: entry.name, english: entry.english, code: entry.code, state: entry.state, count: countOf(files.get(entry.code)) }))
  );
});
