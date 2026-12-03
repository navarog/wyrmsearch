// The view (search text, filters, sorting, "Has rulings") <-> the address
// bar's query string. Pure functions with no React, so `npm run test:data`
// can test them in Node. The same idea as finsearch's src/search/filters.mjs.
//
// Each filter of the panel is a group of values that can each be switched on
// or off. Only what differs from the default is written: a group is listed
// by its switched-on values (an empty value means none), so
// `?kind=dragon&personality=shy&sort=vp&order=desc` is a full, shareable
// view and the plain address stays plain. Anything unknown is ignored.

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
});

const isDefault = (group, selection) =>
  Object.keys(group.values).every((value) => !!selection?.[value] === group.on);

export const toSearchParams = (query) => {
  const params = new URLSearchParams();
  if (query.text) params.set("q", query.text);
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
  // URLSearchParams writes "," as "%2C". A comma may stand as it is in a query
  // string and reads back the same, so keep `kind=dragon,cave` readable.
  return params.toString().replace(/%2C/g, ",");
};

export const fromSearchParams = (search) => {
  const params = new URLSearchParams(search);
  const query = defaultQuery();
  query.text = params.get("q") || "";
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
  return query;
};

// Two views that differ only in the search text. Typing in the search box
// changes the address without adding a Back step for every letter.
export const sameButText = (a, b) =>
  toSearchParams({ ...a, text: "" }) === toSearchParams({ ...b, text: "" });
