# Caption style library: about 30 burned-in caption looks, for any clip

Priority: Useful, build first of the Studio Tools
Size: Medium. Data, a renderer extension, a picker, tests.
Status: Built and completed (APP-155): 20 ASS looks in 3.2.152, export captions in 3.2.154 and 3.2.155, Arabic fonts in 3.2.156, glow and rounded-box looks (plan 46) in 3.2.155 and 3.2.159, 35 looks in the picker; checked live in the packaged app. Written 2026-11-27. Tracker: APP-155. Master plan: [34](34-studio-tools-master-plan.md).

## What the reference has
On the Whiteboard page the caption section offers on or off and about 30 named styles (Marker Ink, Highlighter, Handwritten Doodle, Chalk, Blueprint, Blue Marker, Classic, Minimalist, Neo Minimal, Vibrant, Hype, Line Focus, Word Focus, Explosive, Fast, Retro Gaming, Karaoke, Neon, Cinematic, Bold Impact, Shadow Pop, Fire, Dark Box, Pink Pop, Clean Outline and a creator-branded one). Each style shows a live sample and lists: animation (for example "Word highlight"), font (for example Kalam handwriting), "best for", and colour. A "Customize captions" part sets position. Captions are burned into the video and timed to the narration.

## What we have
`src/services/voiceTiming.ts` builds ASS subtitles with karaoke word highlight (`toAss`, `AssLook`: size, karaoke on or off, font, title), and SRT, VTT and Remotion word files. Word times come from the voice clip, a transcript or an estimate. Caption files are exported by `voiceExport.ts`; burning into video goes through ffmpeg in `electron/`. There is one look only.

## Design
1. **A look is data, not code.** `CaptionStyle = { id, name, bestFor, font, size (percent of height), bold, uppercase, primary, highlight, outline, outlineWidth, shadow, box (colour, padding), position (top, middle, bottom, offset), wordsPerLine, animation, highlightMode, renderer }`. `animation`: none, fade, pop (scale), slide-up, typewriter. `highlightMode`: none, word colour, word box, word scale. `renderer`: `ass` or `canvas`.
2. **Renderer.** Extend `toAss` so `AssLook` accepts an optional `style`. ASS covers colours, outline, shadow, box (border style 3), karaoke colours, fade, scale pop and position. Effects ASS cannot do (rounded boxes, glow, hand-drawn underline) are marked `canvas`; they come in a second change and use the Remotion word file with a canvas pass. The first change ships about 20 ASS-capable styles.
3. **Fonts.** Bundle a small set of open-licence fonts and list each licence in NOTICE; pass them to the ffmpeg `ass` filter through a fonts directory. Urdu and Arabic need a font with the script and correct shaping; test them before a style is marked "all languages".
4. **Names and art are ours.** All styles are drawn again with our own names. No creator brand names.
5. **Picker** in `src/captionStyles/CaptionStylePicker.tsx`: a grid of live preview tiles (a small HTML sample, not a render), and a customise drawer (colours, size, position, words per line), saved as a per-project preset. Uses existing tokens.
6. **Where it shows:** the Voice page caption export, an "Burn captions" option in Export, and the shared picker inside Reel Maker, Explainer and Promo.

## Files (new unless noted)
`src/captionStyles/captionStyles.ts` (data), `captionStylesAss.ts` (style to ASS), `CaptionStylePicker.tsx`, tests; edit `src/services/voiceTiming.ts` (one optional field on `AssLook`; behaviour unchanged when absent); `public/fonts/captions/` and NOTICE.

## Steps
1. Types and data for 20 ASS-capable styles; golden-file tests (same words and style give the same ASS text).
2. `toAss` extension; the existing `voiceTiming.test.ts` passes untouched.
3. Burn test with ffmpeg on a 5 s clip, vertical and landscape, frames looked at, including one Urdu line.
4. Picker and wiring to the Voice page export and Export workspace.
5. Canvas-only styles as a second change.

## Done when
Any clip with word times exports with a chosen style burned into 9:16 and 16:9 video, seen working on a real clip; old caption exports are unchanged.

## Risks
Font licences; right-to-left shaping; very long words in narrow vertical frames; users expecting the exact reference styles.
