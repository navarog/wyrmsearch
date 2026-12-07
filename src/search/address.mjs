// The view (search text, filters, sorting, "Has rulings") <-> the address
// bar's query string. Pure functions with no React, so `npm run test:data`
// can test them in Node. The same idea as finsearch's src/search/filters.mjs.
//
// Each filter of the panel is a group of values that can each be switched on
// or off. Only what differs from the default is written: a group is listed
// by its switched-on values (an empty value means none), so
// `?kind=dragon&personality=shy&sort=vp&order=desc` is a full, shareable
// view and the plain address stays plain. An unknown value of one of these
// parameters is ignored; a parameter that is not the view's is left alone.
//
// The language is a parameter of the view too (`lang`), read and written by
// the rules in src/i18n/i18n.mjs: it is named only where the address would
// be read as another language without it, by this visitor. An address that
// names none is read in the visitor's own language (src/i18n/visitor.js).

import { ENGLISH, LANG_PARAM, languageCode, languageOf, languageToWrite } from "../i18n/i18n.mjs";

// The search text. Not `q`: with "Site search" on in the Analytics property
// (it was on for this site until December 2026 and can be switched on
// again), Google's tag looks in the address bar by itself for `q`, `s`,
// `search`, `query` and `keyword` when it starts, and sends what it finds
// there to Google Analytics as a search term. No parameter the site writes
// may have one of those names; test/address-guards.test.mjs checks it. See
// "View in the address" in CLAUDE.md.
const TEXT_PARAM = "find";

// The name the search text had at first, in early December 2026. Links with
// it have been shared, so an address that holds it and no `find` opens the
// same search. It is never written, and it is taken out of the address like
// a parameter of the view, so the address bar says `find` before Google's
// tag can read it.
const OLD_TEXT_PARAM = "q";

// Order matters: it is the order of the parameters in the address.
// `values` maps the name used in the query object to the one in the address.
export const GROUPS = [
  {
    key: "type",
    param: "kind",
    on: true,
    values: { Dragon: "dragon", Cave: "cave", Guild: "guild", Objective: "objective" },
  },
  {
    key: "personality",
    param: "personality",
    on: true,
    values: { Shy: "shy", Playful: "playful", Helpful: "helpful", Aggressive: "aggressive" },
  },
  {
    key: "size",
    param: "size",
    on: true,
    values: {
      Hatchling: "hatchling",
      Fledgling: "fledgling",
      Small: "small",
      Medium: "medium",
      Large: "large",
    },
  },
  {
    key: "resource",
    param: "cost",
    on: true,
    values: {
      Egg: "egg",
      Milk: "milk",
      Meat: "meat",
      Gold: "gold",
      Crystal: "crystal",
      Coin: "coin",
      NoResourceCost: "free",
      IgnoreCost: "ignore",
    },
  },
  {
    key: "abilityType",
    param: "ability",
    on: true,
    values: {
      WhenPlayed: "when-played",
      Adventurer: "adventurer",
      OncePerRound: "once-per-round",
      EndGame: "end-game",
    },
  },
  {
    // Off by default: a switched-on cave means "has this cave".
    key: "cave",
    param: "cave",
    on: false,
    values: {
      "Crimson Cavern": "crimson",
      "Golden Grotto": "golden",
      "Amethyst Abyss": "amethyst",
    },
  },
  {
    key: "expansion",
    param: "expansion",
    on: true,
    values: { base: "base", academy: "academy" },
  },
];

// The sortings the panel offers; the first is the default.
export const SORTS = ["number", "name", "vp"];

const RULINGS_ON = "on";

export const defaultQuery = () => ({
  text: "",
  ...Object.fromEntries(
    GROUPS.map((group) => [
      group.key,
      Object.fromEntries(Object.keys(group.values).map((value) => [value, group.on])),
    ])
  ),
  sortBy: "number",
  sortOrder: "asc",
  rulings: false,
  language: ENGLISH,
});

const isDefault = (group, selection) =>
  Object.keys(group.values).every((value) => !!selection?.[value] === group.on);

// Whom an address is written for when nobody says: a visitor whose own
// language is English, with nothing that has to be named.
const ANYBODY = { own: ENGLISH, keep: null };

/**
 * The view's parameters. `visitor` says whom the address is written for:
 * `own`, the language a plain address is shown in to this visitor, and
 * `keep`, a language that is named whatever the rule says (the one the
 * visitor picked while a pick cannot be kept in the browser, or the one
 * the address came with).
 */
