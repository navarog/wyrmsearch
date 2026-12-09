// Fits a dragon's ability to its place on the card.
//
// The place of the ability is the card's lower part: its share of the
// card's height, under the torn line and the personality's band, which are
// printed in the card's paper. An ability that is taller than the place
// makes it grow up the card, and its first rows then lie on the band's word
// and along the line. The English words were set to the place. The words a
// language gives can be a row or two longer.
//
// So a card that shows a language's words tries the steps its style sheet
// has for an ability that is too tall (DragonCard.css; Printings.css for a
// card with two printings), one after the other, and stops at the first at
// which the place is no taller than its share: no more is given up than it
// takes. The style sheets say what each step gives up, and how many there
// are (`--fit-steps`); this file only measures. When the last step is not
// enough, the place grows as it did before.
//
// The fit is made again when the card's width changes (every length on a
// card follows its width, but a browser sets letters on whole pixels, so a
// row that fits at one width can be too long a pixel further on), when a
// font has arrived, and when a symbol of the ability has arrived. Until its
// file is there, a symbol's box is narrower than the symbol: the words
// beside it have a wider column and fewer rows, and a place that was
// measured then is too short. A dragon that is found by its name on an open
// page is drawn before the files of the symbols no card before it used.
import { useLayoutEffect, useRef } from "react";

/** The attribute the place carries while a step is on: the step's number. */
export const STEP = "data-fit";

// A place this much taller than its share is left as it is, in px: half a
// pixel moves no row of letters, and no step is given up for it.
const SLACK = 0.5;

const px = (length) => parseFloat(length) || 0;

/**
 * How much taller the place is than its share of the card's height, in px.
 * The card's parts share what their paddings leave of its height, each by
 * its `flex-grow`; a part whose content is taller than that takes the room
 * from the others.
 */
export function tallerBy(place) {
  const card = place.parentElement;
  const frame = getComputedStyle(card);
  const height = card.getBoundingClientRect().height - px(frame.borderTopWidth) - px(frame.borderBottomWidth) - px(frame.paddingTop) - px(frame.paddingBottom);
  let shares = 0;
  let taken = 0;
  let own = null;
  for (const part of card.children) {
    const style = getComputedStyle(part);
    // The silhouette and the expansion's mark lie on the card and take no room.
    if (style.display === "none" || style.position === "absolute" || style.position === "fixed") continue;
    const padding = px(style.paddingTop) + px(style.paddingBottom) + px(style.borderTopWidth) + px(style.borderBottomWidth);
    shares += px(style.flexGrow);
    taken += padding;
    if (part === place) own = { share: px(style.flexGrow), padding };
  }
  if (!own || !shares || height <= 0) return 0;
  return place.getBoundingClientRect().height - (own.padding + ((height - taken) * own.share) / Math.max(shares, 1));
}

/** Puts the place at the first step at which the ability fits it, or at the last. */
export function fit(place) {
  place.removeAttribute(STEP);
  const steps = Number(getComputedStyle(place).getPropertyValue("--fit-steps")) || 0;
  for (let step = 1; step <= steps && tallerBy(place) > SLACK; step++) place.setAttribute(STEP, String(step));
}

// The places that are fitted now, each by its card.
const places = new Map();

// A card's width has changed. The card is watched and not the place: the
// fit changes the place's height, never the card's.
const widths =
  typeof ResizeObserver === "function"
    ? new ResizeObserver((entries) => {
        for (const { target } of entries) if (places.has(target)) fit(places.get(target));
      })
    : null;

// A font has arrived: the rows are other rows now.
if (typeof document !== "undefined" && document.fonts && document.fonts.addEventListener) {
  document.fonts.addEventListener("loadingdone", () => places.forEach(fit));
}

// What a picture says when its file has arrived, and when it will not. Neither
// goes up the page from the picture, so the place hears them on their way down.
const ARRIVED = ["load", "error"];

/**
 * For the card: the ref of its ability's place. While `on`, the place is
 * fitted when it is drawn, when `words` change (the card's entry in the
 * language shown), when the card's width changes, when a font arrives and
 * when a picture inside the place arrives or fails to.
 */
export function useFit(on, words) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const place = ref.current;
    if (!place) return undefined;
    if (!on) {
      place.removeAttribute(STEP);
      return undefined;
    }
    const card = place.parentElement;
    const again = () => fit(place);
    fit(place);
    places.set(card, place);
    if (widths) widths.observe(card);
    ARRIVED.forEach((event) => place.addEventListener(event, again, true));
    return () => {
      places.delete(card);
      if (widths) widths.unobserve(card);
      ARRIVED.forEach((event) => place.removeEventListener(event, again, true));
    };
  }, [on, words]);
  return ref;
}
