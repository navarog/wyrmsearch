// Shared fixtures for the smoke tests.
//
// - Every browser context stops every request to a host that is not the
//   site's own before it leaves, and keeps its address in
//   `context.elsewhere`. The browser writes an error to its console for a
//   request that was stopped, so a test that ends with `expectHealthyPage`
//   fails on one.
// - The site used Google Analytics until 12 December 2026. A request to one
//   of its hosts is a request to another host like any other, and it fails
//   the test that made it, whatever else the test asks, with a message that
//   names it (`expectNothingAskedOfGoogleAnalytics`, below).
// - Every page records console errors, and failed requests and error
//   responses for the site's own files. `expectHealthyPage(page)` asserts
//   all of these are empty.
// - Every page keeps the requests for the site's own files that are still on
//   their way; `pageAtRest(page)` waits until there are none and nothing on
//   the page is moving any more.
// - `test.use({ site: … })` shows the build as the published site, where
//   visits are counted without cookies (src/count/count.mjs): the published
//   address is answered here from the build folder and the counter by a
//   stand-in, so neither is ever asked. On this machine's own address, where
//   every other test runs, nothing is counted.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { test as base, expect } from "@playwright/test";

// The hosts of Google Analytics and of its tag, which the site asked until
// 12 December 2026 and asks no more. Named here, for the one check below,
// and in test/no-analytics.test.mjs, which holds the source and the build to
// naming none; nowhere else in the tests.
const GOOGLE_ANALYTICS = /(^|\.)(google-analytics\.com|googletagmanager\.com|analytics\.google\.com)$/;

/**
 * The one check on Google Analytics: holds that nothing in `context` asked
 * one of its hosts. Every test's context is held to it when the test ends,
 * whatever else the test asks; a test may ask it sooner.
 */
export function expectNothingAskedOfGoogleAnalytics(context) {
  const toGoogle = context.elsewhere.filter((address) => GOOGLE_ANALYTICS.test(new URL(address).hostname));
  expect(toGoogle, "requests to a host of Google Analytics, which the site no longer uses").toEqual([]);
}

// The counter's hosts: GoatCounter's.
export const COUNTER = /^https:\/\/([a-z0-9-]+\.)*goatcounter\.com(\/|$)/;

const BUILD = fileURLToPath(new URL("../build", import.meta.url));
const NAME = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).name;

/** The published site's address: the one place a count is sent from. */
export const LIVE = `https://navarog.github.io/${NAME}/`;

/**
 * The address this site's visits are counted at: the counter's site for it.
 * The page holds it in one line of public/index.html, and nowhere else; a
 * build without that line counts nothing (test/count.test.mjs).
 */
export const VISITS = `https://navarog-${NAME}.goatcounter.com/count`;

/**
 * The address page views are counted at: one counter's site for all the card
 * searches, so every name sent there begins with the site's own. The page's
 * second line is empty until that site is switched on; the tests that count
 * page views write the address into the page themselves.
 */
export const VIEWS = "https://navarog.goatcounter.com/count";

// The count addresses' lines in the page, as the build holds them.
const countAddressLine = (name) => new RegExp(`<meta name="${name}" content="([^"]*)"\\s*/?>`);
const builtPage = existsSync(join(BUILD, "index.html")) ? readFileSync(join(BUILD, "index.html"), "utf8") : "";
const built = (name) => countAddressLine(name).exec(builtPage)?.[1] ?? "";

// The ways a build is shown as the published site, and the page's HTML for
// each. All but the first leave the build's own lines aside and write their
// own, so the count is tested on a build that has it switched off as well.
const without = (html, name) => html.replace(countAddressLine(name), "");
const withLine = (html, name, address) => without(html, name).replace("</head>", `<meta name="${name}" content="${address}"/></head>`);
const PAGES = {
  // As built.
  published: (html) => html,
  // Visits are counted and page views are not: the second line is empty.
  visits: (html) => withLine(withLine(html, "count-visits", VISITS), "count-views", ""),
  // With the second count address: page views are counted too.
  views: (html) => withLine(withLine(html, "count-visits", VISITS), "count-views", VIEWS),
  // With no count address: nothing is counted.
  "no address": (html) => without(without(html, "count-views"), "count-visits"),
};

/** What the build counts as it is: "visits", "views" (page views too) or "no address". */
export const BUILT = !built("count-visits") ? "no address" : built("count-views") ? "views" : "visits";

