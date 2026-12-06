// The dragon silhouettes and their credit, in the production build. Runs at
// 1280x800 and 390x844; see playwright.config.mjs.
//
// - A dragon with a silhouette draws one picture from the site's own folder,
//   a dragon without one asks for nothing, and nothing is asked of another
//   host, before the analytics question is answered or after. (This is a
//   local build, which counts nothing. The published site asks one more
//   host, the counter, for its count without cookies: e2e/count.spec.mjs.)
// - The picture lies behind the card's content, takes no room and leaves the
//   card's paper as it is where the picture is white.
// - The credit: an ⓘ on the card that the keyboard reaches and a finger hits,
//   a panel that Escape closes, and the credits of all silhouettes. In
//   another language every text of it is said in that language.
import { readFileSync } from "node:fs";
import { test, expect, expectHealthyPage, pageAtRest, ANALYTICS } from "./fixtures.mjs";
import { expectReadable } from "./contrast.mjs";
import { CODE, languageFile, madeUp, speak } from "./made-up-language.mjs";

const json = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const IDS = json("src/assets/silhouettes.json");
const CARDS = json("src/assets/cards.json");
const DRAGONS = CARDS.filter((card) => card.type === "Dragon");
const CAVES = CARDS.filter((card) => card.type === "Cave");
const WITH = DRAGONS.find((card) => IDS.includes(card.id));
const WITHOUT = DRAGONS.find((card) => !IDS.includes(card.id));

const HOW = "cut from the publisher's card art by a script, with no drawing";

const searchBox = (page) => page.getByRole("textbox", { name: /^Search the / });
const infos = (page) => page.locator(".silhouette-info");
// By its class: while a panel is open the rest of the page is hidden from
// assistive technology, so the ⓘ cannot be found by its role then.
const infoOf = (page, card) => page.locator(`.silhouette-info[aria-label="Silhouette credit for ${card.name}"]`);
const panel = (page) => page.getByRole("dialog", { name: /^Silhouette credit for / });
const credits = (page) => page.getByRole("dialog", { name: /^Silhouette credits \(\d+\)$/ });
const allCredits = (page) => page.getByRole("button", { name: "Silhouette credits", exact: true });
const footer = (page) => page.getByRole("contentinfo");

async function open(page, address = "./") {
  await page.goto(address);
  await expect(page.locator(".dragon-card").first()).toBeVisible();
}

/** Shows one dragon alone, by its name. */
async function only(page, card) {
  await searchBox(page).fill(card.name);
  await expect(page.locator(".card-slot")).toHaveCount(1);
  await expect(page.locator(".upper-container")).toHaveText(card.name.toUpperCase());
  await pageAtRest(page);
}

/** Goes down the list one window at a time until the whole list is shown and its end is reached. */
async function throughTheList(page) {
  for (let step = 0; step < 600; step++) {
    await pageAtRest(page);
    const moved = await page.evaluate(() => {
      const before = window.scrollY;
      window.scrollBy(0, window.innerHeight);
      return window.scrollY - before;
    });
    if (moved === 0) {
      // At the end: of the whole list when the footer is there, else more
      // cards are on their way.
      if (await footer(page).count()) return;
      await page.waitForTimeout(100);
    }
  }
  throw new Error("the end of the list was not reached");
}

const idOf = (address) => Number(address.match(/\/silhouettes\/(\d+)\.webp$/)?.[1]);

