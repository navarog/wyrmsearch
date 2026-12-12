// The view (search, filters, sorting, "Has rulings") is kept in the address
// bar: a reload keeps it, a copied link shows the same list, and Back and
// Forward step through the changes. A link to a sister site names only the
// site while the address holds a view. Runs at 1280x800 and 390x844.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, openFilters, pageAtRest } from "./fixtures.mjs";
import { stopOtherHosts } from "./other-hosts.mjs";

// The personality is drawn as part of the card's background, so the test
// looks it up by the card's name.
const personalityOf = Object.fromEntries(
  JSON.parse(readFileSync(new URL("../src/assets/cards.json", import.meta.url), "utf8"))
    .filter((card) => card.type === "Dragon")
    .map((card) => [card.name.toUpperCase(), card.personality])
);

const cards = (page) => page.locator(".dragon-card, .cave-card");
const slots = (page) => page.locator(".card-slot");
const searchBox = (page) => page.getByRole("textbox", { name: /^Search the / });
// The counters at the top choose the kinds in the list: the first click on
// one shows its kind alone, a click on another adds that one. The objective
// icon is an SVG with a <title>, so the counters are found by their image's name.
const typeCounter = (page, name) =>
  page.locator(".search-count").filter({ has: page.getByRole("img", { name }) });
const personality = (page, name) =>
  page.locator(".search-details").getByRole("img", { name, exact: true });
const sortButton = (page, name) => page.getByRole("button", { name, exact: true });
const rulingsSwitch = (page) => page.getByRole("checkbox", { name: /^Has rulings/ });
const sisterLinks = (page) => page.locator(".site-links a");
const params = (page) => Object.fromEntries(new URL(page.url()).searchParams);
// The address and the list follow a click, a reload or Back a moment later,
// so the checks after an action wait for them (expect.poll) instead of
// reading them once.
const expectParams = (page, expected) => expect.poll(() => params(page), { message: "the address" }).toEqual(expected);

// What is on screen, in order: the text of the first 30 entries.
const shownList = async (page) => {
  await expect(slots(page).first()).toBeVisible();
  return slots(page).evaluateAll((list) => list.map((slot) => slot.innerText));
};
const expectList = (page, expected) =>
  expect
    .poll(() => slots(page).evaluateAll((list) => list.map((slot) => slot.innerText)), { message: "the list on screen" })
    .toEqual(expected);

// Shows the dragon cards alone, keeps the shy dragons, sorts by victory
// points, highest first.
async function filterAndSort(page) {
  await typeCounter(page, "Dragon Cards").click();
  await openFilters(page);
  for (const name of ["Playful", "Helpful", "Aggressive"])
    await personality(page, name).click();
  await sortButton(page, "Victory Points").click();
  await page.getByRole("button", { name: "Sort Order: Ascending" }).click();
  await expect(page.getByRole("button", { name: "Sort Order: Descending" })).toBeVisible();
}

const FILTERED = { kind: "dragon", personality: "shy", sort: "vp", order: "desc" };

// The filtered list: shy dragons only, victory points never going up.
async function expectFilteredList(page) {
  await expect(page.locator(".cave-card")).toHaveCount(0);
  await expect(page.locator(".dragon-card")).toHaveCount(30);
  const shown = await page.locator(".dragon-card").evaluateAll((list) =>
    list.map((card) => ({
      vp: Number(card.querySelector(".VP-value")?.textContent || 0),
      name: card.querySelector(".upper-container").innerText.replace(/\s+/g, " ").trim(),
    }))
  );
  expect(shown.map((card) => personalityOf[card.name])).toEqual(Array(30).fill("Shy"));
  const vps = shown.map((card) => card.vp);
  expect(vps).toEqual([...vps].sort((a, b) => b - a));
  expect(vps[0]).toBeGreaterThan(vps[29]);
}

