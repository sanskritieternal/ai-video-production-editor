# A film look layer next to the art style (from the Film Visual Styles Master Coverage)

Priority: Useful, the largest of this batch
Size: Large. A new setting in the project, a picker, prompt assembly and tests; needs a design talk first.
Status: planned, not built. Written 2026-11-27 from `F:\AI video improvement\AI_FILM_VISUAL_STYLES_MASTER_COVERAGE.md`. Only the first 2,000 lines (to section 24, "Preset types and compatibility") were read; the rest (compatibility rules, blending, interface) must be read before design.
Related: [24 Visual look library](24-visual-look-library.md), [25 More looks](25-more-looks.md), [28 More lighting presets](28-more-lighting-presets.md).

## What we have (source read 2026-11-27)
151 looks (`styleData.ts` 51, `styleDataExtra.ts` 100), grouped by art medium (anime, print, paper, 3D, folk art, and so on). A project has one look. Only a few groups describe a film treatment (Cinematic and film 10, Real-world and documentary 6).

## Idea
The file's core rule: the scene says what is shown, the film style says how it is rendered. A second, optional **film look** sits next to the art look and is built from layers: color (palette, temperature, skin protection), tone (contrast, key, matte), lighting character, atmosphere, lens character, texture (grain, halation, bloom), plus emotion and a "must stay stable" list. Entries are typed (complete look, palette, lighting, atmosphere, film or medium, tone, optical effect) so only compatible ones combine. Also from the file: an intensity setting, one primary and at most one secondary look, scene adaptation (day and night, interior and exterior), a lock for a whole production, and a rule that video effects must not flicker between frames.
Seed library: the file's 259 names, of which only the complete looks are shown first (Vivid, Amber, Charcoal, Teal, Natural, Neutral Clean, Divine Gold and similar); palettes, lights and effects are the other types.

## Steps (after the design talk)
1. Decide where the film look is stored (project setting) and how it adds to the art look prompt without fighting it.
2. Build the data (type, name, one-line prompt, avoid list) for a first 30 complete looks, tinted tiles like the existing ones.
3. Picker with intensity and a lock; prompt assembly with tests.
4. Render test on a few looks, as plan 26 did.

## Done when
- A project can set an art look and a film look; the prompt carries both; locked looks stay for every shot; tests and a render test pass.

## Open questions
- One combined picker with a "type" filter, or a separate Film look tab?
- Does the lock apply to the art look too?
- Trademark-style names (Portra, Ektar, CineStill): the file itself says to store a generic description and use "-inspired" labels only.
