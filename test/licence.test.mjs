// Guards the licence files: the MIT licence with both names in its copyright
// line, the note about game content, the sentence that says the contributors
// agreed, and NOTICE, which sorts every file of the repository into what the
// MIT licence covers and what it does not. Run with `npm run test:data`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (name) => readFileSync(root + name, "utf8");
const notOfficial = "This is not an official Stonemaier product";
const unofficial = "This is an unofficial fan project.";

// A part of the README, from its heading to the next one of the same rank.
const readmePart = (title) => read("README.md").split(new RegExp(`^## ${title}$`, "m"))[1]?.split(/^## /m)[0] ?? "";
const licencePart = () => readmePart("Licence and credits");

// The standard MIT text after the copyright line. GitHub only recognises the
// licence when this text is unchanged.
const mitBody = `
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

test("LICENSE is the MIT licence", () => {
  assert.ok(existsSync(root + "LICENSE"), "LICENSE is missing");
  const licence = read("LICENSE");
  assert.ok(licence.startsWith("MIT License\n"), "LICENSE must start with 'MIT License'");
  const [first, blank, copyright, ...rest] = licence.split("\n");
  assert.equal(first, "MIT License");
  assert.equal(blank, "");
  // Both who wrote the code are named: the owner, and the contributor by the
  // handle CONTRIBUTORS.md and their own commits name them by.
  assert.match(copyright, /^Copyright \(c\) \d{4}(-\d{4})? Matej Cief, fadeltd and the Wyrmsearch contributors$/);
  assert.equal(rest.join("\n"), mitBody, "the MIT text after the copyright line must be the standard text");
});

test("package.json and the lock file declare the MIT licence", () => {
  assert.equal(JSON.parse(read("package.json")).license, "MIT");
  // npm copies the licence of package.json into the lock file at the next install.
  assert.equal(JSON.parse(read("package-lock.json")).packages[""].license, "MIT", "package-lock.json must name the licence that package.json names");
});

// The contributor's work came in before there was a licence, so the licence
// rests on their agreement. NOTICE and the README say so in one sentence
// that names the list of contributors and where the agreement is on record.
const agreement = "are under the MIT licence with their agreement, which is on record";
const issue = "https://github.com/navarog/wyrmsearch/issues/27";

test("NOTICE and the README say that the contributors agreed, and where", () => {
  for (const [name, text] of [["NOTICE", read("NOTICE")], ["the README's licence part", licencePart()]]) {
    const sentence = text.split("\n").find((line) => line.includes(agreement));
    assert.ok(sentence, `${name} must say that the contributions "${agreement}"`);
    assert.ok(sentence.includes("CONTRIBUTORS.md"), `${name}: the sentence must name CONTRIBUTORS.md`);
    assert.ok(sentence.includes(issue), `${name}: the sentence must give ${issue}`);
  }
});

// The sentence speaks of everyone CONTRIBUTORS.md lists: the owner, whose
// licence it is, and the contributor, who agreed in that issue. A new name
// there makes it untrue until that person has agreed too.
const agreed = ["navarog", "fadeltd"];

test("the people CONTRIBUTORS.md lists are the ones who agreed", () => {
  const text = read("CONTRIBUTORS.md");
  const listed = [...text.matchAll(/^- \[@([\w-]+)\]\(https:\/\/github\.com\/\1\)/gm)].map((m) => m[1]);
  assert.deepEqual(listed, agreed, "NOTICE says that the people listed in CONTRIBUTORS.md agreed to the MIT licence. Add a new name to this list once that person has agreed");
  // A person written another way must not get past the pattern above. So
  // every line of a list in the file is one of those lines, and every link
  // to somebody's page on GitHub is to one of them. A name in running text,
  // without a link, is still not seen.
  const lines = text.split("\n").filter((line) => /^\s*([-*+]|\d+[.)])\s/.test(line));
  assert.equal(lines.length, listed.length, "CONTRIBUTORS.md has a line of a list that is not written like the others: - [@handle](https://github.com/handle): …");
  const pages = [...text.matchAll(/github\.com\/([\w-]+)(?![\w-]|\/)/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(pages)].sort(), [...agreed].sort(), "CONTRIBUTORS.md links to the GitHub page of somebody who is not in this list");
});

test("README keeps the note about Stonemaier Games content", () => {
  const readme = read("README.md");
  assert.match(readme, /^## Licence and credits$/m);
  assert.ok(readme.includes(notOfficial), `README must say "${notOfficial}"`);
  assert.ok(readme.includes(unofficial), `README must say "${unofficial}"`);
});

test("every path the README licence section names exists", () => {
  const paths = [...licencePart().matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  assert.ok(paths.length > 0, "the licence section names no files");
  for (const path of paths) {
    assert.ok(existsSync(root + path), `README names ${path}, which does not exist`);
  }
});

// The README has parts of its own on the contributors, the fonts and the
// silhouettes. The licence part points to them and does not say it twice.
test("the README's licence part points to parts that are there", () => {
  const readme = read("README.md");
  const section = licencePart();
  const at = readme.indexOf("\n## Licence and credits\n");
  for (const part of ["Contributors", "Fonts", "Dragon silhouettes"]) {
    assert.ok(section.includes(`"${part}" above`), `the licence part must point to "${part}"`);
    const heading = readme.indexOf(`\n## ${part}\n`);
    assert.ok(heading >= 0 && heading < at, `the README must have the part "${part}" above its licence part`);
  }
  assert.ok(section.includes("[NOTICE](NOTICE)"), "the licence part must point to NOTICE");
});

