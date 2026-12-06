// Checks what the address keeps and what Google Analytics is told of it:
// parameters that are not the view's stay as they came, the old name of the
// search text (`q`) is read and never written, no parameter the site writes
// has a name that Google's tag reads as a search, and the address given to
// the tag is the one without the view. src/search/address.mjs; run with
// `npm run test:data`. The writing and reading of the view itself is in
// test/address.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GROUPS,
  SORTS,
  VIEW_PARAMS,
  addressWithoutView,
  defaultQuery,
  fromSearchParams,
  holdsOldName,
  toSearchParams,
  withView,
  withoutView,
} from "../src/search/address.mjs";

// A view with everything changed from its default, so that every parameter
// the site can write is written.
const everythingChanged = () => {
  const query = { ...defaultQuery(), text: "cache", sortBy: SORTS[1], sortOrder: "desc", rulings: true, language: "de" };
  for (const g of GROUPS) {
    const first = Object.keys(g.values)[0];
    query[g.key][first] = !g.on;
  }
  return query;
};

// Each parameter of the view alone, changed from its default.
const eachAlone = () => [
  { ...defaultQuery(), text: "tuck [Egg] & 50%" },
  ...GROUPS.flatMap((g) =>
    Object.keys(g.values).map((value) => {
      const query = defaultQuery();
      query[g.key][value] = !g.on;
      return query;
    })
  ),
  ...SORTS.slice(1).map((sortBy) => ({ ...defaultQuery(), sortBy })),
  { ...defaultQuery(), sortOrder: "desc" },
  { ...defaultQuery(), rulings: true },
  { ...defaultQuery(), language: "de" },
];

test("the parameters of the view are the ones the site writes, in that order", () => {
  assert.deepEqual(VIEW_PARAMS, ["find", "kind", "personality", "size", "cost", "ability", "cave", "expansion", "sort", "order", "rulings", "lang"]);
  assert.equal(new Set(VIEW_PARAMS).size, VIEW_PARAMS.length);
  assert.deepEqual([...new URLSearchParams(toSearchParams(everythingChanged())).keys()], VIEW_PARAMS);
});

// Google's tag does not wait to be told the address for this: when it starts
// it looks in the address bar for these names and sends the value it finds
// to Google Analytics as a search term. That is "Site search" in the
// property's Enhanced measurement, with Google's own list of names. It was
// on for this site until December 2026 and can be switched on again. A
// parameter of the view with one of these names would hand the view to
// Google.
const READ_BY_GOOGLE_AS_A_SEARCH = ["q", "s", "search", "query", "keyword"];

test("no parameter the site writes has a name that Google's tag reads from the address as a search", () => {
  for (const name of VIEW_PARAMS) assert.ok(!READ_BY_GOOGLE_AS_A_SEARCH.includes(name.toLowerCase()), name);
  for (const query of [everythingChanged(), ...eachAlone()])
    for (const name of new URLSearchParams(toSearchParams(query)).keys())
      assert.ok(!READ_BY_GOOGLE_AS_A_SEARCH.includes(name), `${name} in ${toSearchParams(query)}`);
});

test("an old link with q opens the same search, and is written with find", () => {
  const old = fromSearchParams("?q=cache&kind=dragon&sort=vp");
  assert.deepEqual(old, fromSearchParams("?find=cache&kind=dragon&sort=vp"));
  assert.equal(old.text, "cache");
  assert.equal(toSearchParams(old), "find=cache&kind=dragon&sort=vp");
  assert.equal(withView("?q=cache&kind=dragon&sort=vp", old), "find=cache&kind=dragon&sort=vp");
  // Whatever the text holds.
  for (const text of ["tuck [Egg] & 50%", "a+b = c", "#7?x=1&kind=cave", "jalapeño ☃", " two  spaces "]) {
    const search = `?${new URLSearchParams({ q: text })}`;
    assert.equal(fromSearchParams(search).text, text, search);
    assert.equal(withView(search, fromSearchParams(search)), toSearchParams({ ...defaultQuery(), text }), search);
  }
});

test("with both names in the address, find is the search and q is dropped", () => {
  assert.equal(fromSearchParams("?find=cache&q=egg").text, "cache");
  assert.equal(fromSearchParams("?q=egg&find=cache").text, "cache");
  // Also an empty find: the search box was cleared after the link was made.
  assert.equal(fromSearchParams("?find=&q=egg").text, "");
  for (const search of ["?find=cache&q=egg", "?q=egg&find=cache", "?q=egg&utm_source=bgg&find=cache&q=milk"])
    assert.ok(!holdsOldName(`?${withView(search, fromSearchParams(search))}`), search);
  assert.equal(withView("?q=egg&find=cache", fromSearchParams("?q=egg&find=cache")), "find=cache");
  assert.equal(withView("?find=&q=egg", fromSearchParams("?find=&q=egg")), "");
});