test("over the whole list every listed dragon's picture is asked for once, from the site, and nothing is missing", async ({ page, context, baseURL }) => {
  test.setTimeout(240_000);
  const origin = new URL(baseURL).origin;
  const asked = [];
  const elsewhere = [];
  page.on("request", (request) => {
    const address = request.url();
    if (/^(data|blob):/.test(address)) return;
    if (!address.startsWith(`${origin}/`)) elsewhere.push(address);
    if (address.includes("/silhouettes/")) asked.push(address);
  });
  // The pictures are lazy: each is asked for when it comes near the window.
  await open(page);
  await throughTheList(page);

  // The whole list is on the page: every dragon and every cave.
  await expect(page.locator(".dragon-card")).toHaveCount(DRAGONS.length);
  await expect(page.locator(".cave-card")).toHaveCount(CAVES.length);

  // Each listed dragon has its picture, loaded, at the size of the files.
  const drawn = await page.locator(".dragon-card img.silhouette").evaluateAll((pictures) =>
    pictures.map((img) => ({ src: img.src, loaded: img.complete, size: `${img.naturalWidth}x${img.naturalHeight}` }))
  );
  expect(drawn.map((picture) => idOf(picture.src)).sort((a, b) => a - b)).toEqual(IDS);
  expect(drawn.filter((picture) => !picture.loaded || picture.size !== "450x685")).toEqual([]);

  // Asked for once each, at the site's own address, and no other picture.
  const expected = IDS.map((id) => new URL(`silhouettes/${id}.webp`, baseURL).href).sort();
  expect([...asked].sort()).toEqual(expected);

  // A dragon without a silhouette has no picture and no ⓘ, and neither has
  // a cave card or a tile.
  await expect(page.locator(".dragon-card:not(:has(img.silhouette))")).toHaveCount(DRAGONS.length - IDS.length);
  await expect(page.locator(".card-slot:has(.dragon-card:not(:has(img.silhouette))) .silhouette-info")).toHaveCount(0);
  await expect(infos(page)).toHaveCount(IDS.length);
  await expect(page.locator(".card-slot:not(.slot-dragon)").locator(".silhouette, .silhouette-info")).toHaveCount(0);

  // Nothing was asked of another host by this local build, and nothing of
  // the site's was missing.
  expect(elsewhere).toEqual([]);
  expect(context.analyticsBlocked).toEqual([]);
  expectHealthyPage(page);
});

test("after the analytics question is accepted the pictures still come from the site alone", async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL).origin;
  const elsewhere = [];
  const pictures = [];
  page.on("request", (request) => {
    const address = request.url();
    if (/^(data|blob):/.test(address)) return;
    if (!address.startsWith(`${origin}/`)) elsewhere.push(address);
    if (address.includes("/silhouettes/")) pictures.push(address);
  });
  await open(page);
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  // Google's tag is asked for now; the fixture stops it. More of the list
  // brings more pictures.
  await expect.poll(() => context.analyticsBlocked.length).toBeGreaterThan(0);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.locator(".card-slot").count()).toBeGreaterThan(30);
  await pageAtRest(page);
  expect(pictures.length).toBeGreaterThan(0);
  expect(pictures.filter((address) => !address.startsWith(`${origin}/`))).toEqual([]);
  // The only other host that this local build asked is the analytics tag's.
  expect(elsewhere.filter((address) => !ANALYTICS.test(address))).toEqual([]);
  expectHealthyPage(page);
});

test("the picture lies behind the card's content and takes no room", async ({ page }) => {
  await open(page);
  await only(page, WITH);
  const card = page.locator(".dragon-card");
  const picture = card.locator("img.silhouette");
  await expect(picture).toHaveAttribute("alt", "");
  await expect(picture).toHaveAttribute("loading", "lazy");
  await expect(picture).toHaveAttribute("src", /\/silhouettes\/\d+\.webp$/);
  const style = await picture.evaluate((img) => {
    const s = getComputedStyle(img);
    return { position: s.position, blend: s.mixBlendMode, pointer: s.pointerEvents, z: s.zIndex };
  });
  expect(style).toEqual({ position: "absolute", blend: "multiply", pointer: "none", z: "auto" });
  // The layer it lies on is under the card's content.
  expect(await card.locator(".silhouette-layer").evaluate((layer) => getComputedStyle(layer).zIndex)).toBe("-1");

  // 60% of the card's width, in its own proportions, inside the card. Where
  // on the card the shape stands is e2e/silhouette-places.spec.mjs's to say.
  const place = await card.evaluate((el) => {
    const inner = { x: el.getBoundingClientRect().x + el.clientLeft, y: el.getBoundingClientRect().y + el.clientTop, width: el.clientWidth, height: el.clientHeight };
    const img = el.querySelector("img.silhouette").getBoundingClientRect();
    return {
      width: img.width / inner.width,
      shape: img.height / img.width,
      inside: img.x >= inner.x && img.x + img.width <= inner.x + inner.width && img.y >= inner.y && img.y + img.height <= inner.y + inner.height,
    };
  });
  expect(place.width).toBeCloseTo(0.6, 2);
  expect(place.shape).toBeCloseTo(685 / 450, 2);
  expect(place.inside).toBe(true);

  // Nothing on the card moves when the picture and its layer are taken away.
  const boxes = () =>
    card.evaluate((el) =>
      [el, ...el.querySelectorAll("*:not(.silhouette-layer):not(img.silhouette)")].map((part) => {
        const box = part.getBoundingClientRect();
        return [part.className || part.tagName, box.x, box.y, box.width, box.height].join(" ");
      })
    );
  const withPicture = await boxes();
  expect(withPicture.length).toBeGreaterThan(20);
  await card.locator(".silhouette-layer").evaluate((layer) => layer.remove());
  expect(await boxes()).toEqual(withPicture);
});