// Text copied from Stonemaier's website is not openly licensed. Where a repo
// keeps such copies, the README and NOTICE must say the MIT licence does not
// cover them.
const copiedText = ["scripts/rulings/stonemaier-comments.json", "scripts/rulings/stonemaier-faq.json"];

test("copied Stonemaier page text is named as not covered", () => {
  const section = licencePart();
  const notice = existsSync(root + "NOTICE") ? read("NOTICE") : "";
  for (const path of copiedText.filter((path) => existsSync(root + path))) {
    assert.ok(section.includes("`" + path + "`"), `README licence section must name ${path}`);
    assert.ok(notice.includes(path), `NOTICE must name ${path}`);
  }
});

test("NOTICE keeps the note about Stonemaier Games content", () => {
  assert.ok(existsSync(root + "NOTICE"), "NOTICE is missing");
  const notice = read("NOTICE");
  assert.ok(notice.includes(notOfficial), `NOTICE must say "${notOfficial}"`);
  assert.ok(notice.includes(unofficial), `NOTICE must say "${unofficial}"`);
});

// The repository holds no permission of the publisher, so neither text may
// read as if it did. This is a list of words and catches the plain ones; a
// claim in other words ("the publisher has agreed to this use") gets past
// it, and whoever changes these texts has to read them for that.
test("NOTICE and the README's licence part use none of the plain words of a permission", () => {
  const claim = /\b(permission|permitted|consent|approved|endorsed|authori[sz]ed|licensed by)\b/i;
  assert.doesNotMatch(read("NOTICE"), claim);
  assert.doesNotMatch(licencePart(), claim);
});

// NOTICE's lists. A list begins at a line like "2. Game content of
// Stonemaier Games, not covered by the MIT licence". Its paths are the lines
// under it that are indented by two spaces, one path on a line: "*" stands
// for any name or part of one, "**/" for any folders.
const isPath = (line) => /^ {2}\S/.test(line);
const escaped = (text) => text.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
const matcher = (path) =>
  new RegExp("^" + path.split("**/").map((part) => part.split("*").map(escaped).join("[^/]*")).join("(?:[^/]+/)*") + "$");

