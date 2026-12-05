// What e2e/count.spec.mjs needs to know of this site. The spec is the same
// in wyrmsearch, finsearch and expeditions; this file is each site's own.
import { openFilters } from "./fixtures.mjs";
import { VIEW_PARAMS } from "../src/search/address.mjs";

export default {
  /**
   * An address of this site with `word` in every place a visitor's own words
   * or choices can stand: the search text and every other parameter of the
   * view (`VIEW_PARAMS`: the filters, the sorting, "Has rulings", the
   * language), a parameter that is not the site's, the name the search text
   * had at first (`q`, which the sister sites gave it too), and the fragment.
   */
  addressWith: (word) => `./?${[...VIEW_PARAMS, "utm_source", "q"].map((name) => `${name}=${word}`).join("&")}#${word}`,

  // A parameter of the view whose list is short, so the footer is on the page.
  short: "kind=guild",

  /** The site's own filters, one switched once: an expansion in the panel. */
  useFilters: async (page) => {
    await openFilters(page);
    await page.locator("#panel1-content").getByRole("button", { name: /^Base Game/ }).click();
  },

  /**
   * The controls beside the question on a first visit, the count chips aside:
   * the panel's arrow above it and the "Has rulings" switch under it.
   */
  nearTheQuestion: (page) => [
    page.locator("#panel1-header").getByTestId("ExpandMoreIcon"),
    page.locator(".rulings-filter label"),
  ],
};
