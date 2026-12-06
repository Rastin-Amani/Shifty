# Shifty — brand sheet

**The idea.** One fat S, cut like a ribbon. It is the brand initial and the shape of a repeating
loop: the same day coming round again, with a slip in it. The mark is a stamp, not a clock or a
calendar.

## Files

| File | What it is |
| --- | --- |
| `shifty-s.svg` | Master mark, ink on transparent. The file everything else derives from. |
| `shifty-s-white.svg` | Pure white, thinned 5% for reversal (white reads heavier). |
| `shifty-s-reversed.svg` | Canvas `#fafaf9`, thinned, for ink and near-black grounds. |
| `shifty-s-signal.svg` | Signal mark for dark tiles and stickers. |
| `variants/shifty-s-black.svg` | One-colour black `#000000`. |
| `variants/shifty-s-mono-3ba6f1.svg` | One-colour signal. |
| `shifty-wordmark.svg` | “Shifty” set in Inter Tight 500, outlined. |
| `shifty-lockup.svg` | Horizontal lockup, ink on light grounds. |
| `shifty-lockup-stacked.svg` | Stacked lockup, ink on light grounds. |
| `shifty-lockup-dark.svg` | Horizontal lockup, signal S + canvas wordmark, for ink grounds. |
| `shifty-app-icon.svg` | Ink tile, signal S. The app icon. |
| `favicon.svg` | Rounded ink tile, slightly bolder S for 16 px tabs. |
| `shifty-maskable.svg` | Full-bleed ink tile with the S inside the 80% safe zone. |
| `icons/` | 16/32/48 favicons, `favicon.ico`, 180 Apple touch, 192/512 PWA, maskable, manifest and head snippet. |
| `board.svg` / `board.png` | This sheet, as artwork. |

Fonts: **Inter Tight** carries display and headings (weight 400, -0.021em) and the wordmark
(500, -0.01em); **Inter** carries body, UI and figures. Two families only. The S mark is drawn
artwork and uses neither.

## Colour

| Token | Hex | Use |
| --- | --- | --- |
| Ink | `#0c0a09` | The S, the wordmark, ink tiles, body text. |
| Muted | `#78716c` | Secondary text, captions, inactive icons. |
| Canvas | `#fafaf9` | The page. The default light ground. |
| Surface | `#ffffff` | Cards, sheets, inputs. Pure white belongs to elevated surfaces only. |
| Rule | `#d6d3d1` | Hairline borders and dividers. |
| Rule 2 | `#e8e6e5` | Quieter dividers inside cards. |
| Signal | `#3ba6f1` | The one accent: primary action fill, the S on ink, the highlight wash. |
| Signal deep | `#1c78b4` | Accent text on the sky wash (3.5:1 — display sizes only). |
| Wash | `#c1e1f7` | The highlight pill behind one keyword in a headline. |
| Soot | `#1c1917` | Inverted surfaces, active nav and destructive actions. |

Contrast, measured: ink on canvas **18.9:1**, ink on surface **19.8:1**, ink on signal **7.4:1**,
signal-deep on wash **3.5:1** (large text only). Signal on canvas is **2.6:1** — never set body
text in signal on paper; it is a fill and a mark colour.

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
- Set the wordmark as Shifty, title case, in Inter Tight 500 at -0.01em. Never all-lowercase,
  never another face.
- On ink or photography, use `shifty-lockup-dark.svg` or the white/canvas mark. Never the ink
  version on a dark ground.
- The app icon is an ink tile with the signal S. Keep the tile square and full-bleed; the OS
  applies its own corner radius.
- One accent only: signal cyan. No second chromatic colour in the identity.

## In the app

The masters are stroked paths (stroke 40 on a 256 viewBox) so they scale cleanly. If a printer or
sign shop wants expanded outlines, expand the stroke at the final size; do not change its width.

In this repo the icons are already wired: `app/favicon.ico`, `app/icon.svg`, `app/apple-icon.png`
and `app/manifest.ts` add their own tags, and `public/icons/` serves the 192/512 and maskable PNGs.
The top bar and Setup render `components/Logo.tsx`: the S path in `currentColor` plus “Shifty”
in Inter Tight 500, sized in em (0.92em tall, 24% gap). It is ink on canvas and canvas on the dark
ground — never the signal tile, which belongs to the app icon alone.

If the mark changes, update `brand/` first, then copy the three `app/` icons and the
`public/icons/` PNGs, and keep the path in `components/Logo.tsx` in step.