test("the picture darkens the paper between the columns and changes no other pixel of the card", async ({ page }) => {
  await open(page);
  await only(page, WITH);
  const card = page.locator(".dragon-card");
  const picture = card.locator("img.silhouette");
  await expect.poll(() => picture.evaluate((img) => img.complete && img.naturalWidth)).toBe(450);
  await picture.evaluate((img) => img.decode());
  const shown = await card.screenshot();
  // Where the picture lies on the card, before its layer is taken away.
  const place = await card.evaluate((el) => {
    const own = el.getBoundingClientRect();
    const rel = (part) => {
      const box = part.getBoundingClientRect();
      return { left: box.left - own.left, right: box.right - own.left, top: box.top - own.top, bottom: box.bottom - own.top };
    };
    const left = [...el.querySelectorAll(".habitats > *, .number")].map(rel);
    const right = [...el.querySelectorAll(".VP img, .size, .egg-icon")].map(rel);
    return {
      picture: rel(el.querySelector("img.silhouette")),
      band: rel(el.querySelector(".middle-container")),
      afterLeft: Math.max(...left.map((b) => b.right)),
      beforeRight: Math.min(...right.map((b) => b.left)),
    };
  });
  await card.locator(".silhouette-layer").evaluate((layer) => layer.remove());
  const without = await card.screenshot();
  // Compared in the page, on a canvas, pixel by pixel over the whole card.
  const change = await page.evaluate(
    async ([a, b, box]) => {
      const pixels = async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const canvas = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height });
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        return { data: ctx.getImageData(0, 0, img.width, img.height).data, width: img.width, height: img.height };
      };
      const [withShape, plain] = [await pixels(a), await pixels(b)];
      const { width, height } = plain;
      const out = { width, height, changed: 0, lighter: 0, outsideThePicture: 0, dark: 0, left: Infinity, right: -1, top: Infinity, bottom: -1 };
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const diff = [0, 1, 2].map((c) => withShape.data[i + c] - plain.data[i + c]);
          if (diff.every((d) => d === 0)) continue;
          out.changed++;
          if (diff.some((d) => d > 0)) out.lighter++;
          if (x < Math.floor(box.left) || x >= Math.ceil(box.right) || y < Math.floor(box.top) || y >= Math.ceil(box.bottom)) out.outsideThePicture++;
          // Darker by more than a trace: the shape itself, with its soft edge.
          if (diff.some((d) => d < -8)) {
            out.dark++;
            out.left = Math.min(out.left, x);
            out.right = Math.max(out.right, x);
            out.top = Math.min(out.top, y);
            out.bottom = Math.max(out.bottom, y);
          }
        }
      }
      return out;
    },
    [shown.toString("base64"), without.toString("base64"), place.picture]
  );
  // The grey shape darkens a good part of the card's middle, and outside
  // the picture's box not one pixel of the card differs.
  expect(change.dark / (change.width * change.height)).toBeGreaterThan(0.01);
  expect(change.outsideThePicture).toBe(0);
  // Nothing gets lighter: without the blending the picture would be a white
  // box, lighter than the paper all over. (The layer's copy of the paper is
  // not always drawn bit for bit like the card's own: at some sizes a row
  // of pixels or a few along the paper's torn edge are a shade off.)
  const box = (place.picture.right - place.picture.left) * (place.picture.bottom - place.picture.top);
  expect(change.lighter / box).toBeLessThan(0.01);
  // The shape stays between the two columns, in the middle band.
  expect(change.left).toBeGreaterThanOrEqual(place.afterLeft);
  expect(change.right).toBeLessThanOrEqual(place.beforeRight);
  expect(change.top).toBeGreaterThanOrEqual(place.band.top);
  expect(change.bottom).toBeLessThanOrEqual(place.band.bottom);
});

