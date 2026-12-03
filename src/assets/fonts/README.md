# Fonts

Every font file in this folder is openly licensed and may be redistributed. The table is read by
`test/fonts.test.mjs`, so keep one row per file.

| File | Font | Designer | Licence | Licence file | Source |
|---|---|---|---|---|---|
| `BarlowCondensed-Light.woff2` | Barlow Condensed Light | Jeremy Tribby | OFL-1.1 | `BarlowCondensed-OFL.txt` | https://github.com/google/fonts/tree/main/ofl/barlowcondensed |

Barlow Condensed is used for all card and interface text. It replaces Acumin Pro Condensed, the
typeface of the printed cards, whose licence does not allow the font files to be published in a
repository or served from this site.

Card names use Amarante (Sorkin Type, SIL Open Font License 1.1), loaded from Google Fonts in
`public/index.html`.

## How the file was made

`BarlowCondensed-Light.woff2` is `BarlowCondensed-Light.ttf` from the source above, subset to Latin
and converted to WOFF2 with [fontTools](https://github.com/fonttools/fonttools). The name table,
which carries the copyright and licence notice, is kept whole.

```sh
pyftsubset BarlowCondensed-Light.ttf --flavor=woff2 --layout-features='*' --name-IDs='*' \
  --name-languages='*' --notdef-outline --output-file=BarlowCondensed-Light.woff2 \
  --unicodes="U+0020-007E,U+00A0-017F,U+0218-021B,U+02C6,U+02DA,U+02DC,U+1E9E,U+2013-2014,U+2018-201E,U+2020-2022,U+2026,U+2030,U+2039-203A,U+2044,U+20AC,U+2116,U+2122,U+2212"
```