/** What a way of showing the build counts: "visits", "views" or "no address". */
export const counts = (site) => (site === "local" ? "no address" : site === "published" ? BUILT : site);

/** What the footer says about the count: one short line wherever visits are counted, with page views or without. */
export const SAID = {
  visits: "Visits are counted with GoatCounter, no cookies.",
  views: "Visits are counted with GoatCounter, no cookies.",
  "no address": null,
};

/** The link after that line, to the README's part that says what is counted: its words, and the end of its address. */
export const WHAT_IS_COUNTED = "What is counted";
export const WHAT_IS_COUNTED_AT = "#what-is-counted";

/** What the footer says of a visitor's choice of a language, on a site whose page says that it has languages (src/footer/Footer.jsx). */
export const KEPT_LANGUAGE =
  "A language you choose is kept nowhere but in this browser, and the site sends it to no one else. Clearing this site's data in the browser removes what was kept.";

/**
 * What one page load sends the counter, as [method, address, fields], when
 * the visitor came directly and the browser is the suite's own, which says
 * that it is automated (b=153).
 */
export function countOfALoad(site) {
  const visit = ["POST", site === "published" ? built("count-visits") : VISITS, { p: "/", b: "153" }];
  const view = ["POST", site === "published" ? built("count-views") : VIEWS, { p: `${NAME}-view-list`, e: "true", b: "153" }];
  return { "no address": [], visits: [visit], views: [visit, view] }[counts(site)];
}

/** What the counter's stand-in was sent, as [method, address, fields]. */
export const countRequests = (context) =>
  context.counted.map(({ method, url }) => [method, url.split("?")[0], Object.fromEntries(new URL(url).searchParams)]);

/** What the browser keeps: the cookies of every host, and for the page every name in a storage of its own. */
export async function keptInBrowser(page) {
  return {
    cookies: (await page.context().cookies()).map((cookie) => `${cookie.name} (${cookie.domain})`),
    ...(await page.evaluate(async () => ({
      documentCookie: document.cookie,
      localStorage: Object.keys(localStorage),
      sessionStorage: Object.keys(sessionStorage),
      indexedDB: (await indexedDB.databases()).map((database) => database.name),
      caches: await caches.keys(),
      workers: (await navigator.serviceWorker.getRegistrations()).length,
    }))),
  };
}
export const NOTHING_KEPT = { cookies: [], documentCookie: "", localStorage: [], sessionStorage: [], indexedDB: [], caches: [], workers: 0 };

/**
 * Shows the build under `address` (the published site's, or another): every
 * request to that origin is answered here from the build folder. `site` is
 * the way it is shown: "published" (as built), or "visits", "views" and
 * "no address", which write the page's count lines on its way.
 */
export async function serveBuildAt(context, address, site = "published") {
  const page = PAGES[site];
  const { origin, pathname: basePath } = new URL(address);
  await context.route(`${origin}/**`, (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    if (!path.startsWith(basePath)) return route.fulfill({ status: 404, body: "Not under the base path" });
    const file = resolve(BUILD, path.slice(basePath.length) || "index.html");
    if (!file.startsWith(BUILD + sep) || !existsSync(file) || !statSync(file).isFile()) return route.fulfill({ status: 404, body: "Not found" });
    // A test may write a line of its own into the page (sayMoreLanguages in e2e/made-up-language.mjs).
    const rewrite = context.rewritePage || ((html) => html);
    if (file === join(BUILD, "index.html")) return route.fulfill({ contentType: "text/html; charset=utf-8", body: rewrite(page(readFileSync(file, "utf8"))) });
    return route.fulfill({ path: file });
  });
}

const countAddress = (url) => COUNTER.test(url.href);

/**
 * Stands in for the counter: answers every request to a count address here
 * and keeps it in `context.counted`, with its method, address, headers and
 * body. The answer carries a cookie of the stand-in's own, to show that the
 * browser keeps none. `answer` is "ok", a status (429, 500), "refused",
 * "hanging" (never answered) or "none": no stand-in, so the request is
 * stopped like any other to a host that is not the site's own.
 */
