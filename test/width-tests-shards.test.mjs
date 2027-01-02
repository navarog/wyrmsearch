// The browser tests run as shards, side by side (.github/workflows/deploy.yml), and
// Playwright deals the list of tests over them as it stands: as many tests to each shard,
// whatever time a test takes. The tests of the window widths in e2e/printings.spec.mjs are
// few and slow, each most of a minute on GitHub's machines. While all of them stood
// together in one shard, that shard's job took seven and a half minutes and the others two
// to three and a half (the workflow has the measure).
//
// So playwright.config.mjs lists them as a project of their own, between the tests at the
// phone's size and the tests at the desktop's. Those are as many at one size as at the
// other, so the middle of the whole list falls among the tests of the widths, and with an
// even number of shards one shard gets the first of them and the next shard the rest.
//
// This holds the config to that, and asks Playwright itself, which lists the tests of a
// shard without running one (`playwright test --list --shard=3/6`; no browser is started
// and no build is needed): with the shards the workflow has, no shard holds more than half
// of the tests of the widths and one more. It fails on a number of shards that puts them
// all into one again (an odd number does), on a title that the config's pattern no longer
// finds, and on a Playwright that deals the list another way.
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

test("the tests of the widths are a project of their own, between the two window sizes, with the desktop's settings", () => {
  assert.deepEqual(
    config.projects.map((one) => one.name),
    ["phone", "widths", "desktop"],
    "the order of the projects is the order of the list that the shards are cut from",
  );
  const { grep } = project("widths");
  assert.ok(grep instanceof RegExp, "the project of the widths finds its tests by their title");
  for (const size of ["phone", "desktop"])
    assert.equal(String(project(size).grepInvert), String(grep), `${size}: leaves out what the project of the widths runs, and nothing else`);
  assert.deepEqual(project("widths").use, project("desktop").use);
  assert.equal(project("widths").use.hasTouch, undefined, "no touch screen: the spec skips these tests on one");
});

test("Playwright lists each test of the widths once, in that project, and the two sizes have as many tests as each other", async () => {
  const whole = await listed();
  const widths = whole.filter((line) => OF_THE_WIDTHS.test(line));
  assert.ok(widths.length >= 2, `the list has ${widths.length} tests of the window widths: has their title changed?`);
  assert.deepEqual([...new Set(widths.map(projectOf))], ["widths"]);
  assert.deepEqual(
    whole.filter((line) => projectOf(line) === "widths"),
    widths,
    "the project of the widths runs nothing else",
  );
  const count = (name) => whole.filter((line) => projectOf(line) === name).length;
  assert.equal(count("phone"), count("desktop"), "the middle of the list is among the tests of the widths only while the two sizes have as many tests");
  // The list in the order Playwright deals it: the phone's tests, the widths, the desktop's.
  assert.deepEqual([...new Set(whole.map(projectOf))], ["phone", "widths", "desktop"]);
});

test("with the workflow's shards the tests of the widths are dealt over two shards, and every test is in one shard", async () => {
  const [whole, ...parts] = await Promise.all([listed(), ...shards.map((shard) => listed(`${shard}/${shards.length}`))]);
  // Every test in one shard and no other: the shards are the whole list.
  assert.deepEqual(parts.flat().sort(), [...whole].sort());
  assert.equal(new Set(parts.flat()).size, whole.length, "a test is listed in two shards");

  const widths = whole.filter((line) => OF_THE_WIDTHS.test(line)).length;
  const most = Math.floor(widths / 2) + 1;
  parts.forEach((part, index) => {
    const here = part.filter((line) => OF_THE_WIDTHS.test(line)).length;
    assert.ok(
      here <= most,
      `shard ${shards[index]} of ${shards.length} has ${here} of the ${widths} tests of the window widths, and ${most} is the most for one shard. ` +
        "Each takes most of a minute on GitHub's machines, so that shard's job would be the slowest by minutes. " +
        "They are dealt over two shards while the number of shards is even (playwright.config.mjs says why); " +
        "for an odd number, deal them another way first.",
    );
  });
});