test.describe("changing the view on the page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("./");
    await expect(cards(page).first()).toBeVisible();
  });

  test("the plain address stays plain", async ({ page }) => {
    expect(new URL(page.url()).search).toBe("");
    expectHealthyPage(page);
  });

  test("a filtered and sorted view survives a reload", async ({ page }) => {
    await filterAndSort(page);
    await expectParams(page, FILTERED);
    await expectFilteredList(page);
    const before = await shownList(page);
    await page.reload();
    await expect(cards(page).first()).toBeVisible();
    await expectParams(page, FILTERED);
    await expectList(page, before);
    await expect(typeCounter(page, "Cave Cards")).toHaveClass(/\bout\b/);
    await openFilters(page);
    await expect(personality(page, "Shy")).not.toHaveClass(/disabled/);
    await expect(personality(page, "Playful")).toHaveClass(/disabled/);
    await expect(sortButton(page, "Victory Points")).toHaveClass(/active/);
    await expect(page.getByRole("button", { name: "Sort Order: Descending" })).toBeVisible();
    expectHealthyPage(page);
  });

  test("a copied address opens the same list in a fresh browser", async ({ page, browser, baseURL }) => {
    await searchBox(page).fill("cache");
    await filterAndSort(page);
    await rulingsSwitch(page).check();
    // The address and the list have taken the switch in before they are copied.
    await expectParams(page, { find: "cache", ...FILTERED, rulings: "on" });
    await expect(page.locator(".card-slot:not(:has(.rulings-badge))")).toHaveCount(0);
    const before = await shownList(page);
    expect(before.length).toBeGreaterThan(0);
    const copied = page.url();

    const fresh = await browser.newContext({ viewport: page.viewportSize() });
    // A context made by hand has none of the fixtures' routes: every other
    // host is stopped here too, the counter's among them.
    await stopOtherHosts(fresh, baseURL);
    const other = await fresh.newPage();
    await other.goto(copied);
    await expectList(other, before);
    await expect(searchBox(other)).toHaveValue("cache");
    await expect(rulingsSwitch(other)).toBeChecked();
    await expect(other).toHaveURL(copied);
    await fresh.close();
    expectHealthyPage(page);
  });

  test("Back undoes the last filter and Forward redoes it", async ({ page }) => {
    const full = await shownList(page);
    await typeCounter(page, "Cave Cards").click();
    await expect(page.locator(".dragon-card")).toHaveCount(0);
    const cavesOnly = await shownList(page);
    await openFilters(page);
    await sortButton(page, "Name").click();
    await expectParams(page, { kind: "cave", sort: "name" });
    // As it reads in the address bar.
    expect(new URL(page.url()).search).toBe("?kind=cave&sort=name");

    await page.goBack();
    await expectParams(page, { kind: "cave" });
    await expect(sortButton(page, "Number")).toHaveClass(/active/);
    await expectList(page, cavesOnly);

    await page.goBack();
    await expectParams(page, {});
    await expect(typeCounter(page, "Dragon Cards")).not.toHaveClass(/\bout\b/);
    await expectList(page, full);

    await page.goForward();
    await expectParams(page, { kind: "cave" });
    await expect(page.locator(".dragon-card")).toHaveCount(0);

    await page.goForward();
    await expectParams(page, { kind: "cave", sort: "name" });
    await expect(sortButton(page, "Name")).toHaveClass(/active/);
    expectHealthyPage(page);
  });

  test("a search is one Back step, not one per letter", async ({ page }) => {
    await searchBox(page).pressSequentially("grazer");
    await expectParams(page, { find: "grazer" });
    await page.goBack();
    await expectParams(page, {});
    await expect(searchBox(page)).toHaveValue("");
    await expect(cards(page)).toHaveCount(30);
    expectHealthyPage(page);
  });

  test("the Has rulings switch is kept in the address", async ({ page }) => {
    await rulingsSwitch(page).check();
    await expectParams(page, { rulings: "on" });
    // Only entries with rulings are left before the list is read.
    await expect(page.locator(".card-slot:not(:has(.rulings-badge))")).toHaveCount(0);
    const withRulings = await shownList(page);
    expect(withRulings.length).toBeGreaterThan(0);
    await page.reload();
    await expect(rulingsSwitch(page)).toBeChecked();
    await expectList(page, withRulings);
    await page.goBack();
    await expect(rulingsSwitch(page)).not.toBeChecked();
    await expectParams(page, {});
    expectHealthyPage(page);
  });

  test("Back closes an open rulings dialog along with the last change", async ({ page }) => {
    await rulingsSwitch(page).check();
    await page.locator(".rulings-badge").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.goBack();
    await expectParams(page, {});
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(rulingsSwitch(page)).not.toBeChecked();
    expectHealthyPage(page);
  });
});

