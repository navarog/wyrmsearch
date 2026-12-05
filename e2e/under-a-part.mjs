// When does a dragon's silhouette lie under another part of its card?
//
// The answer is read from the picture's own pixels, laid on the card where
// the card draws the picture: a pixel is the shape's when it is as dark as
// half the shape's grey, and it lies in a part's box when its middle does.
// Two things are measured of the shape's pixels in the box:
//
// - how deep they reach: the distance of the deepest pixel from the nearest
//   side of the box. A thin end that reaches far in is as deep as it
//   reaches, however thin it is;
// - how much of a corner they take: the lesser side of the box round them.
//   A shape that cuts across a corner of the part is not deep anywhere, but
//   it is wide and high.
//
// The shape lies under the part when either is more than a limit. An edge
// that runs along a side of the box, or the corner of a soft edge, is a px
// deep and a px wide or high, and is not.
//
// Used by e2e/silhouette-places.spec.mjs over the whole list of dragons;
// test/silhouette-places.test.mjs holds the measure.

/** The parts of a dragon card that no shape may lie under: what each is called, and where it is in the card. */
export const PARTS = {
  "the points": ".VP img",
  "the size": ".size",
  per: ".per-text",
  "an egg": ".egg-icon",
  "a cave": ".habitats > *",
  "the number": ".number",
  "the cost": ".cost",
  "the ability": ".lower-container",
};

/**
 * How far a shape reaches into a box. `data` are a picture's pixels (four
 * numbers a pixel, `width` pixels a row, `height` rows), `level` is how dark
 * a pixel has to be to be the shape's, and `box` is [left, top, right,
 * bottom] in the picture's pixels; it need not end at a whole pixel, and it
 * may reach beyond the picture.
 *
 * Gives `count`, how many of the shape's pixels have their middle in the
 * box; `deep`, how far the deepest of them lies from the nearest side of
 * the box; and `side`, the lesser side of the box round them, as far as it
 * lies in the part's box. Both in pixels, and 0 when there is none.
 */
export function reachInto(data, width, height, level, box) {
  const [left, top, right, bottom] = box;
  let count = 0;
  let deep = 0;
  const round = [Infinity, Infinity, -Infinity, -Infinity];
  for (let y = Math.max(0, Math.floor(top)); y < Math.min(height, Math.ceil(bottom)); y++) {
    for (let x = Math.max(0, Math.floor(left)); x < Math.min(width, Math.ceil(right)); x++) {
      const i = (y * width + x) * 4;
      if ((data[i] + data[i + 1] + data[i + 2]) / 3 > level) continue;
      const from = Math.min(x + 0.5 - left, right - x - 0.5, y + 0.5 - top, bottom - y - 0.5);
      if (from <= 0) continue;
      count++;
      if (from > deep) deep = from;
      round[0] = Math.min(round[0], Math.max(x, left));
      round[1] = Math.min(round[1], Math.max(y, top));
      round[2] = Math.max(round[2], Math.min(x + 1, right));
      round[3] = Math.max(round[3], Math.min(y + 1, bottom));
    }
  }
  return { count, deep, side: count ? Math.min(round[2] - round[0], round[3] - round[1]) : 0 };
}

/** Whether such a reach is a shape under a part; `limit` is in the unit of `deep` and `side`. */
export function liesUnder(reach, limit) {
  return reach.deep > limit || reach.side > limit;
}

/**
 * Runs in a page that shows dragon cards. For every card with a picture, and
 * every part of it that the shape reaches into: the card's name, the part,
 * and `deep` and `side` as shares of the card's width. Also how often each
 * part was seen on a card with a picture, and the lesser side of the
 * narrowest. `reach` is the text of `reachInto`, `size` the picture's size
 * in its own pixels.
 */
export async function underPartsInPage([level, size, parts, reach]) {
  const reachInto = new Function(`return (${reach})`)();
  const canvas = Object.assign(document.createElement("canvas"), { width: size[0], height: size[1] });
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const out = { cards: 0, pictures: 0, seen: {}, least: Infinity, under: [] };
  for (const card of document.querySelectorAll(".dragon-card")) {
    out.cards++;
    const img = card.querySelector("img.silhouette");
    if (!img) continue;
    out.pictures++;
    await img.decode();
    ctx.drawImage(img, 0, 0, size[0], size[1]);
    const { data } = ctx.getImageData(0, 0, size[0], size[1]);
    const place = img.getBoundingClientRect();
    // Pixels of the picture to a px of the window.
    const px = size[0] / place.width;
    const width = card.clientWidth;
    for (const [name, selector] of Object.entries(parts)) {
      for (const part of card.querySelectorAll(selector)) {
        const box = part.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        out.seen[name] = (out.seen[name] || 0) + 1;
        // The narrowest part there is: no shape lies deeper in a part than half the part's lesser side.
        out.least = Math.min(out.least, Math.min(box.width, box.height) / width);
        const found = reachInto(data, size[0], size[1], level, [
          (box.left - place.left) * px,
          (box.top - place.top) * px,
          (box.right - place.left) * px,
          (box.bottom - place.top) * px,
        ]);
        if (found.count === 0) continue;
        out.under.push({
          card: card.querySelector(".upper-container").textContent,
          part: name,
          deep: found.deep / px / width,
          side: found.side / px / width,
          pixels: found.count,
        });
      }
    }
  }
  return out;
}