test("a dragon without a silhouette is shown as before, without picture and without ⓘ", async ({ page }) => {
  test.skip(!WITHOUT, "every dragon has a silhouette");
  const asked = [];
  page.on("request", (request) => request.url().includes("/silhouettes/") && asked.push(request.url()));
  await open(page, `./?find=${encodeURIComponent(WITHOUT.name)}`);
  await expect(page.locator(".card-slot")).toHaveCount(1);
  await expect(page.locator(".upper-container")).toHaveText(WITHOUT.name.toUpperCase());
  await pageAtRest(page);
  await expect(page.locator("img.silhouette")).toHaveCount(0);
  await expect(infos(page)).toHaveCount(0);
  expect(asked).toEqual([]);
  expectHealthyPage(page);
});

test("260 of the 263 dragons have a silhouette: the three without one ask for nothing, and the credits say the count", async ({ page }) => {
  // Cards 84, 150 and 180, by their ids.
  const none = [83, 149, 179].map((id) => CARDS.find((card) => card.id === id));
  expect(IDS.length).toBe(260);
  expect(DRAGONS.length).toBe(263);
  expect(DRAGONS.filter((card) => !IDS.includes(card.id))).toEqual(none);
  const asked = [];
  page.on("request", (request) => request.url().includes("/silhouettes/") && asked.push(request.url()));
  await open(page, `./?find=${encodeURIComponent(none[0].name)}`);
  for (const card of none) {
    await only(page, card);
    await expect(page.locator(".silhouette-layer")).toHaveCount(0);
    await expect(page.locator("img.silhouette")).toHaveCount(0);
    await expect(infos(page)).toHaveCount(0);
  }
  expect(asked).toEqual([]);

  // The credits of all, opened from a card that has a shape.
  await only(page, WITH);
  await expect(infoOf(page, WITH)).toHaveCount(1);
  await infoOf(page, WITH).click();
  await expect(panel(page)).toBeVisible();
  await expect(allCredits(page)).toHaveCount(1);
  await allCredits(page).click();
  await expect(credits(page).getByRole("heading")).toHaveText("Silhouette credits (260)");
  await expect(credits(page)).toContainText("260 of the 263 dragon cards have a silhouette; the other 3 have none yet.");
  expectHealthyPage(page);
});

// A picture is a file of its own, asked for when its card comes near. When
// it does not arrive the browser would draw its broken-picture box in the
// middle of the card; instead the card is shown as one without a silhouette.
for (const [how, answer] of [
  ["its request fails", (route) => route.abort()],
  ["it is not there (404)", (route) => route.fulfill({ status: 404, contentType: "text/plain", body: "Not found" })],
]) {
  test(`a picture that does not arrive leaves no box on the card and no ⓘ: ${how}`, async ({ page }) => {
    const asked = [];
    await page.route("**/silhouettes/*.webp", (route) => {
      asked.push(route.request().url());
      return answer(route);
    });
    await open(page);
    await only(page, WITH);
    // The picture was asked for, did not come, and nothing of it is left.
    await expect.poll(() => asked.some((address) => idOf(address) === WITH.id)).toBe(true);
    await expect(page.locator(".dragon-card")).toHaveCount(1);
    await expect(page.locator(".silhouette-layer")).toHaveCount(0);
    await expect(page.locator("img.silhouette")).toHaveCount(0);
    await expect(infos(page)).toHaveCount(0);
    // No picture on the page is a broken one.
    expect(await page.evaluate(() => [...document.images].filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.src))).toEqual([]);
  });
}

test("pictures that fail while the connection is gone are tried again when it is back", async ({ page, context }) => {
  const listed = DRAGONS.filter((card) => IDS.includes(card.id)).map((card) => card.name.toUpperCase());
  // How the dragon cards on the page stand: with a layer, without one though
  // listed, and with a broken picture.
  const state = () =>
    page.evaluate((names) => {
      const cards = [...document.querySelectorAll(".dragon-card")].filter((card) => names.includes(card.querySelector(".upper-container").textContent));
      const pictures = cards.map((card) => card.querySelector("img.silhouette"));
      return {
        listed: cards.length,
        withoutLayer: pictures.filter((img) => !img).length,
        broken: pictures.filter((img) => img && img.complete && img.naturalWidth === 0).length,
        loaded: pictures.filter((img) => img && img.complete && img.naturalWidth === 450).length,
      };
    }, listed);
  await open(page);
  await pageAtRest(page);
  expect((await state()).withoutLayer).toBe(0);

  // The connection goes, and the visitor reads on: more of the list, whose
  // pictures cannot be fetched.
  await context.setOffline(true);
  for (let step = 0; step < 6; step++) {
    await page.evaluate(() => window.scrollBy(0, window.innerHeight));
    await page.waitForTimeout(150);
  }
  await expect.poll(async () => (await state()).withoutLayer).toBeGreaterThan(0);
  await expect.poll(async () => (await state()).broken).toBe(0);
  // Their cards have no ⓘ either: as many ⓘ as layers.
  expect(await infos(page).count()).toBe(await page.locator(".silhouette-layer").count());

  // The connection is back: every listed dragon has its layer again, and
  // the pictures near the window load.
  const before = await state();
  await context.setOffline(false);
  await expect.poll(async () => (await state()).withoutLayer).toBe(0);
  await expect.poll(async () => (await state()).loaded).toBeGreaterThan(before.loaded);
  expect((await state()).broken).toBe(0);
  expect(await infos(page).count()).toBe(await page.locator(".silhouette-layer").count());
});

