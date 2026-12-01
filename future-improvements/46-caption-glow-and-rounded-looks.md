# Caption looks with glow and rounded boxes (the "canvas-only" part of APP-155)

Priority: Nice to have. The 30 looks, the Urdu and Arabic flags, the bundled fonts and Burn captions in Export are built.
Size: Glow is small. Rounded boxes are small to medium (they need the width of each line).
Status: written 2026-12-01 from the source of `main` at 3.2.154. **Slice 1 (glow, three looks) is built** on branch `feat/caption-glow-looks` (decisions 1 and 2: glow first, three looks: Tube Light, Soft Halo, Lantern), not released. **Slice 2 (rounded boxes, two looks: Pebble and Milk Card) is built** on branch `feat/caption-rounded-boxes` (decision 3 taken as option a: Latin lines measured with `opentype.js`, right-to-left and unmeasurable lines keep the square box), not released. Measured while building: a glow look burns about 2.7 to 3.3 times slower than a plain look (60 s of 1080x1920 captions: 8 to 10 s against 3 to 4.5 s, without a video encode); the second layer is the cost, not the blur. See the APP-155 row for the checks and what was not checked.
Related: [35 Caption style library](35-caption-style-library.md), tracker APP-155.

## What plan 35 said, and what is true
Plan 35 listed glow and rounded boxes as "canvas-only" looks, meaning a second renderer next to the ffmpeg `ass` filter. Checked in the source of `main` on 2026-12-01:
- `CaptionStyle.renderer` can be `'ass'` or `'canvas'` (`src/captionStyles/captionStyleTypes.ts`), but **no look uses `'canvas'` and no canvas caption renderer exists**. The only use of the value is one test.
- Every place that burns captions in goes through ffmpeg's `ass` filter in the main process: the Export page (`electron/ffmpeg-handler.js`, `assFilter('captions.ass', ...)`) and Reel Maker (`electron/reel-render.js`, `src/reel/reelExport.ts`). The Voice page writes the same ASS text to a file for use elsewhere. There is no drawing surface in that path, so a canvas look would need a new way to make transparent frames and lay them over the video.
- The repository already depends on `@napi-rs/canvas` and `opentype.js`, so measuring and drawing text is possible without a new package.

## What was tried (real ffmpeg 6.1.1 from `ffmpeg-static` in `node_modules`, a 1080x1920 test picture, looked at)
Both effects can be written in plain ASS, so a second renderer is not needed for them.
- **Glow works.** Two layers of the same text: a blurred copy underneath and the sharp text on top.
  `Dialogue: 1,...,{\an5\pos(540,1500)\bord22\blur18\1c&H...&\3c&H...&\1a&H60&\3a&H60&}Neon glow caption`
  `Dialogue: 2,...,{\an5\pos(540,1500)\bord2\3c&H...&\blur1.5}Neon glow caption`
  It needs no measuring. Because it is the same text, the shaping and the right-to-left order are the same as in the look today.
- **A rounded box works.** A vector drawing behind the line:
  `Dialogue: 0,...,{\an7\pos(130,1100)\p1\1c&H302820&\bord0\shad0}m 50 0 l 770 0 b 820 0 820 0 820 50 l 820 130 b 820 180 820 180 770 180 l 50 180 b 0 180 0 180 0 130 l 0 50 b 0 0 0 0 50 0{\p0}`
  The corners are sharp and round. But the drawing has a fixed size, so the **width and height of the line must be known**. The square box of the looks today (`BorderStyle 3`) is sized by libass itself, which is why it needs no measuring.
- **Does not work: softening libass's own box with `\blur`.** It blurs the text as well, and the box edge goes soft instead of round. Rejected.
- **Seen once, not understood:** in my hand-made test of `BorderStyle 3` with Noto Naskh Arabic at 80 px, two small blocks stuck out under the box. The real box looks burned with an Arabic line at 220 px height (dark-box, light-box, terminal, newsroom, pen-note, green-slate) showed none at that size. To check again at 1080x1920 before any Arabic claim.

## Recommendation
**No second renderer.** Keep `renderer: 'ass'` and extend the ASS builder with two optional effects. `'canvas'` stays in the type for anything ASS cannot do, and nothing found so far needs it. Build in two slices, glow first, because it needs no measuring and cannot break the Urdu and Arabic order.

## Design
1. **Data.** `CaptionStyle` gets two optional fields next to `box`: `glow?: { colour, radius, strength }` and `roundedBox?: { colour, padding, radius }`. A look is still data. Old looks are unchanged byte for byte (their ASS text does not change).
2. **Glow in the ASS builder** (`captionStylesAss.ts`): for each caption line, one extra Dialogue line on a lower layer with the blurred glow text. The word highlight stays on the top layer. The glow layer is static for the whole cue (it does not sweep), so the sweep is not doubled.
3. **Rounded box**: one drawing per line on the lowest layer, sized from the measured line plus the padding. Measuring is the open question, see Decisions.
4. **Picker tiles** (`CaptionStylePicker.tsx`): the tiles are HTML samples, so glow is a `text-shadow` and the box a `border-radius`. Nothing is rendered by ffmpeg for a tile.
5. **Urdu and Arabic flags** for the new looks are decided the same way as for the 30: burn a Latin, an Urdu and an Arabic line through the real ffmpeg and look at the pictures.

## Decisions for you
1. **Order.** Glow first and rounded boxes second (recommended), or both together.
2. **How many looks and what they are called.** For example three glow looks (a neon, a soft white glow, a warm glow) and two rounded boxes (dark and light), with our own names as for the other 30. Tell me a number and any look you want.
3. **Rounded boxes on Urdu and Arabic lines.** Options: (a) measure Latin lines with `opentype.js` and give right-to-left lines the existing square box (simple, recommended for the first slice); (b) measure every line with libass itself: a short throwaway ffmpeg run that draws all lines in the square box and reads each box's size from the picture, exact for every script, one extra ffmpeg run per export (a little more work); (c) measure with `@napi-rs/canvas`, whose handling of Arabic joining I have not tested.

## Steps
1. Types and data for the glow looks; golden ASS tests (the same words and look give the same ASS text; looks without effects give the old text).
2. The glow layer in `captionStylesAss.ts`; extend `electron/caption-rtl.test.js` so that with a glow layer the swept words are still at the right for Urdu and at the left for Latin.
3. Burn test with the real ffmpeg at 9:16 and 16:9, pictures looked at, one Latin, one Urdu and one Arabic line per look; set the `rtl` flag by looking.
4. Picker tiles with glow; the picker's note on each look.
5. Measure the export time of a 60 second 1080x1920 reel with and without a glow look (a large blur radius costs time in every frame).
6. Slice two: rounded boxes with the measuring chosen in decision 3.
7. A packaged check: export with a glow look from the packaged app, frames measured.

## Risks
- The glow layer and the word highlight sit on top of each other. The word-order test is the guard.
- A large blur radius slows the export. Measured in step 5, not assumed.
- Glow on a bright picture can be hard to read. The looks need a dark outline as well, or a note on the tile.
- The blocks under an Arabic box (see above) may also show in the existing box looks at full size.
- Fonts: the glow uses the look's own font, so the Urdu and Arabic flags are the same as the look's today unless the bundled Arabic fonts are wired in (the other open item of APP-155).

## Done when
A glow look and a rounded-box look can be chosen on the Export page, in Reel Maker and in the Voice page export; the burned-in result is seen working in the packaged app for Latin and Urdu; looks without effects export exactly as before.
