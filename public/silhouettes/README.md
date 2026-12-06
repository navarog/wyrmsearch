# Dragon silhouettes

The grey shape in the middle of a dragon card is a silhouette of the card's dragon, in the style of
the bird silhouettes on Wingsearch. This folder holds one picture for each dragon that has one,
named by the card's `id` in `src/assets/cards.json` (`<id>.webp`), and `shapes.json`, the record of
how each shape was cut. The list of ids the site reads is `src/assets/silhouettes.json`.
260 of the 263 dragons have a silhouette.

## What a file is

- A WebP of 450 x 685 pixels: the canvas of Wingsearch's bird silhouettes, with the shape placed on
  it as the birds are.
- One grey (`#a1a1a1`), softened at the edges, on white, without transparency. The card lays it on
  its paper with `mix-blend-mode: multiply`, so the white leaves the paper as it is and the grey
  darkens it (`src/card/DragonCard.css`).
- Nothing of the card's art is in a file: only the outline, filled with that one grey.

## Where the card puts it

- Every shape was fitted into the same box of the picture, from (50, 100) to (440, 550). The card
  puts the middle of that box at 48% of its width and 48% of its height, where the printed card has
  the middle of its dragon (measured on the owner's printed cards, 5 Dec 2026), and draws the
  picture 60% of its own width wide (`src/card/DragonCard.css`).
- The softening fades thin parts. Where a long thin tail has faded, what is left to see of the
  dragon no longer sits in the middle of the box. A shape whose visible part lies further than
  30 pixels from that middle is moved by the card, by as much as it lies off.
  `src/assets/silhouette-places.json` lists those shapes; `node scripts/silhouette-places.mjs`
  writes the list from the pictures in this folder and from nothing else.

## How the shapes were made

- Each outline was cut from the publisher's art of the card by a script. The script does picture
  arithmetic and nothing else: a score per pixel for drawn lines, shading and detail, a threshold
  found for each picture, closing and opening of the shape, and the largest part kept together with
  the large parts near it. Nothing in a shape was drawn.
- Most pictures were cut with the same numbers. For some the numbers were set per picture, for
  example a lower threshold where a pale wing was left out, or a stricter one where a wash of paint
  beside the animal was taken in. `shapes.json` gives those numbers and the reason for each such
  picture.
- An enclosed white area in a shape can be paper between parts of the animal, or a part of the
  animal that the painter left white. No arithmetic tells the two apart, so each such area was
  judged by eye, beside the art: where it was judged to be the animal it was closed, where it was
  judged to be paper it stays open. Six areas could not be told either way; five of them stay open
  and one is closed, and the record says so for each.
- This checking was done with the help of an AI tool, and so were the writing of the script and the
  setting of the numbers per picture: the tool looked at every enclosed white area and at every
  finished shape beside its art, and what it saw is in `shapes.json`.
- The cut shapes were then styled by Wingsearch's own script for its bird silhouettes
  (`scripts/images/process-silhouettes.py` in the Wingsearch repository), unchanged: scaled onto
  the canvas, softened, and set to the one grey. Last, each was laid on white and saved as WebP.
- A few Dragon Academy cards print their art mirrored. Their shapes are mirrored too, so that
  they face as on the card.

## What the record holds

`shapes.json` has the numbers the script uses for every picture (`cut_defaults`) and one entry per
file:

- `id`, `number`, `name`: the card, as in `src/assets/cards.json`;
- `cut`: the name of the set of numbers, the numbers that differ from the defaults (`fill` lists
  a point inside each white area that was closed as the animal), the reason, the threshold that
  was used, and whether the shape is mirrored;
- `shape`: how many parts it has, how many enclosed white areas were closed as the animal and how
  many were kept as paper, and, where there is one, how many could not be told by eye
  (`white_areas_that_could_not_be_told`; the flag says whether such an area is open or closed);
- `flags` and `flag_kinds`: what the look at the shape beside its art found, in plain words. A
  shape can leave out a part of the animal (a thin whisker, a pale end of a tail, a wing painted as
  pale as the paper) and can hold something that is not the animal (the shadow or the ground under
  it, an egg shell it sits in, a branch it perches on, a little wash of paint);
- `shortfall`, in the entries of the shapes that are known to fall short of the dragon on the
  card: what is wrong, in one of three sentences (see "Shapes that fall short" below);
- `bytes` and `sha256` of the file.

The record names no file of the publisher's.

## Dragons without a silhouette

Three dragons have none: Malcontent Venomous Wyrm (card 84), Aerial Recluse (card 150) and
Beckoning Cricketcatcher (card 180). For these the script found no clean outline, because the art
fades into the paper. A dragon without a file is shown as before and asks for no picture.

A picture can also fail to arrive, on a weak connection. Its card is then shown in the same way,
without a silhouette and without the credit's "i", and the pictures are tried again when the
connection is back.

## Shapes that fall short

31 of the 260 shapes are known to fall short of the dragon on the card. They are shown all the
same: a shape that misses a wing still tells more of the dragon than an empty card. The entry of
such a shape in `shapes.json` says what is wrong under `shortfall`, in one of three sentences, and
its flags say where:

- "a large part of the animal is left out" (23 shapes): a wing, the fins, most of the tail or a
  piece of the body is painted so pale, or drawn so thinly, that the script did not take it in;
- "an edge follows the stronger paint" (3 shapes): the animal is painted very pale, as loose
  washes, or white on a dark wash, and the outline runs where the paint gets stronger, which is not
  everywhere where the animal ends;
- "a white area could not be told by eye: paper or the animal" (6 shapes): the look at the shape
  beside its art could not say whether an enclosed white area is paper or a white part of the
  animal.

One shape is in two of these lists. None of the 31 has been compared with a printed card.

## Making or adding a shape

The publisher's files of the card art are needed to make a shape or to remake one. They are not in
this repository and are not published, and neither is the script that reads them. So the shapes
cannot be remade from this repository alone.

To add a shape that was made in the same way:

1. put `<id>.webp` into this folder: 450 x 685 pixels, the grey shape on white, no transparency;
2. add the id to `src/assets/silhouettes.json`, which is kept in ascending order;
3. add its entry to `shapes.json`, with the size and SHA-256 of the file;
4. run `node scripts/silhouette-places.mjs`: it says whether the new shape has to be moved on its
   card, and writes the list of moved shapes;
5. run `npm run test:data`, then `npm run build && npm run test:e2e`.

`test/silhouettes.test.mjs` holds the three together: every listed id has a file and an entry,
every file is listed, and every file is a picture of the kind described above.

## Credit

The silhouettes were made for this site. The art they were cut from is not shown on the site and
is not this site's; the site's footer says whose the game and its art are. On the site the credit
is behind the small "i" on each card that shows a silhouette (`src/silhouettes/SilhouetteCredit.jsx`).
