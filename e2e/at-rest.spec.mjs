// The suite's wait for a page at rest (`pageAtRest` in e2e/fixtures.mjs),
// held by itself. Runs at 1280x800 and 390x844; see playwright.config.mjs.
//
// A test that compares pictures pixel by pixel takes them after that wait.
// While a transform is moving anywhere before a dragon card, this Chromium
// draws the card a shade otherwise than at rest: the faded end of the cost
// bar is one step of 255 off, and so are a few pixels of a symbol. The first
// text a test types is enough: when the search field gets the keyboard, its
// label and its underline move for 200 ms. So the wait lasts until whatever
// is moving and comes to an end has reached it:
//
// - after the first text is typed into the search field nothing is moving
//   any more, and the card is drawn as it is half a second later;
// - a movement of the test's own that lasts a second and a half is waited
//   for to its end, and the card is then drawn as it was before;
// - a movement that begins when another has ended, and one that begins a
//   frame after that, are waited for too;
// - a movement that runs backwards is waited for to its start;
// - a movement that never ends, one that goes on for an hour, one that is
//   paused and one that stands still are not waited for;
// - a movement that begins again each time it has ended is given up after
//   ten seconds, and the failure names it.
import { readFileSync } from "node:fs";
import { test, expect, pageAtRest } from "./fixtures.mjs";

const json = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const IDS = json("src/assets/silhouettes.json");
// The first dragon with a silhouette: its card has a cost bar and a picture.
const DRAGON = json("src/assets/cards.json").find((card) => card.type === "Dragon" && IDS.includes(card.id));

const searchBox = (page) => page.getByRole("textbox", { name: /^Search the / });

async function open(page) {
  await page.goto("./");
  await expect(page.locator(".dragon-card").first()).toBeVisible();
  await pageAtRest(page);
}

/** Types the dragon's name. Its card is then the only one, but the page is not yet at rest. */
async function type(page) {
  await searchBox(page).fill(DRAGON.name);
  await expect(page.locator(".card-slot")).toHaveCount(1);
  await expect(page.locator(".upper-container")).toHaveText(DRAGON.name.toUpperCase());
  return page.locator(".dragon-card");
}

/** The card's picture has arrived and can be drawn. */
async function pictureDrawn(card) {
  const picture = card.locator("img.silhouette");
  await expect.poll(() => picture.evaluate((img) => img.complete && img.naturalWidth)).toBe(450);
  await picture.evaluate((img) => img.decode());
}

/** What is moving on the page and comes to an end, each as "transform of MuiFormLabel-root". */
const moving = (page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((motion) => motion.playState === "running" && Number.isFinite(motion.effect?.getComputedTiming().endTime))
      .map((motion) => `${motion.transitionProperty || motion.animationName || "a movement"} of ${String(motion.effect.target?.className).split(" ")[0]}`)
  );

/**
 * Puts a box of the test's own at the start of the page, where it takes no
 * room and shows nothing, and keeps under `name` a movement of its transform
 * that has not begun yet.
 *
 * At the start, so that the card is painted after it. After a box at the
 * page's end has moved, this Chromium goes on drawing the card otherwise at
 * the desktop size, in 50 pixels of its symbols, though all is at rest; the
 * test that compares the card before and after would not hold there.
 */
const ownMovement = (page, name, timing) =>
  page.evaluate(
    ([key, how]) => {
      const box = document.body.insertBefore(document.createElement("div"), document.body.firstChild);
      box.style.cssText = "position: absolute; top: 0; left: 0; width: 1px; height: 1px";
      window[key] = box.animate([{ transform: "translateX(0)" }, { transform: "translateX(1px)" }], how);
      window[key].id = key;
      window[key].pause();
    },
    [name, timing]
  );
const stateOf = (page, name) => page.evaluate((key) => window[key].playState, name);

test("after the first text is typed into the search field the wait ends with nothing moving, and the card is drawn as it is half a second later", async ({ page }) => {
  await open(page);
  expect(await moving(page)).toEqual([]);
  // Every transition the typing begins is kept, whenever it is looked for.
  await page.evaluate(() => {
    window.begun = [];
    document.addEventListener("transitionrun", (event) => window.begun.push(event.propertyName), true);
  });
  const card = await type(page);
  await pageAtRest(page);
  // The typing did move something, a transform among it, and that is over.
  expect(await moving(page)).toEqual([]);
  expect(await page.evaluate(() => window.begun)).toContain("transform");

  await pictureDrawn(card);
  const afterTheWait = await card.screenshot();
  await page.waitForTimeout(500);
  expect((await card.screenshot()).equals(afterTheWait), "the card after the wait and half a second later").toBe(true);
});

