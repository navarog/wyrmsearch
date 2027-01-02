// The browser tests run as shards, side by side (.github/workflows/deploy.yml), and
// Playwright deals the list of tests over them as it stands: as many tests to each shard,
// whatever time a test takes. The tests of the window widths in e2e/printings.spec.mjs are
// few and slow, each most of a minute on GitHub's machines. While all of them stood
// together in one shard, that shard's job took seven and a half minutes and the others two
// to three and a half (the workflow has the measure).
//
// So playwright.config.mjs lists them as projects of their own: the first of them at the
// head of the whole list, the others between the tests at the phone's size and the tests at
// the desktop's. Those are as many at one size as at the other, so the cut after half the
// shards falls among the others, and with the workflow's six shards the third shard ends on
// half of the tests of the widths or on one fewer, and the fourth begins with the rest.
// Half is what counts: a shard runs its tests two at a time, in the list's order, so one
// that ends on an odd number more than half runs the last of them alone.
//
// This holds the config to that, and asks Playwright itself, which lists the tests of a
// shard without running one (`playwright test --list --shard=3/6`; no browser is started):
// with the shards the workflow has, no shard holds more than half of the tests of the
// widths. It fails on a number of shards that gives one shard more (an odd number does;
// an even one other than six can, as the list's length falls), on a title that the
// config's patterns no longer find, and on a Playwright that deals the list another way.
//
// Playwright cuts by the tests that are not skipped where they are declared, and
// e2e/count.spec.mjs skips a group so while there is no build/index.html. So without a
// build the cuts stand a test or two from where the workflow has them, which builds the
// site first. With the workflow's six shards what is held here is so either way; to try
// another number of shards, have the build in place.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import config from "../playwright.config.mjs";

const run = promisify(execFile);
const CLI = "node_modules/@playwright/test/cli.js";
// The tests of the widths as the spec names them: "… at every window width from 320 to 529 px …".
const OF_THE_WIDTHS = /at every window width from \d+ to \d+ px/;
// The projects in the order of the list that the shards are cut from.
const PROJECTS = ["widths-first", "phone", "widths-rest", "desktop"];

// Playwright is asked for each list once, and for no more than four lists at a time.
const asked = new Map();
const waiting = [];
let running = 0;
const inTurn = (task) =>
  new Promise((resolve, reject) => {
    const start = () => {
      running++;
      task()
        .then(resolve, reject)
        .finally(() => {
          running--;
          waiting.shift()?.();
        });
    };
    if (running < 4) start();
    else waiting.push(start);
  });

/** The tests Playwright lists, each as "[project] › file:line:column › title"; of one shard with `shard`. */
function listed(shard = "") {
  if (!asked.has(shard))
    asked.set(
      shard,
      inTurn(async () => {
        const { stdout } = await run(process.execPath, [CLI, "test", "--list", ...(shard ? [`--shard=${shard}`] : [])], {
          maxBuffer: 64 * 1024 * 1024,
        });
        const tests = stdout
          .split("\n")
          .filter((line) => /^ {2}\[[^\]]+\] › /.test(line))
          .map((line) => line.trim());
        const total = Number(stdout.match(/^Total: (\d+) tests? in \d+ files?$/m)?.[1]);
        assert.equal(tests.length, total, `the list${shard ? ` of shard ${shard}` : ""} was read whole`);
        return tests;
      }),
    );
  return asked.get(shard);
}

const projectOf = (line) => line.match(/^\[([^\]]+)\]/)[1];
const project = (name) => config.projects.find((one) => one.name === name);

// The shards as the workflow lists them; test/ci-browser-shards.test.mjs holds that list to 1, 2, 3 and so on.
const shards = readFileSync(".github/workflows/deploy.yml", "utf8")
  .match(/^ {8}shard: \[(.*)\]$/m)[1]
  .split(",")
  .map((shard) => shard.trim());

test("the tests of the widths are two projects with the desktop's settings: the first of them at the head of the list, the others between the two window sizes", () => {
  assert.deepEqual(
    config.projects.map((one) => one.name),
    PROJECTS,
    "the order of the projects is the order of the list that the shards are cut from",
  );
  const all = project("widths-rest").grep;
  const first = project("widths-first").grep;
  assert.ok(all instanceof RegExp && first instanceof RegExp, "the projects of the widths find their tests by their title");
  assert.equal(project("widths-first").grepInvert, undefined);
  assert.equal(String(project("widths-rest").grepInvert), String(first), "the others are every test of the widths but the one at the head of the list");
  for (const size of ["phone", "desktop"])
    assert.equal(String(project(size).grepInvert), String(all), `${size}: leaves out what the projects of the widths run, and nothing else`);
  for (const name of ["widths-first", "widths-rest"]) {
    assert.deepEqual(project(name).use, project("desktop").use, name);
    assert.equal(project(name).use.hasTouch, undefined, `${name}: no touch screen: the spec skips these tests on one`);
  }
});

test("Playwright lists each test of the widths once, the first of them at the head of the list and the others in their project, and the two sizes have as many tests as each other", async () => {
  const whole = await listed();
  const widths = whole.filter((line) => OF_THE_WIDTHS.test(line));
  assert.ok(widths.length >= 2, `the list has ${widths.length} tests of the window widths: has their title changed?`);
  const of = (name) => whole.filter((line) => projectOf(line) === name);
  const head = of("widths-first");
  assert.ok(head.length >= 1, "the project at the head of the list has no test: does the first test of the widths still begin at 320 px?");
  assert.deepEqual(whole.slice(0, head.length), head, "its tests are the first of the whole list");
  assert.deepEqual(
    [...head, ...of("widths-rest")],
    widths,
    "the two projects of the widths run every test of the widths once, and nothing else",
  );
  assert.equal(
    of("phone").length,
    of("desktop").length,
    "the cut after half the shards falls among the tests of the widths only while the two sizes have as many tests",
  );
  // The list in the order Playwright deals it.
  assert.deepEqual([...new Set(whole.map(projectOf))], PROJECTS);
});

test("with the workflow's shards no shard has more than half of the tests of the widths, and every test is in one shard", async () => {
  const [whole, ...parts] = await Promise.all([listed(), ...shards.map((shard) => listed(`${shard}/${shards.length}`))]);
  // Every test in one shard and no other: the shards are the whole list.
  assert.deepEqual(parts.flat().sort(), [...whole].sort());
  assert.equal(new Set(parts.flat()).size, whole.length, "a test is listed in two shards");

  const widths = whole.filter((line) => OF_THE_WIDTHS.test(line)).length;
  const most = Math.floor(widths / 2);
  parts.forEach((part, index) => {
    const here = part.filter((line) => OF_THE_WIDTHS.test(line)).length;
    assert.ok(
      here <= most,
      `shard ${shards[index]} of ${shards.length} has ${here} of the ${widths} tests of the window widths, and half of them, ${most}, is the most for one shard. ` +
        "Each takes most of a minute on GitHub's machines and a shard runs two tests at a time, so that shard's job would take the longest, by most of a minute or more. " +
        "Where they stand in the list (playwright.config.mjs says why) is made for six shards, whatever the list's length. " +
        "An even number of shards is not enough: for another number, place the tests of the widths anew first, and see here that no shard has more than half of them.",
    );
  });
});
