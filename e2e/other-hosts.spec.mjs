// A browser context that a test makes by hand has none of the fixtures'
// routes. `stopOtherHosts` (e2e/other-hosts.mjs) gives it the stop the
// fixtures give theirs: the build's own files are answered, and a request to
// any other host is stopped before it leaves. The hosts asked here are
// made-up names that no one has (`.example`), so that this test reaches no
// one even where the stop is broken. For the contexts of the fixtures the
// same is held by e2e/count.spec.mjs. Runs at 1280x800 and 390x844.
import { test, expect } from "./fixtures.mjs";
import { stopOtherHosts } from "./other-hosts.mjs";

const ELSEWHERE = ["https://other-host.example/a-page", "https://counter.example/count?p=%2F", "http://plain.example/"];

test("a browser that a test makes by hand stops every request to another host before it leaves", async ({ page, browser, baseURL }) => {
  const fresh = await browser.newContext({ viewport: page.viewportSize() });
  await stopOtherHosts(fresh, baseURL);
  const other = await fresh.newPage();
  const failed = [];
  other.on("requestfailed", (request) => failed.push([request.url(), request.failure().errorText]));

  // The build's own files are answered, and by itself it asks no other host.
  await other.goto(baseURL);
  await expect(other.locator(".cards-container > *").first()).toBeVisible();
  expect(fresh.elsewhere).toEqual([]);

  for (const address of ELSEWHERE) await other.evaluate((url) => fetch(url, { mode: "no-cors" }).catch(() => {}), address);
  // Stopped by the route itself, not by a name that could not be found: only
  // the route gives this reason, and only the route keeps the address.
  await expect.poll(() => failed).toEqual(ELSEWHERE.map((address) => [address, expect.stringContaining("net::ERR_BLOCKED_BY_CLIENT")]));
  expect(fresh.elsewhere).toEqual(ELSEWHERE);

  await fresh.close();
});
