# Fonts

Every font file in this folder is openly licensed and may be redistributed. The table is read by
`test/fonts.test.mjs`, so keep one row per file.

| File | Font | Designer | Licence | Licence file | Source | Package | SHA-256 |
|---|---|---|---|---|---|---|---|
| `BarlowCondensed-Light.woff2` | Barlow Condensed Light | Jeremy Tribby | OFL-1.1 | `BarlowCondensed-OFL.txt` | https://github.com/google/fonts/tree/main/ofl/barlowcondensed | none, made from the source (below) | `c05d065972b83519e90c345ea6ae26a4bb391fac22db45eb8c1264567f95aa46` |
| `Amarante-Regular.woff2` | Amarante Regular | Sorkin Type | OFL-1.1 | `Amarante-OFL.txt` | https://github.com/google/fonts/tree/main/ofl/amarante | `@fontsource/amarante` 5.0.20, `files/amarante-latin-400-normal.woff2` | `3b75c56c640fff7db44de23ce7419983ce960a8d26731c739f24b3d02a9a8e9e` |

Barlow Condensed is used for all card and interface text. It replaces Acumin Pro Condensed, the
typeface of the printed cards, whose licence does not allow the font files to be published in a
repository or served from this site.

Amarante is used for the dragon card names, the guild tile names, the word "Objective" on
objective tiles and the counters next to the search box. It is declared in `src/index.css` and
served from this site, like Barlow Condensed, so no page asks Google Fonts or any other host for a
font. `test/fonts.test.mjs` fails if a stylesheet, `@import`, `@font-face` or font preconnect in
`src/` or `public/` points at another host.

## How the files were made

`BarlowCondensed-Light.woff2` is `BarlowCondensed-Light.ttf` from the source above, subset to Latin
and converted to WOFF2 with [fontTools](https://github.com/fonttools/fonttools). The name table,
which carries the copyright and licence notice, is kept whole.

```sh
pyftsubset BarlowCondensed-Light.ttf --flavor=woff2 --layout-features='*' --name-IDs='*' \
  --name-languages='*' --notdef-outline --output-file=BarlowCondensed-Light.woff2 \
  --unicodes="U+0020-007E,U+00A0-017F,U+0218-021B,U+02C6,U+02DA,U+02DC,U+1E9E,U+2013-2014,U+2018-201E,U+2020-2022,U+2026,U+2030,U+2039-203A,U+2044,U+20AC,U+2116,U+2122,U+2212"
```

`Amarante-Regular.woff2` is copied unchanged from the npm package `@fontsource/amarante` 5.0.20
(the file `files/amarante-latin-400-normal.woff2`; Fontsource takes it from Google Fonts, font
version 1.001), and `Amarante-OFL.txt` is the `LICENSE` file of the same package. The package is
not a dependency of the site. Only the Latin subset is kept: every character the site sets in
Amarante is in it (letters, digits, space, `'`, `"` and `-`). The package's `latin-ext` file is
left out because no card or tile name uses a character from it. To check or update the file:

```sh
npm pack @fontsource/amarante@5.0.20 && tar xzf fontsource-amarante-5.0.20.tgz
sha256sum package/files/amarante-latin-400-normal.woff2
```
