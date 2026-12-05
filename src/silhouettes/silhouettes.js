import { useSyncExternalStore } from "react";
import ids from "../assets/silhouettes.json";
import places from "../assets/silhouette-places.json";

const PICTURE_WIDTH = 450;

// The dragons that have a silhouette: the ids of public/silhouettes/<id>.webp.
// A dragon that is not listed draws no picture and so asks for no file.
// public/silhouettes/README.md says how the shapes were made.
const listed = new Set(ids);

export const silhouetteCount = ids.length;

export function silhouetteUrl(cardId) {
  return `${process.env.PUBLIC_URL}/silhouettes/${cardId}.webp`;
}

// A few shapes do not sit in the middle of their place in the picture: a
// thin tail has faded, and what is left to see stands off the middle. Their
// pictures are moved; scripts/silhouette-places.mjs works out which and how
// far, from the pictures. The card's style takes the move in picture widths.
const moved = new Map(
  places.moved.map((shape) => [
    shape.id,
    { "--shape-right": shape.right / PICTURE_WIDTH, "--shape-down": shape.down / PICTURE_WIDTH },
  ])
);

/** The style properties that move a card's picture, or nothing for a shape that sits in the middle. */
export function silhouettePlace(cardId) {
  return moved.get(cardId);
}

// A picture is a file of its own, asked for when its card comes near the
// window, so it can fail to arrive when the rest of the page is there (a weak
// signal at the table). The browser would draw its broken-picture box in the
// middle of the card. Instead such a card is shown as a card without a
// silhouette: no picture and no credit. These are the ids whose picture did
// not arrive in this visit.
const missing = new Set();
const listeners = new Set();
const tellAll = () => listeners.forEach((listener) => listener());

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The card's picture was asked for and did not arrive. */
export function silhouetteMissing(cardId) {
  if (missing.has(cardId)) return;
  missing.add(cardId);
  tellAll();
}

// When the connection is back the pictures are tried again.
if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    if (missing.size === 0) return;
    missing.clear();
    tellAll();
  });
}

/** Whether to draw the card's silhouette, and its credit: it has one, and the picture has not failed. */
export function useSilhouette(cardId) {
  return useSyncExternalStore(subscribe, () => listed.has(cardId) && !missing.has(cardId));
}