export async function standInForCounter(context, answer = "ok") {
  context.counted = [];
  await context.unroute(countAddress);
  if (answer === "none") return;
  await context.route(countAddress, async (route) => {
    const request = route.request();
    context.counted.push({ method: request.method(), url: request.url(), headers: await request.allHeaders(), body: request.postData() });
    if (answer === "refused") return route.abort("connectionrefused");
    if (answer === "hanging") return undefined;
    return route.fulfill({
      status: answer === "ok" ? 200 : answer,
      contentType: "image/gif",
      headers: { "set-cookie": "from-the-stand-in=1; Path=/; Max-Age=3600; Secure; SameSite=None", "access-control-allow-origin": "*" },
      body: Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"),
    });
  });
}

export const test = base.extend({
  // How the build is shown to a test:
  //   "local"       on this machine's address, as every test had it. Nothing
  //                 is counted there.
  //   "published"   under the published site's address, as built.
  //   "visits"      the same, with this site's count address in the page and
  //                 the second line empty.
  //   "views"       the same, with the second count address in the page too.
  //   "no address"  the same, with no count address in the page.
  site: ["local", { option: true }],
  baseURL: async ({ baseURL, site }, use) => use(site === "local" ? baseURL : LIVE),
  context: async ({ context, baseURL, site }, use) => {
    const origin = new URL(baseURL).origin;
    context.elsewhere = [];
    await context.route(
      (url) => url.origin !== origin,
      (route) => {
        context.elsewhere.push(route.request().url());
        return route.abort("blockedbyclient");
      }
    );
    context.counted = [];
    if (site !== "local") {
      await serveBuildAt(context, LIVE, site);
      await standInForCounter(context);
    }
    await use(context);
    // After the test: nothing it did asked a host of Google Analytics.
    expectNothingAskedOfGoogleAnalytics(context);
  },
  page: async ({ page, baseURL }, use) => {
    const origin = new URL(baseURL).origin;
    const own = (url) => url.startsWith(origin);
    const problems = { consoleErrors: [], ownFailures: [] };
    const ownInFlight = new Set();
    page.on("request", (req) => {
      if (own(req.url())) ownInFlight.add(req);
    });
    page.on("requestfinished", (req) => ownInFlight.delete(req));
    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      problems.consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => problems.consoleErrors.push(String(err)));
    page.on("requestfailed", (req) => {
      ownInFlight.delete(req);
      if (own(req.url())) problems.ownFailures.push(`${req.url()} ${req.failure()?.errorText}`);
    });
    page.on("response", (res) => {
      if (own(res.url()) && res.status() >= 400) problems.ownFailures.push(`${res.url()} ${res.status()}`);
    });
    page.problems = problems;
    page.ownInFlight = ownInFlight;
    await use(page);
  },
});

/** Asserts no console errors and no broken own requests. */
export function expectHealthyPage(page) {
  expect(page.problems.consoleErrors, "console errors").toEqual([]);
  expect(page.problems.ownFailures, "failed requests for the site's own files").toEqual([]);
}

/**
 * Waits until every <img> on the page has loaded (or failed). A lazy picture
 * (the dragon silhouettes) that lies outside the window is not waited for:
 * the browser asks for it only when it comes near the window, so far down
 * the list it never loads by itself. Once it is asked for, its request is
 * one of those `pageAtRest` waits for.
 */
export async function imagesSettled(page) {
  await page.waitForFunction(() =>
    [...document.images].every((img) => {
      if (img.complete) return true;
      if (img.loading !== "lazy") return false;
      const box = img.getBoundingClientRect();
      return box.bottom <= 0 || box.top >= window.innerHeight || box.right <= 0 || box.left >= window.innerWidth;
    })
  );
}

/**
 * Waits until nothing on the page is moving any more: every transition and
 * every animation that is on its way to an end has reached it, and the page
 * has been drawn again after that.
 *
 * Call it, or `pageAtRest`, before a picture that is compared pixel by
 * pixel. While a transform is moving, this Chromium draws what is painted
 * after the moving part in layers of its own, and puts them together a shade
 * otherwise than it draws the page at rest: the faded end of a dragon's cost
 * bar is one step of 255 off, and so are a few pixels of a symbol. The
 * first text a test types is enough: when the search field gets the
 * keyboard, its label and its underline move for 200 ms.
 *
 * It looks once a frame, and comes back two frames after a look that found
 * nothing moving, when the looks in those two found nothing either. So a
 * movement that begins when another ends, or a frame after that, is waited
 * for too. One that a timer begins later (a tooltip after its delay) is
 * not: it has not begun.
 *
 * Only a movement that ends within five seconds, at the speed it has, is
 * waited for, as in `steadyTexts` (e2e/contrast.mjs). One without an end
 * (the ring that pulses on the "Has rulings" switch while the keyboard is on
 * it), one that is paused or stands still and one that goes on for longer
 * would hold a test until it runs out of time. So would movements that begin
 * again and again: after ten seconds the wait gives up, and the failure
 * names what was moving.
 *
 * At rest a card is not always drawn as it was at rest before. At the
 * desktop size, after a transform has moved on a part that is painted after
 * a dragon card (a box at the page's end) and has ended, the card can stay
 * otherwise in a few dozen pixels of its symbols, until something painted
 * before it moves. No wait chooses between the two pictures: compare a card
 * before and after a change only when nothing after it has moved between.
 */