// These open an address of their own.
test("Back from the first view leaves the site as before", async ({ page }) => {
  await page.goto("about:blank");
  await page.goto("./?sort=name");
  await expect(cards(page).first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("about:blank");
});

test("a broken address shows the full list and is tidied", async ({ page }) => {
  await page.goto("./?kind=wyrm&sort=sideways&rulings=maybe&order=desc");
  // Highest number first: the tiles, then the cards.
  await expect(slots(page)).toHaveCount(30);
  await expect(typeCounter(page, "Dragon Cards")).toHaveText("263");
  // Only the part that makes sense is kept.
  await expectParams(page, { order: "desc" });
  expectHealthyPage(page);
});

// A browser can refuse to change the address when it has been changed too
// often in a short time. Safari throws an error. Chrome drops the change
// without one (not in these tests by itself: Playwright starts Chromium with
// that limit switched off). Both are played here: while `window.refuseHistory`
// is set, the browser's two methods throw, or do nothing.
const REFUSALS = ["throws", "drops"];
const refusing = (page, how) =>
  page.addInitScript((how) => {
    for (const name of ["pushState", "replaceState"]) {
      const original = History.prototype[name];
      History.prototype[name] = function (...args) {
        if (!window.refuseHistory) return original.apply(this, args);
        if (how === "throws") throw new DOMException(`Attempt to use history.${name}() too often`, "SecurityError");
      };
    }
  }, how);

for (const how of REFUSALS) {
  test(`the page works on while the browser refuses to change the address (${how})`, async ({ page }) => {
    await refusing(page, how);
    await page.goto("./");
    await expect(cards(page).first()).toBeVisible();
    await page.evaluate(() => (window.refuseHistory = true));
    await typeCounter(page, "Dragon Cards").click();
    await searchBox(page).pressSequentially("grazer");
    await expect(searchBox(page)).toHaveValue("grazer");
    await expect(typeCounter(page, "Cave Cards")).toHaveClass(/\bout\b/);
    await expect(slots(page)).toHaveCount(4);
    await expect(slots(page).first()).toContainText("GRAZER");
    expect(params(page)).toEqual({});
    // Once the browser allows it again the address catches up by itself.
    await page.evaluate(() => (window.refuseHistory = false));
    await expectParams(page, { find: "grazer", kind: "dragon" });
    // What was refused arrives as one step.
    await page.goBack();
    await expectParams(page, {});
    await expect(searchBox(page)).toHaveValue("");
    await expect(typeCounter(page, "Cave Cards")).not.toHaveClass(/\bout\b/);
    expectHealthyPage(page);
  });

  // The other order: a search that is in the address, then a filter the
  // browser refuses. When the address catches up, the filter is an entry of
  // its own, not written over the search's.
  test(`a filter that was refused after a search is still a Back step of its own (${how})`, async ({ page }) => {
    await refusing(page, how);
    await page.goto("./");
    await expect(cards(page).first()).toBeVisible();
    await searchBox(page).pressSequentially("gr");
    await expectParams(page, { find: "gr" });
    await page.evaluate(() => (window.refuseHistory = true));
    await typeCounter(page, "Dragon Cards").click();
    await expect(typeCounter(page, "Cave Cards")).toHaveClass(/\bout\b/);
    await expect(page.locator(".cave-card")).toHaveCount(0);
    expect(params(page)).toEqual({ find: "gr" });
    await page.evaluate(() => (window.refuseHistory = false));
    await expectParams(page, { find: "gr", kind: "dragon" });
    // Back undoes the filter and keeps the search. The next Back undoes the search.
    await page.goBack();
    await expectParams(page, { find: "gr" });
    await expect(searchBox(page)).toHaveValue("gr");
    await expect(typeCounter(page, "Cave Cards")).not.toHaveClass(/\bout\b/);
    await page.goBack();
    await expectParams(page, {});
    await expect(searchBox(page)).toHaveValue("");
    expectHealthyPage(page);
  });
}

test("Back from an address that was tidied leaves the site too", async ({ page }) => {
  await page.goto("about:blank");
  await page.goto("./?kind=dragon&kind=cave&sort=number&utm_source=bgg");
  await expect.poll(() => new URL(page.url()).search).toBe("?utm_source=bgg&kind=dragon");
  await expect(cards(page).first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("about:blank");
});

test("Back through every step ends where the visitor came from", async ({ page }) => {
  await page.goto("about:blank");
  await page.goto("./");
  await expect(cards(page).first()).toBeVisible();
  await typeCounter(page, "Dragon Cards").click();
  await expectParams(page, { kind: "dragon" });
  await page.goBack();
  await expectParams(page, {});
  await expect(typeCounter(page, "Cave Cards")).not.toHaveClass(/\bout\b/);
  await page.goBack();
  await expect(page).toHaveURL("about:blank");
});

test("after Back, a new search is a step of its own", async ({ page }) => {
  await page.goto("about:blank");
  await page.goto("./");
  await expect(cards(page).first()).toBeVisible();
  const site = page.url();
  await searchBox(page).pressSequentially("grazer");
  await expectParams(page, { find: "grazer" });
  await page.goBack();
  await expect(page).toHaveURL(site);
  await expect(searchBox(page)).toHaveValue("");
  // The entry the visitor came back to is not written over by the next
  // search: Back from that search is the full list again, and only the
  // Back after it leaves the site.
  await searchBox(page).pressSequentially("cache");
  await expectParams(page, { find: "cache" });
  await page.goBack();
  await expect(page).toHaveURL(site);
  await expect(searchBox(page)).toHaveValue("");
  await expect(slots(page)).toHaveCount(30);
  await page.goBack();
  await expect(page).toHaveURL("about:blank");
});

// Every list the page has drawn: the four counters at the top and the
// number of entries on screen.
const recordLists = (page) =>
  page.addInitScript(() => {
    window.listsDrawn = [];
    new MutationObserver(() => {
      const shown = document.querySelectorAll(".card-slot").length;
      const counters = [...document.querySelectorAll(".search-count")].map((count) => parseInt(count.textContent, 10)).join("/");
      const list = `${counters}, ${shown} on screen`;
      if (shown && window.listsDrawn.at(-1) !== list) window.listsDrawn.push(list);
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });

test("a link to a filtered view shows that list from the start, never the full one", async ({ page }) => {
  await recordLists(page);
  await page.goto("./?find=cache&kind=dragon");
  await expect(searchBox(page)).toHaveValue("cache");
  await expect(typeCounter(page, "Dragon Cards")).toHaveText("46");
  await pageAtRest(page);
  // The counters of the kinds that are not in the list say what they would
  // add: three cave cards, a guild and an objective with "cache" in them.
  expect(await page.evaluate(() => window.listsDrawn)).toEqual(["46/3/1/1, 30 on screen"]);
  expectHealthyPage(page);
});

test("parameters that are not the view's stay in the address as they came", async ({ page }) => {
  await page.goto("./?utm_source=bgg&utm_medium=forum&kind=dragon");
  await expect(typeCounter(page, "Cave Cards")).toHaveClass(/\bout\b/);
  await expect(page.locator(".cave-card")).toHaveCount(0);
  await pageAtRest(page);
  expect(new URL(page.url()).search).toBe("?utm_source=bgg&utm_medium=forum&kind=dragon");
  // A change of view goes behind them, and Back keeps them too.
  await rulingsSwitch(page).check();
  await expect.poll(() => new URL(page.url()).search).toBe("?utm_source=bgg&utm_medium=forum&kind=dragon&rulings=on");
  await page.goBack();
  await expect.poll(() => new URL(page.url()).search).toBe("?utm_source=bgg&utm_medium=forum&kind=dragon");
  await expect(rulingsSwitch(page)).not.toBeChecked();
  // Back to the full list: they are all that is left.
  await typeCounter(page, "Cave Cards").click();
  await typeCounter(page, "Guild Tiles").click();
  await typeCounter(page, "Objective Tiles").click();
  await expect.poll(() => new URL(page.url()).search).toBe("?utm_source=bgg&utm_medium=forum");
  expectHealthyPage(page);
});

test("a broken address keeps the parameters of others, letter for letter", async ({ page }) => {
  await page.goto("./?kind=wyrm&b=%7e+x&sort=sideways&a&utm_source=bgg&find=");
  await expect(slots(page)).toHaveCount(30);
  await expect(typeCounter(page, "Dragon Cards")).toHaveText("263");
  await expect.poll(() => new URL(page.url()).search).toBe("?b=%7e+x&a&utm_source=bgg");
  expectHealthyPage(page);
});

test("a fragment in the address stays through every change of the view", async ({ page }) => {
  const end = () => new URL(page.url()).search + new URL(page.url()).hash;
  // An old link: the name of the search text is put right, the fragment stays.
  await page.goto("./?q=cache#top");
  await expect(searchBox(page)).toHaveValue("cache");
  await expect.poll(end).toBe("?find=cache#top");
  await typeCounter(page, "Dragon Cards").click();
  await expect.poll(end).toBe("?find=cache&kind=dragon#top");
  await typeCounter(page, "Guild Tiles").click();
  await expect.poll(end).toBe("?find=cache&kind=dragon,guild#top");
  await page.goBack();
  await expect.poll(end).toBe("?find=cache&kind=dragon#top");
  await expect(typeCounter(page, "Guild Tiles")).toHaveClass(/\bout\b/);
  await page.goBack();
  await expect.poll(end).toBe("?find=cache#top");
  await expect(typeCounter(page, "Cave Cards")).not.toHaveClass(/\bout\b/);
  expectHealthyPage(page);
});

// Until this site named the search text `find`, it was `q`, and links with
// it have been shared.
test.describe("an old link, with q for the search text", () => {
  test("opens the same list, and the address says find", async ({ page, browser, baseURL }) => {
    await page.goto("about:blank");
    await page.goto("./?q=cache&kind=dragon&sort=vp&order=desc");
    await expect(searchBox(page)).toHaveValue("cache");
    await expect(typeCounter(page, "Dragon Cards")).toHaveText("46");
    await expect.poll(() => new URL(page.url()).search).toBe("?find=cache&kind=dragon&sort=vp&order=desc");
    const fromOldLink = await shownList(page);

    // The same list as the link the site writes now.
    const fresh = await browser.newContext({ viewport: page.viewportSize() });
    // A context made by hand has none of the fixtures' routes: every other
    // host is stopped here too, the counter's among them.
    await stopOtherHosts(fresh, baseURL);
    const other = await fresh.newPage();
    await other.goto(page.url());
    await expectList(other, fromOldLink);
    await fresh.close();

    // The address was put right in place: Back leaves the site.
    await page.goBack();
    await expect(page).toHaveURL("about:blank");
  });

  test("shows its list from the start, never the full one, like any other link", async ({ page }) => {
    // The address is put right in place, and the first list drawn is the
    // old link's own.
    await recordLists(page);
    await page.goto("./?q=cache&kind=dragon");
    await expect(searchBox(page)).toHaveValue("cache");
    await expect(typeCounter(page, "Dragon Cards")).toHaveText("46");
    await expectParams(page, { find: "cache", kind: "dragon" });
    await pageAtRest(page);
    expect(await page.evaluate(() => window.listsDrawn)).toEqual(["46/3/1/1, 30 on screen"]);
    expectHealthyPage(page);
  });

  test("a new search is written with find, and q does not come back", async ({ page }) => {
    await page.goto("./?q=cache");
    await expect(searchBox(page)).toHaveValue("cache");
    await expectParams(page, { find: "cache" });
    await searchBox(page).fill("grazer");
    await expectParams(page, { find: "grazer" });
    await typeCounter(page, "Dragon Cards").click();
    await expectParams(page, { find: "grazer", kind: "dragon" });
    await page.reload();
    await expect(searchBox(page)).toHaveValue("grazer");
    await expectParams(page, { find: "grazer", kind: "dragon" });
    expectHealthyPage(page);
  });

  test("with both names in the address, find is the search and q is dropped", async ({ page }) => {
    await page.goto("./?q=cache&find=grazer&utm_source=bgg");
    await expect(searchBox(page)).toHaveValue("grazer");
    await expect(slots(page)).toHaveCount(4);
    await expect.poll(() => new URL(page.url()).search).toBe("?utm_source=bgg&find=grazer");
    expectHealthyPage(page);
  });
});

// The sister sites share this site's host, so a link to one would hand it
// this page's whole address as the referrer. While the address holds a
// view, the links name the site alone (src/App.js).
test.describe("the links to the sister sites and the view", () => {
  test("a link to a sister site names only the site as referrer while the address holds a view", async ({ page }) => {
    await page.goto("./");
    await expect(cards(page).first()).toBeVisible();
    // On the plain address the links are as they were: no policy of their
    // own, so a sister site on the same origin is told this page's address.
    expect(await sisterLinks(page).evaluateAll((links) => links.map((link) => link.getAttribute("referrerpolicy")))).toEqual([null, null, null]);

    await searchBox(page).fill("grazer");
    await expectParams(page, { find: "grazer" });
    await expect(sisterLinks(page).first()).toHaveAttribute("referrerpolicy", "origin");
    // Four results, so the footer with its own links is on screen too.
    await expect(page.getByRole("contentinfo")).toBeVisible();
    expect(await sisterLinks(page).evaluateAll((links) => links.map((link) => link.getAttribute("referrerpolicy")))).toEqual(Array(6).fill("origin"));

    // What the browser then sends: the first link is pointed at a file of
    // this build, which is on the same origin as the sister sites are on
    // the live one.
    const origin = new URL(page.url()).origin;
    const target = new URL("robots.txt", page.url()).href;
    await pageAtRest(page);
    await sisterLinks(page).first().evaluate((link, href) => (link.href = href), target);
    const followed = page.waitForRequest(target);
    await sisterLinks(page).first().click();
    expect((await followed).headers().referer).toBe(`${origin}/`);
  });

  test("the links name only the site for as long as the address holds a view, also one the visitor has left", async ({ page }) => {
    await refusing(page, "drops");
    await page.goto("./?kind=dragon,cave,guild");
    await expect(cards(page).first()).toBeVisible();
    await expect(sisterLinks(page).first()).toHaveAttribute("referrerpolicy", "origin");
    // The visitor switches the objectives back on, and the browser will not
    // change the address: the list is the full one, the address still
    // names the view.
    await page.evaluate(() => (window.refuseHistory = true));
    await typeCounter(page, "Objective Tiles").click();
    await expect(typeCounter(page, "Objective Tiles")).not.toHaveClass(/\bout\b/);
    expect(params(page)).toEqual({ kind: "dragon,cave,guild" });
    await expect(sisterLinks(page).first()).toHaveAttribute("referrerpolicy", "origin");
    // The address follows, and the links are as on the plain address.
    await page.evaluate(() => (window.refuseHistory = false));
    await expectParams(page, {});
    await expect(sisterLinks(page).first()).not.toHaveAttribute("referrerpolicy");
    expectHealthyPage(page);
  });

  test("the links name only the site by the time the address is given a view, not a moment after", async ({ page }) => {
    // What the links say at the moment the site changes the address.
    await page.addInitScript(() => {
      window.linksWhenWritten = [];
      for (const name of ["pushState", "replaceState"]) {
        const original = History.prototype[name];
        History.prototype[name] = function (...args) {
          window.linksWhenWritten.push(
            [...document.querySelectorAll(".site-links a")].map((link) => link.getAttribute("referrerpolicy"))
          );
          return original.apply(this, args);
        };
      }
    });
    await page.goto("./");
    await expect(cards(page).first()).toBeVisible();
    await typeCounter(page, "Cave Cards").click();
    await expectParams(page, { kind: "cave" });
    expect(await page.evaluate(() => window.linksWhenWritten)).toEqual([["origin", "origin", "origin"]]);
    expectHealthyPage(page);
  });

  test("on the plain address a link to a sister site names the page, as before", async ({ page }) => {
    await page.goto("./");
    await expect(cards(page).first()).toBeVisible();
    const target = new URL("robots.txt", page.url()).href;
    await pageAtRest(page);
    const here = page.url();
    await sisterLinks(page).first().evaluate((link, href) => (link.href = href), target);
    const followed = page.waitForRequest(target);
    await sisterLinks(page).first().click();
    expect((await followed).headers().referer).toBe(here);
  });
});