test("a movement that lasts a second and a half is waited for to its end, and the card is then drawn as it was before", async ({ page }) => {
  await open(page);
  const card = await type(page);
  await pageAtRest(page);
  await pictureDrawn(card);
  const before = await card.screenshot();

  await ownMovement(page, "own", { duration: 1500 });
  expect(await page.evaluate(() => (window.own.play(), window.own.playState))).toBe("running");
  await pageAtRest(page);
  expect(await stateOf(page, "own")).toBe("finished");
  expect(await moving(page)).toEqual([]);
  expect((await card.screenshot()).equals(before), "the card before the movement and after the wait").toBe(true);
});

test("a movement that begins when another has ended, and one that begins a frame after that, are waited for too", async ({ page }) => {
  await open(page);
  for (const name of ["first", "second", "third"]) await ownMovement(page, name, { duration: 300 });
  await page.evaluate(() => {
    // As a page does it: on the event that says a movement is over. The
    // second begins in the frame the first ended in. The third begins a
    // frame after the second's end: a callback asked for on that event runs
    // in the same frame, the one it asks for in the next.
    window.first.onfinish = () => window.second.play();
    window.second.onfinish = () => requestAnimationFrame(() => requestAnimationFrame(() => window.third.play()));
    window.first.play();
  });
  await pageAtRest(page);
  expect([await stateOf(page, "first"), await stateOf(page, "second"), await stateOf(page, "third")]).toEqual(["finished", "finished", "finished"]);
  expect(await moving(page)).toEqual([]);
});

test("a movement that runs backwards is waited for to its start, when that is near", async ({ page }) => {
  await open(page);
  // Both last an hour. One stands 300 ms from its start and runs back to it;
  // the other has half an hour to run back.
  await ownMovement(page, "near", { duration: 60 * 60 * 1000 });
  await ownMovement(page, "far", { duration: 60 * 60 * 1000 });
  await page.evaluate(() => {
    for (const [movement, at] of [[window.near, 300], [window.far, 30 * 60 * 1000]]) {
      movement.currentTime = at;
      movement.playbackRate = -1;
      movement.play();
    }
  });
  expect([await stateOf(page, "near"), await stateOf(page, "far")]).toEqual(["running", "running"]);
  await pageAtRest(page);
  expect([await stateOf(page, "near"), await stateOf(page, "far")]).toEqual(["finished", "running"]);
});

test("a movement that never ends, one that goes on for an hour, one that is paused and one that stands still are not waited for", async ({ page }) => {
  await open(page);
  await ownMovement(page, "endless", { duration: 1000, iterations: Infinity });
  await ownMovement(page, "long", { duration: 60 * 60 * 1000 });
  await ownMovement(page, "paused", { duration: 1000 });
  await ownMovement(page, "still", { duration: 1000 });
  // The last one runs at a speed of 0: it is not paused, and it never ends.
  await page.evaluate(() => ((window.still.playbackRate = 0), window.endless.play(), window.long.play(), window.still.play()));
  // The wait comes back all the same, and the four are as they were.
  await pageAtRest(page);
  expect(await stateOf(page, "endless")).toBe("running");
  expect(await stateOf(page, "long")).toBe("running");
  expect(await stateOf(page, "paused")).toBe("paused");
  expect(await stateOf(page, "still")).toBe("running");
});

test("a movement that begins again each time it has ended is given up after ten seconds, and the failure names it", async ({ page }) => {
  await open(page);
  await ownMovement(page, "again", { duration: 200 });
  await page.evaluate(() => {
    window.again.onfinish = () => window.again.play();
    window.again.play();
  });
  const began = Date.now();
  await expect(pageAtRest(page)).rejects.toThrow("the page did not come to rest within ten seconds; moving: again of div");
  // Not at once; and before the test's own time has run out without a word.
  expect(Date.now() - began).toBeGreaterThan(9_000);
});