export async function motionEnded(page) {
  const still = await page.evaluate(
    async ([soon, patience]) => {
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      // How long a movement still takes at the speed it has. One that stands
      // still never ends, and one that runs backwards ends at its start.
      const ahead = (motion) => {
        const at = Number(motion.currentTime || 0);
        const speed = motion.playbackRate;
        return speed > 0 ? (motion.effect.getComputedTiming().endTime - at) / speed : speed < 0 ? at / -speed : Infinity;
      };
      const moving = () => document.getAnimations().filter((motion) => motion.playState === "running" && motion.effect && ahead(motion) <= soon);
      // "transform of label.MuiFormLabel-root"
      const name = (motion) => {
        const part = motion.effect.target;
        return `${motion.transitionProperty || motion.animationName || motion.id || "a movement"} of ${part ? [part.localName, ...part.classList].slice(0, 2).join(".") : "no part"}`;
      };
      // The page's own clock for movements: a test's clock (page.clock) does
      // not set it.
      const began = document.timeline.currentTime;
      let left = moving();
      let last = left;
      // Frames since a look that found nothing moving.
      let frames = 0;
      while (left.length || frames < 2) {
        if (document.timeline.currentTime - began > patience) return last.length ? last.map(name) : ["nothing, but the page drew no two frames"];
        await frame();
        frames = left.length ? 0 : frames + 1;
        left = moving();
        if (left.length) last = left;
      }
      return [];
    },
    [5000, 10_000]
  );
  if (still.length) throw new Error(`the page did not come to rest within ten seconds; moving: ${[...new Set(still)].join(", ")}`);
}

/**
 * Waits until the page has drawn what it shows now, nothing on it is moving
 * (`motionEnded`), every <img> has loaded and no request for the site's own
 * files is still on its way. Call it before a reload or a new visit: the
 * browser cuts off what is still loading, and the fixture counts that as a
 * failed request for the site's own files. (Not Playwright's "networkidle":
 * it fires once per page, so a second wait returns at once while the pictures
 * of a new search are still loading, and on a busy machine it sometimes did
 * not come within 30 seconds although every request had finished.)
 */
export async function pageAtRest(page) {
  // Two animation frames: the styles of the last change are applied, so its
  // background pictures are asked for and its transitions have begun.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await motionEnded(page);
  await imagesSettled(page);
  await expect.poll(() => page.ownInFlight.size, { message: "requests for the site's own files still on their way" }).toBe(0);
}

/**
 * Runs at once the timers and idle callbacks the page has set for the next
 * ten seconds of its own time, then waits for pageAtRest. Whatever the page
 * would ask for a while later (from a timer, or when the browser is idle)
 * is asked for now, so a test that rules a request out also sees a late
 * one. The test must call `page.clock.install()` before the visit.
 */
export async function runLaterTimers(page) {
  await page.clock.runFor(10_000);
  await pageAtRest(page);
}

export { expect };

/**
 * Opens the filter panel and waits until it has finished sliding open.
 * While it opens, Playwright scrolls inside the half-open panel to reach a
 * button low in it, and the panel's growth then moves that button down under
 * the pointer. On a busy machine the press lands on the button and the
 * release a little above it, so the browser sends no click to the button and
 * the filter stays as it was.
 */
export async function openFilters(page) {
  const summary = page.locator("#panel1-header");
  await summary.getByTestId("ExpandMoreIcon").click();
  await expect(summary).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.locator(".MuiCollapse-root").filter({ has: page.locator("#panel1-content") })
  ).toHaveClass(/MuiCollapse-entered/);
}