function noticeLists() {
  const lists = [];
  for (const line of read("NOTICE").split("\n")) {
    const heading = line.match(/^(\d+)\. (.+)$/);
    if (heading) lists.push({ number: Number(heading[1]), title: heading[2], paths: [], text: [] });
    else if (isPath(line)) {
      assert.ok(lists.length > 0, `NOTICE has the path "${line.trim()}" before its first list`);
      assert.doesNotMatch(line.trim(), /\s/, `NOTICE: one path on a line, without spaces: "${line}"`);
      lists.at(-1).paths.push(line.trim());
    } else if (lists.length > 0) lists.at(-1).text.push(line);
  }
  for (const list of lists) list.has = (file) => list.paths.some((path) => matcher(path).test(file));
  return lists;
}

// The files of the repository, as git has them. A copy without git's folder
// (a downloaded archive) has no such list, and the tests that need it are
// skipped there; in the check of a pull request that is an error.
function repositoryFiles() {
  try {
    const out = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return out.split("\0").filter(Boolean);
  } catch (error) {
    if (process.env.CI) throw error;
    return null;
  }
}
const noFiles = "not a git checkout: the list of the repository's files cannot be read";

test("NOTICE has its five lists: one under the MIT licence, four that it does not cover", () => {
  const lists = noticeLists();
  assert.deepEqual(lists.map((list) => list.number), [1, 2, 3, 4, 5], 'NOTICE says "one of the five lists"');
  const [own, ...others] = lists;
  assert.match(own.title, /, under the MIT licence$/);
  for (const list of others) assert.match(list.title, /, not (covered by )?the MIT licence$/, `list ${list.number}`);
  for (const list of lists) assert.ok(list.paths.length > 0, `list ${list.number} of NOTICE names no file`);
});

test("every path in NOTICE's lists is of files that are in the repository", (t) => {
  const files = repositoryFiles();
  if (!files) return t.skip(noFiles);
  const seen = new Set();
  for (const list of noticeLists()) {
    for (const path of list.paths) {
      assert.ok(!seen.has(path), `NOTICE lists ${path} twice`);
      seen.add(path);
      assert.ok(files.some((file) => matcher(path).test(file)), `NOTICE, list ${list.number}: no file of the repository is ${path}`);
    }
  }
});

test("every file of the repository is in exactly one list of NOTICE", (t) => {
  const files = repositoryFiles();
  if (!files) return t.skip(noFiles);
  const lists = noticeLists();
  const inNone = [];
  const inTwo = [];
  for (const file of files) {
    const found = lists.filter((list) => list.has(file)).map((list) => list.number);
    if (found.length === 0) inNone.push(file);
    if (found.length > 1) inTwo.push(`${file} (lists ${found.join(" and ")})`);
  }
  assert.deepEqual(inNone, [], "NOTICE has no list for these files. Add each to the list that says whose it is");
  assert.deepEqual(inTwo, [], "these files are in two lists of NOTICE");
});

// A star takes whatever comes later, so without a rule the check above
// could be met by one line, "src/**/*", and a new picture in a folder that
// a star takes whole would be sorted with no line and no question. A star
// may stand in three places:
// - in the MIT list for code, in the folders that hold code;
// - for the silhouettes and for the fonts, where the test after this one
//   and the test of the fonts further down hold every file the star takes
//   against the site's own record of it.
// Everything else is in a list by its own name, where somebody put it on
// purpose: the game content file by file, and in the MIT list every data
// file, document and page.
const starsHeld = { "The dragon silhouettes": ["public/silhouettes/*.webp"], Fonts: ["src/assets/fonts/*-OFL.txt", "src/assets/fonts/*.woff2"] };
const starred = (path) => path.includes("*");

test("a star in NOTICE stands only for code, for the silhouettes and for the fonts", () => {
  const [own, ...others] = noticeLists();
  for (const path of own.paths.filter(starred)) {
    assert.match(path, /^(\.github\/workflows|e2e|scripts|src|test)\/.*\.(css|js|jsx|mjs|py|yml)$/, `NOTICE, list 1: name the files of ${path} one by one`);
  }
  for (const list of others) {
    const held = Object.entries(starsHeld).find(([title]) => list.title.startsWith(title))?.[1] ?? [];
    for (const path of list.paths.filter(starred)) {
      assert.ok(held.includes(path), `NOTICE, list ${list.number}: name the files of ${path} one by one`);
    }
  }
});