// A credit can be open while its picture is still on its way. When the
// picture then fails, the ⓘ and what it opened go with it. They must not
// come back open by themselves when the pictures are tried again: the
// panel would stand at a corner of the window, away from its card, with
// the page's scroll locked under it.
for (const which of ["panel", "credits of all"]) {
  test(`a credit that was open when its picture failed stays shut when the picture is back: the ${which}`, async ({ page }) => {
    let pictures = "held";
    const held = [];
    await page.route("**/silhouettes/*.webp", (route) => {
      if (pictures === "held") return held.push(route);
      return pictures === "failing" ? route.abort() : route.continue();
    });
    await open(page);
    // One dragon alone; its picture has been asked for and is not there yet.
    await searchBox(page).fill(WITH.name);
    await expect(page.locator(".card-slot")).toHaveCount(1);
    await expect.poll(() => held.some((route) => idOf(route.request().url()) === WITH.id)).toBe(true);
    await infos(page).click();
    await expect(panel(page)).toBeVisible();
    if (which === "credits of all") {
      await allCredits(page).click();
      await expect(credits(page)).toBeVisible();
    }

    // The picture fails: the ⓘ goes, and what it opened with it.
    pictures = "failing";
    await Promise.all(held.map((route) => route.abort().catch(() => {})));
    await expect(infos(page)).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // The connection is back and the picture arrives. The ⓘ is there again,
    // and nothing is open that nobody pressed.
    pictures = "arriving";
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect(infos(page)).toHaveCount(1);
    await expect(page.locator("img.silhouette")).toHaveJSProperty("naturalWidth", 450);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
    // A press opens the panel as before.
    await infos(page).click();
    await expect(panel(page)).toBeVisible();
  });
}

test("where nested style rules are not read the picture is not drawn at all", async ({ page }) => {
  await open(page);
  await only(page, WITH);
  await expect(page.locator("img.silhouette")).toBeVisible();
  // What a browser without nested rules makes of the stylesheet: the rules
  // inside the dragon card's rule are dropped. The picture would then stand
  // in the card at its own 450x685.
  const dropped = await page.evaluate(() => {
    const selectors = [];
    for (const sheet of document.styleSheets) {
      for (const rule of sheet.cssRules) {
        if (rule.selectorText !== ".dragon-card" || !rule.cssRules) continue;
        while (rule.cssRules.length) {
          selectors.push(rule.cssRules[0].selectorText || rule.cssRules[0].cssText);
          rule.deleteRule(0);
        }
      }
    }
    return selectors;
  });
  // The rules that place the layer and the picture were among them.
  expect(dropped.filter((selector) => /\.silhouette-layer\b/.test(selector)).length, dropped.join(" | ")).toBeGreaterThan(0);
  expect(dropped.filter((selector) => /\.silhouette(?![\w-])/.test(selector)).length, dropped.join(" | ")).toBeGreaterThan(0);
  await expect(page.locator("img.silhouette")).toBeHidden();
  expect(await page.locator(".silhouette-layer").evaluate((layer) => getComputedStyle(layer).display)).toBe("none");
});