test("an address the site writes never holds q, whatever it was opened with", () => {
  for (const search of ["?q=cache", "?q=", "?q", "?Q=cache&q=egg", "?%71=cache", "?utm_source=bgg&q=cache&q=egg&kind=dragon"]) {
    const written = withView(search, fromSearchParams(search));
    assert.ok(!holdsOldName(`?${written}`), `${search} -> ${written}`);
    assert.ok(!holdsOldName(`?${withoutView(search)}`), search);
  }
  assert.ok(holdsOldName("?q=cache"));
  assert.ok(holdsOldName("?kind=dragon&%71=cache")); // spelt with a percent code
  assert.ok(!holdsOldName("?find=cache&Q=x&query=y"));
  assert.ok(!holdsOldName(""));
});

test("parameters that are not the view's stay as they came, in front of the view", () => {
  const dragons = fromSearchParams("?kind=dragon");
  assert.equal(withView("?utm_source=bgg&utm_medium=forum", dragons), "utm_source=bgg&utm_medium=forum&kind=dragon");
  // Letter for letter: not decoded, not encoded again, not reordered.
  assert.equal(withView("?b=%7e+x&a&=&c=1=2", dragons), "b=%7e+x&a&=&c=1=2&kind=dragon");
  // What the address held of the view is replaced, wherever it stood.
  assert.equal(withView("?kind=cave&utm_source=bgg&find=old&sort=name&rulings=on", dragons), "utm_source=bgg&kind=dragon");
  assert.equal(withView("?utm_source=bgg&kind=cave", defaultQuery()), "utm_source=bgg");
  assert.equal(withView("", defaultQuery()), "");
  assert.equal(withView("?", dragons), "kind=dragon");
});

test("every parameter of the view is written and read back with other parameters around it", () => {
  const others = "utm_source=bgg&fbclid=A%2bB&x";
  for (const query of [everythingChanged(), ...eachAlone()]) {
    const view = toSearchParams(query);
    // Opened with the view in the middle of the others, or in front of them.
    for (const opened of [`?utm_source=bgg&${view}&fbclid=A%2bB&x`, `?${view}&${others}`]) {
      assert.deepEqual(fromSearchParams(opened), query, opened);
      assert.equal(withView(opened, fromSearchParams(opened)), `${others}&${view}`, opened);
      assert.equal(withoutView(opened), others, opened);
    }
    // Writing it again changes nothing.
    assert.equal(withView(`?${others}&${view}`, query), `${others}&${view}`);
    // And back to the default view: the others are all that is left.
    assert.equal(withView(`?${others}&${view}`, defaultQuery()), others);
  }
});

test("nothing of the view is left in an address without it, however it was spelt", () => {
  for (const [search, rest] of [
    ["", ""],
    ["?find=cache", ""],
    ["?q=cache", ""], // the old name goes with the view
    ["?find=cache&kind=dragon&personality=shy&size=small&cost=egg&ability=end-game&cave=golden&expansion=base&sort=vp&order=desc&rulings=on&lang=de", ""],
    ["?find=cache&find=egg&kind=&kind&rulings", ""], // repeated, empty, without a value
    ["?f%69nd=cache&k%69nd=dragon&%71=egg", ""], // spelt with percent codes: read as find, kind and q
    ["?utm_source=bgg&find=cache&fbclid=abc&kind=dragon&q=egg", "utm_source=bgg&fbclid=abc"],
    ["?FIND=cache&Q=cache&query=cache&kinds=dragon&sorted=name", "FIND=cache&Q=cache&query=cache&kinds=dragon&sorted=name"], // not the view's names
  ]) {
    assert.equal(withoutView(search), rest, search);
    // Whatever was removed is exactly what the view reads.
    assert.deepEqual(fromSearchParams(rest), defaultQuery(), search);
  }
});

test("Google Analytics is told the address its tag read before, without the view", () => {
  const at = (href) => addressWithoutView(new URL(href));
  const site = "https://navarog.github.io/wyrmsearch/";
  assert.equal(at(site), site);
  assert.equal(at(`${site}?find=cache&kind=dragon&sort=vp&order=desc&rulings=on&lang=de`), site);
  assert.equal(at(`${site}?utm_source=bgg&find=cache&kind=dragon`), `${site}?utm_source=bgg`);
  // An old link: the search text is not passed on under its old name either.
  assert.equal(at(`${site}?q=cache&kind=dragon`), site);
  assert.equal(at(`${site}?utm_source=bgg&q=cache`), `${site}?utm_source=bgg`);
  // A parameter that is not the view's is passed on as before, whatever its
  // name.
  assert.equal(at(`${site}?query=cache&kind=dragon`), `${site}?query=cache`);
  // Without the view the address is the one the tag builds by itself:
  // scheme, host name, path and query, no port and no fragment.
  assert.equal(at(`${site}?utm_source=bgg#top`), `${site}?utm_source=bgg`);
  assert.equal(at("http://127.0.0.1:4220/wyrmsearch/?kind=cave#x"), "http://127.0.0.1/wyrmsearch/");
});