test("every picture the silhouettes' star takes is a silhouette the site lists", () => {
  const list = noticeLists().find((entry) => entry.title.startsWith("The dragon silhouettes"));
  assert.deepEqual(list?.paths, starsHeld["The dragon silhouettes"], "the list of the silhouettes is its one star");
  const listed = new Set(JSON.parse(read("src/assets/silhouettes.json")).map((id) => `${id}.webp`));
  const taken = readdirSync(root + "public/silhouettes").filter((name) => list.has(`public/silhouettes/${name}`));
  assert.ok(taken.length > 0, "NOTICE's star takes no silhouette");
  for (const name of taken) {
    assert.ok(listed.has(name), `public/silhouettes/${name} is not a silhouette of src/assets/silhouettes.json, and NOTICE would call it one`);
  }
});

test("every path NOTICE names in its sentences exists", () => {
  const sentences = read("NOTICE").split("\n").filter((line) => !isPath(line)).join("\n").replace(/https?:\/\/\S+/g, "");
  const paths = [...sentences.matchAll(/(?:[\w.-]+\/)+[\w.-]*|\b(?:LICENSE|CONTRIBUTORS\.md|README\.md|package\.json)\b/g)].map((m) => m[0].replace(/\.$/, ""));
  assert.ok(paths.length > 0, "NOTICE names no file in its sentences");
  for (const path of paths) assert.ok(existsSync(root + path), `NOTICE names ${path}, which does not exist`);
});

// The fonts' own table says which files there are, who designed each and
// under which licence. NOTICE has to agree with it.
const licenceNames = { "OFL-1.1": "SIL Open Font License 1.1" };

test("NOTICE names every font of the site with its designer and its licence", () => {
  const list = noticeLists().find((entry) => entry.title.startsWith("Fonts"));
  assert.ok(list, "NOTICE has no list of the fonts");
  const rows = read("src/assets/fonts/README.md").split("\n").filter((line) => line.startsWith("| `"))
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim().replace(/`/g, "")));
  assert.ok(rows.length > 0, "src/assets/fonts/README.md lists no font");
  for (const [file, font, designer, licence, licenceFile] of rows) {
    for (const name of [file, licenceFile]) assert.ok(list.has(`src/assets/fonts/${name}`), `NOTICE's list of the fonts must take in ${name}`);
    assert.ok(licenceNames[licence], `${file} is under ${licence}: say so in NOTICE and name the licence here`);
    assert.ok(list.title.includes(licenceNames[licence]), `NOTICE must say that ${file} is under the ${licenceNames[licence]}`);
    const family = font.replace(/ \w+$/, "");
    assert.ok(list.text.join("\n").includes(`${family} by ${designer}`), `NOTICE must name "${family} by ${designer}"`);
  }
  // And the other way round: what the stars of this list take is in the table.
  assert.deepEqual(list.paths, starsHeld.Fonts, "the list of the fonts is its two stars");
  const inTable = new Set(rows.flatMap(([file, , , , licenceFile]) => [file, licenceFile]));
  const taken = readdirSync(root + "src/assets/fonts").filter((name) => list.has(`src/assets/fonts/${name}`));
  for (const name of taken) {
    assert.ok(inTable.has(name), `src/assets/fonts/${name} is in no row of src/assets/fonts/README.md, and NOTICE would call it one of its fonts`);
  }
});

// Where the silhouettes come from is said in the README's part on them.
// NOTICE says it in the same words.
test("NOTICE says where the silhouettes come from in the README's words", () => {
  const words = "outlines cut from the publisher's card art by a script, with no drawing";
  const list = noticeLists().find((entry) => entry.title.startsWith("The dragon silhouettes"));
  assert.ok(list, "NOTICE has no list of the silhouettes");
  assert.ok(list.text.join("\n").includes(words), `NOTICE must say that the silhouettes are "${words}"`);
  assert.ok(readmePart("Dragon silhouettes").replace(/\s+/g, " ").includes(words), `the README's part "Dragon silhouettes" no longer says "${words}": say in NOTICE what it says now`);
});