test("the keyboard reaches the ⓘ, its panel closes on Escape and the focus returns", async ({ page }) => {
  await open(page);
  await only(page, WITH);
  const info = infoOf(page, WITH);
  // It is a button, named after its card.
  await expect(page.getByRole("button", { name: `Silhouette credit for ${WITH.name}`, exact: true })).toHaveCount(1);
  await searchBox(page).focus();
  for (let i = 0; i < 40 && !(await info.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  await expect(info).toBeFocused();
  const ring = await info.evaluate((el) => {
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
  });
  expect(ring.style).not.toBe("none");
  expect(ring.width).toBeGreaterThanOrEqual(2);
  await expect(info).toHaveAttribute("aria-expanded", "false");

  // Enter opens the panel with the credit.
  await page.keyboard.press("Enter");
  await expect(panel(page)).toBeVisible();
  await expect(info).toHaveAttribute("aria-expanded", "true");
  await expect(panel(page)).toContainText(HOW);
  await expect(panel(page)).toContainText("The card's own art is not shown.");
  await expect(panel(page)).toContainText("The note at the foot of the page says whose the game and its art are.");
  await expect(panel(page)).not.toContainText("Stonemaier");

  // Escape closes it and the focus is back on the ⓘ.
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(info).toBeFocused();

  // Space opens it again; Tab goes to the link to all credits, Enter opens them.
  await page.keyboard.press("Space");
  await expect(panel(page)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(allCredits(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(credits(page)).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await expect(credits(page).getByRole("heading")).toHaveText(`Silhouette credits (${IDS.length})`);
  await expect(credits(page)).toContainText(HOW);
  await expect(credits(page)).toContainText("The cards' own art is not shown, and no part of it is in the shapes.");
  await expect(credits(page)).toContainText("The note at the foot of the page, after the last card, says whose the game and its art are.");
  await expect(credits(page)).toContainText(`${IDS.length} of the ${DRAGONS.length} dragon cards have a silhouette`);
  await expect(credits(page)).not.toContainText("Stonemaier");

  // Escape closes the credits, and the focus is on the ⓘ once more.
  await page.keyboard.press("Escape");
  await expect(credits(page)).toHaveCount(0);
  await expect(info).toBeFocused();
  expectHealthyPage(page);
});

test("in another language the credit says every text in it, with the names and numbers put in", async ({ page }) => {
  // A made-up language that lives in the tests only (e2e/made-up-language.mjs):
  // English in wide letters. The cards keep their English names here.
  await speak(page, { file: languageFile() });
  await page.goto(`./?lang=${CODE}&find=${encodeURIComponent(WITH.name)}`);
  await expect(page.locator("html")).toHaveAttribute("lang", CODE);
  await expect(page.locator(".card-slot")).toHaveCount(1);
  const said = (text, values = {}) => madeUp(text).replace(/\{(\w+)\}/g, (whole, name) => String(values[name] ?? whole));

  // The ⓘ and its panel are named with the card's own name.
  const name = said("Silhouette credit for {name}", { name: WITH.name });
  await expect(infos(page)).toHaveAccessibleName(name);
  await infos(page).click();
  const panelInIt = page.getByRole("dialog", { name, exact: true });
  await expect(panelInIt.locator("p")).toHaveText([
    said(`The grey shape is a silhouette of this card's dragon: its outline, ${HOW}, and softened at the edges.`),
    said("The card's own art is not shown. The note at the foot of the page says whose the game and its art are."),
  ]);

  // The credits of all: the sister site's name stays as it is written.
  await page.getByRole("button", { name: said("Silhouette credits"), exact: true }).click();
  const list = page.getByRole("dialog", { name: said("Silhouette credits ({count})", { count: IDS.length }), exact: true });
  await expect(list.locator(".silhouette-credits p")).toHaveText([
    said(
      `The grey shapes on the dragon cards are silhouettes made for this site. Each one is the outline of the dragon on its card, ${HOW}, and softened at the edges as the bird silhouettes on {site} are.`,
      { site: "Wingsearch" }
    ),
    said(
      "The cards' own art is not shown, and no part of it is in the shapes. The note at the foot of the page, after the last card, says whose the game and its art are. The publisher's files of the art are not part of this site."
    ),
    said("{shown} of the {dragons} dragon cards have a silhouette; the other {count} have none yet.", {
      shown: IDS.length,
      dragons: DRAGONS.length,
      count: DRAGONS.length - IDS.length,
    }),
  ]);
  await expect(list.getByRole("button", { name: said("Close"), exact: true })).toBeVisible();
  expectHealthyPage(page);
});

test("the note that the credit points to stands in the footer", async ({ page }) => {
  await open(page);
  await only(page, WITH);
  await expect(footer(page)).toContainText("its card names, text and art belong to");
});

test("Back closes an open panel along with the last change", async ({ page }) => {
  await open(page);
  await searchBox(page).fill(WITH.name);
  await expect(page.locator(".card-slot")).toHaveCount(1);
  await infoOf(page, WITH).click();
  await expect(panel(page)).toBeVisible();
  await page.goBack();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.locator(".card-slot")).toHaveCount(30);
});

// WCAG relative luminance and contrast ratio.
const luminance = ([r, g, b]) => {
  const c = [r, g, b].map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const rgba = (colour) => {
  const [r, g, b, a = 1] = colour.match(/[\d.]+/g).map(Number);
  return { rgb: [r, g, b], opaque: a === 1 };
};

test("the credit's words and the ⓘ keep their contrast", async ({ page }) => {
  await open(page);
  await only(page, WITH);
  const info = infoOf(page, WITH);
  // The ⓘ: its glyph against the white disc under it.
  const glyph = await info.evaluate((el) => ({
    colour: getComputedStyle(el).color,
    ground: getComputedStyle(el, "::before").backgroundColor,
  }));
  expect(rgba(glyph.ground).opaque).toBe(true);
  const glyphRatio = contrast(rgba(glyph.colour).rgb, rgba(glyph.ground).rgb);
  expect(glyphRatio).toBeGreaterThanOrEqual(3);

  // The words, read by the suite's own check of contrast (e2e/contrast.mjs):
  // 4.5:1, or 3:1 for large text. The panel has two sentences and the link
  // to the credits of all.
  await info.click();
  await expect(panel(page)).toBeVisible();
  const inPanel = await expectReadable(panel(page), "the panel of the ⓘ");
  expect(inPanel.length).toBe(3);
  // The credits of all: the title and three paragraphs.
  await allCredits(page).click();
  await expect(credits(page)).toBeVisible();
  const inCredits = await expectReadable(credits(page), "the credits of all silhouettes");
  expect(inCredits.length).toBe(4);
  const words = [...inPanel, ...inCredits];
  expect(Math.min(...words.map((row) => row.size))).toBeGreaterThanOrEqual(15);
  test.info().annotations.push({
    type: "lowest contrast",
    description: `glyph ${glyphRatio.toFixed(2)}, words ${Math.min(...words.map((row) => row.ratio))}`,
  });
});

/** Waits until a panel has stopped growing: it opens with a short movement. */
async function still(locator) {
  let last = "";
  await expect
    .poll(async () => {
      const now = JSON.stringify(await locator.boundingBox());
      const same = now === last;
      last = now;
      return same;
    }, { intervals: [150] })
    .toBe(true);
}

const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** What lies on top at a point of the window: the nearest button, as its name or class. */
const buttonAt = (page, x, y) =>
  page.evaluate(([px, py]) => {
    const top = document.elementFromPoint(px, py);
    const button = top?.closest("button");
    return button ? button.getAttribute("aria-label") || button.textContent : `${top?.tagName} ${top?.className}`;
  }, [x, y]);

// On a first visit the analytics question is on the page. Every control this
// adds is tried in that state: at the two window sizes of the suite, at a
// width between them, and on a wide window that is used with a finger (the
// last two in the desktop run only).
const FIRST_VISITS = [
  { name: "" },
  { name: " at 960 px", width: 960, height: 800 },
  { name: " at 1024 px with a finger", width: 1024, height: 768, touch: true },
];
for (const visit of FIRST_VISITS) test.describe(() => {
  if (visit.touch) test.use({ hasTouch: true });
  test(`on a first visit every ⓘ, the panel's link and the credits' close button take a press at their middle${visit.name}`, async ({ page }, testInfo) => {
    test.skip(Boolean(visit.width) && testInfo.project.name !== "desktop", "the other windows are tried once");
    if (visit.width) await page.setViewportSize({ width: visit.width, height: visit.height });
    await open(page);
    const question = page.locator(".consent-banner");
    await expect(question).toBeVisible();
    await pageAtRest(page);

    // A finger gets the larger press area: on a narrow window, and wherever
    // the browser says the pointer is coarse.
    const coarse = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
    if (visit.touch) expect(coarse).toBe(true);
    const narrow = coarse || page.viewportSize().width < 700;
    const count = await infos(page).count();
    expect(count).toBeGreaterThan(20);
    for (let i = 0; i < count; i++) {
      const info = infos(page).nth(i);
      await info.scrollIntoViewIfNeeded();
      const name = await info.getAttribute("aria-label");
      const box = await info.boundingBox();
      // The ⓘ itself, at its middle.
      expect(await buttonAt(page, box.x + box.width / 2, box.y + box.height / 2), name).toBe(name);
      // What takes the press: 44px by 44px for a finger, 24px by 24px else.
      const target = await info.evaluate((el) => {
        const after = getComputedStyle(el, "::after");
        const own = el.getBoundingClientRect();
        return {
          x: own.x + parseFloat(after.left),
          y: own.y + parseFloat(after.top),
          width: parseFloat(after.width),
          height: parseFloat(after.height),
        };
      });
      expect(target.width, name).toBeGreaterThanOrEqual(narrow ? 44 : 24);
      expect(target.height, name).toBeGreaterThanOrEqual(narrow ? 44 : 24);
      for (const [fx, fy] of [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) {
        const x = target.x + fx * target.width;
        const y = target.y + fy * target.height;
        expect(await buttonAt(page, x, y), `${name} at ${fx}, ${fy} of its target`).toBe(name);
      }
      // The question does not lie over it, and it does not stick out of the window.
      expect(overlaps(await question.boundingBox(), box), name).toBe(false);
      expect(box.x, name).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, name).toBeLessThanOrEqual(page.viewportSize().width);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);

    // The first ⓘ opens its panel; the link in it and the close button of
    // the credits take a press at their middle too.
    await page.evaluate(() => window.scrollTo(0, 0));
    await infos(page).first().click();
    await expect(panel(page)).toBeVisible();
    await still(panel(page));
    await expect.poll(async () => {
      const box = await allCredits(page).boundingBox();
      return buttonAt(page, box.x + box.width / 2, box.y + box.height / 2);
    }).toBe("Silhouette credits");
    const link = await allCredits(page).boundingBox();
    expect(link.height).toBeGreaterThanOrEqual(narrow ? 44 : 24);
    const sheet = await panel(page).boundingBox();
    expect(sheet.x).toBeGreaterThanOrEqual(0);
    expect(sheet.x + sheet.width).toBeLessThanOrEqual(page.viewportSize().width);
    await allCredits(page).click();
    await expect(credits(page)).toBeVisible();
    await still(credits(page));
    const close = credits(page).getByRole("button", { name: "Close" });
    await expect.poll(async () => {
      const box = await close.boundingBox();
      return buttonAt(page, box.x + box.width / 2, box.y + box.height / 2);
    }).toBe("Close");
    await close.click();
    await expect(credits(page)).toHaveCount(0);
    // The question is still there, unanswered.
    await expect(question).toBeVisible();
    expectHealthyPage(page);
  });
});

test("on the narrowest window with two cards in a row no ⓘ meets the rulings marker beside it", async ({ page }) => {
  // Two cards stand in a row from 323px of width; there the gap between
  // them is at its smallest. Every card of this list has a rulings marker.
  await page.setViewportSize({ width: 323, height: 700 });
  await open(page, "./?rulings=on");
  await pageAtRest(page);
  const found = await page.evaluate(() => {
    const rect = (el) => {
      const box = el.getBoundingClientRect();
      return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
    };
    const markers = [...document.querySelectorAll(".rulings-badge")].map(rect);
    const columns = new Set([...document.querySelectorAll(".card-slot")].map((slot) => Math.round(slot.getBoundingClientRect().left))).size;
    const meetings = [];
    let nearest = Infinity;
    for (const info of document.querySelectorAll(".silhouette-info")) {
      const own = rect(info);
      const after = getComputedStyle(info, "::after");
      const press = { left: own.left + parseFloat(after.left), top: own.top + parseFloat(after.top) };
      press.right = press.left + parseFloat(after.width);
      press.bottom = press.top + parseFloat(after.height);
      for (const marker of markers) {
        for (const area of [own, press]) {
          const inRow = area.top < marker.bottom && marker.top < area.bottom;
          if (inRow && area.left < marker.right && marker.left < area.right) meetings.push(info.getAttribute("aria-label"));
          if (inRow && marker.left < area.left) nearest = Math.min(nearest, area.left - marker.right);
        }
      }
    }
    return { columns, infos: document.querySelectorAll(".silhouette-info").length, markers: markers.length, meetings, nearest };
  });
  expect(found.columns).toBe(2);
  expect(found.infos).toBeGreaterThan(10);
  expect(found.markers).toBeGreaterThan(10);
  expect(found.meetings).toEqual([]);
  expect(found.nearest).toBeGreaterThan(0);
});

test("on paper the ⓘ is left out and the silhouette stays", async ({ page }) => {
  await open(page);
  await page.emulateMedia({ media: "print" });
  await expect(infos(page).first()).toBeHidden();
  await expect(page.locator("img.silhouette").first()).toBeVisible();
});