export const toSearchParams = (query, visitor = ANYBODY) => {
  const params = new URLSearchParams();
  if (query.text) params.set(TEXT_PARAM, query.text);
  for (const group of GROUPS) {
    const selection = query[group.key];
    if (isDefault(group, selection)) continue;
    params.set(
      group.param,
      Object.entries(group.values)
        .filter(([value]) => selection[value])
        .map(([, name]) => name)
        .join(",")
    );
  }
  if (query.sortBy && query.sortBy !== SORTS[0] && SORTS.includes(query.sortBy))
    params.set("sort", query.sortBy);
  if (query.sortOrder === "desc") params.set("order", "desc");
  if (query.rulings) params.set("rulings", RULINGS_ON);
  const shown = query.language || ENGLISH;
  const language = visitor.keep === shown ? shown : languageToWrite(shown, !!query.text, visitor.own);
  if (language) params.set(LANG_PARAM, language);
  // URLSearchParams writes "," as "%2C". A comma may stand as it is in a query
  // string and reads back the same, so keep `kind=dragon,cave` readable.
  return params.toString().replace(/%2C/g, ",");
};

/** The view an address holds; `own` is the visitor's own language, which
 * an address that names none and holds no search text is shown in. */
export const fromSearchParams = (search, own = ENGLISH) => {
  const params = new URLSearchParams(search);
  const query = defaultQuery();
  query.text = (params.has(TEXT_PARAM) ? params.get(TEXT_PARAM) : params.get(OLD_TEXT_PARAM)) || "";
  for (const group of GROUPS) {
    if (!params.has(group.param)) continue;
    const raw = params.get(group.param).trim().toLowerCase();
    const listed = raw ? raw.split(",").map((name) => name.trim()) : [];
    const known = Object.entries(group.values).filter(([, name]) => listed.includes(name));
    // A value that names nothing we know (a typo, an old link) is ignored
    // rather than read as "none", which would empty the list.
    if (listed.length && !known.length) continue;
    query[group.key] = Object.fromEntries(
      Object.entries(group.values).map(([value, name]) => [value, listed.includes(name)])
    );
  }
  const sortBy = params.get("sort");
  if (SORTS.includes(sortBy)) query.sortBy = sortBy;
  if (params.get("order") === "desc") query.sortOrder = "desc";
  if (params.get("rulings") === RULINGS_ON) query.rulings = true;
  query.language = languageOf(params.get(LANG_PARAM), !!query.text, own);
  return query;
};

// Two views that differ only in the search text. Typing in the search box
// changes the address without adding a Back step for every letter.
export const sameButText = (a, b) =>
  toSearchParams({ ...a, text: "" }) === toSearchParams({ ...b, text: "" });

// The parameters the view owns, in the order they are written. Any other
// parameter of the address (a campaign tag, say) is not the site's to
// change: it stays as it came, in front of the view.
export const VIEW_PARAMS = [TEXT_PARAM, ...GROUPS.map((group) => group.param), "sort", "order", "rulings", LANG_PARAM];

// Read the way fromSearchParams reads it, so `f%69nd=…` counts as `find`
// here too. The old name of the search text goes with the view.
// (The "&" in front keeps URLSearchParams from dropping a leading "?".)
const isViewParam = (part) =>
  [...VIEW_PARAMS, OLD_TEXT_PARAM].includes([...new URLSearchParams(`&${part}`).keys()][0]);

/** `search` without the view's parameters; the rest letter for letter. */
export const withoutView = (search) =>
  search
    .replace(/^\?/, "")
    .split("&")
    .filter((part) => !isViewParam(part))
    .join("&");

/** The query string for `query`: what else `search` holds, then the view,
 * written for `visitor` (see toSearchParams). */
export const withView = (search, query, visitor) =>
  [withoutView(search), toSearchParams(query, visitor)].filter(Boolean).join("&");

/** The language `search` names, as a code, or null when it names none. */
export const languageNamed = (search) => languageCode(new URLSearchParams(search).get(LANG_PARAM));

/** Whether `search` names the search text the old way (see OLD_TEXT_PARAM). */
export const holdsOldName = (search) => new URLSearchParams(search).has(OLD_TEXT_PARAM);

/**
 * The page's address as Google Analytics is told it (App.js): `location`
 * without the view's parameters, put together the way Google's tag does it
 * when it is told nothing (scheme, host name, path and query; no port and
 * no fragment). So the tag is told what it read by itself before the view
 * was kept in the address.
 */
export const addressWithoutView = ({ protocol, hostname, pathname, search }) => {
  const rest = withoutView(search);
  return `${protocol}//${hostname}${pathname}${rest ? `?${rest}` : ""}`;
};
