# Shifty — brand sheet

**The idea.** One fat S, cut like a ribbon. It is the brand initial and the shape of a repeating
loop: the same day coming round again, with a slip in it. The mark is a stamp, not a clock or a
calendar.

## Files

| File | What it is |
| --- | --- |
| `shifty-s.svg` | Master mark, ink on transparent. The file everything else derives from. |
| `shifty-s-white.svg` | Pure white, thinned 5% for reversal (white reads heavier). |
| `shifty-s-reversed.svg` | Cream `#eeebe2`, thinned, for ink and near-black grounds. |
| `shifty-s-fluoro.svg` | Fluoro mark for dark tiles and stickers. |
| `variants/shifty-s-black.svg` | One-colour black `#000000`. |
| `variants/shifty-s-mono-ecf423.svg` | One-colour fluoro. |
| `shifty-wordmark.svg` | SHIFTY set in League Gothic, outlined. |
| `shifty-lockup.svg` | Horizontal lockup, ink on light grounds. |
| `shifty-lockup-stacked.svg` | Stacked lockup, ink on light grounds. |
| `shifty-lockup-dark.svg` | Horizontal lockup, fluoro S + cream wordmark, for ink grounds. |
| `shifty-app-icon.svg` | Ink tile, fluoro S. The app icon. |
| `favicon.svg` | Rounded ink tile, slightly bolder S for 16 px tabs. |
| `shifty-maskable.svg` | Full-bleed ink tile with the S inside the 80% safe zone. |
| `icons/` | 16/32/48 favicons, `favicon.ico`, 180 Apple touch, 192/512 PWA, maskable, manifest and head snippet. |
| `board.svg` / `board.png` | This sheet, as artwork. |

Fonts: the logo uses **League Gothic** only, the display face the app already ships. Letters were
outlined to paths, so no font is needed to open the masters. Newsreader and Doto are for
supporting copy and figures in the app, not part of the mark.

## Colour

| Token | Hex | Use |
| --- | --- | --- |
| Ink | `#130e0b` | The S, the wordmark, ink tiles, body text. |
| Kraft | `#c4a179` | Paper. The default light ground. |
| Sheet | `#f7f5ef` | Cards, sheets, the brand sheet. |
| Fluoro | `#ecf423` | The S on ink, highlights, the app icon. It is a surface, not a text colour. |

Contrast, measured: ink on kraft **8.0:1**, ink on sheet **17.6:1**, fluoro on ink **16:1**,
cream on ink **16:1**. Fluoro on kraft is **2.0:1** and on sheet **1.1:1** — never set text or a
small mark in fluoro on paper.

## Space and size

- **Clear space:** at least one stroke width around the mark (20% of its height). Nothing enters
  that band: no rule, no text, no edge of the screen.
- **Minimum sizes:** mark **16 px** (or 12 mm print); horizontal lockup **160 px** wide (40 mm);
  app icon **32 px**.
- **Lockup gap:** the fixed gap between S and wordmark is 24% of the S height. Do not tighten,
  widen or re-stack it by hand.

## Rules

- Keep the S as drawn. Do not outline it, add a shadow, gradient, stroke or second colour.
- Do not rotate, stretch, crop or re-draw the S; the round caps and the 136:200 proportion are the
  mark.
- Set SHIFTY in League Gothic caps, tracked +0.02em. Never lowercase, never another face.
- On ink or photography, use `shifty-lockup-dark.svg` or the white/cream mark. Never the ink
  version on a dark ground.
- The app icon is an ink tile. Do not put the fluoro S on kraft or sheet as an icon; it disappears.
- Keep the tile square and full-bleed; the OS applies its own corner radius.

## In the app

The masters are stroked paths (stroke 40 on a 256 viewBox) so they scale cleanly. If a printer or
sign shop wants expanded outlines, expand the stroke at the final size; do not change its width.

In this repo the icons are already wired: `app/favicon.ico`, `app/icon.svg`, `app/apple-icon.png`
and `app/manifest.ts` add their own tags, and `public/icons/` serves the 192/512 and maskable PNGs.
The top bar and Setup render `components/Logo.tsx`: the S path in `currentColor` plus the wordmark
in League Gothic, sized in em (0.92em tall, 24% gap). It is ink on kraft and cream on the dark
ground — never the fluoro tile, which belongs to the app icon alone.

If the mark changes, update `brand/` first, then copy the three `app/` icons and the
`public/icons/` PNGs, and keep the path in `components/Logo.tsx` in step.
