# A film look layer next to the art style (from the Film Visual Styles Master Coverage)

Priority: Useful, the largest of this batch
Size: Large. A new setting in the project, a picker, prompt assembly and tests; needs a design talk first.
Status: first version built (see the end of this file). Written 2026-11-27 from `F:\AI video improvement\AI_FILM_VISUAL_STYLES_MASTER_COVERAGE.md`. Only the first 2,000 lines (to section 24, "Preset types and compatibility") were read; the rest (compatibility rules, blending, interface) must be read before design.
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

## Built (2026-11-28): first version on branch `feat/film-look`

Decisions from the design talk: a separate Film look tab (type filter inside, strength slider); the lock applies to the film look only; trademark-style names are labels with a generic description and never the brand in a prompt.

- **Where:** Script step, Visual Style, tab "Film look" next to "Art style". Stored in `storyBible.filmLook` (`primaryId`, `secondaryId`, `layerIds`, `intensity`, `locked`); logic in `src/services/filmLook.ts`, library in `src/data/filmLookData.ts`, panel in `src/components/FilmLookPanel.tsx`.
- **Library (79):** 30 complete looks, 12 palettes, 6 atmospheres, 18 film and medium looks (the "-inspired" ones are generic descriptions), 5 tonal, 8 optical. Lighting types are left to the lighting presets (plan 28) and lens types to the lens presets.
- **Prompt:** `film look, <strength phrase> <primary>, with a lighter secondary touch of <secondary>, <one layer per type>, the same palette, tonal response, texture and grain across every shot, stable and without flicker, scene facts, subjects, period and action unchanged, avoid <joined avoid lists>`. It sits between the art style and the world look in the project style and in the reference-picture style.
- **Strength:** 0 Off, 1-20 Subtle, 21-40 Light, 41-60 Balanced, 61-80 Strong, 81-100 Extreme (the spec's bands); default 50. One slider, not the spec's per-attribute controls.
- **Checked:** unit tests; live in the desktop build (tab, tiles, slider, lock, reload keeps it); a render test with VEO Studio on one character: no film look, Amber 70%, Noir 70%, Pastel + Super 8 at 60%. Amber came out warm and golden, Noir black-and-white with hard light, and Pastel + Super 8 soft and grainy; Super 8 drew a visible film-frame border, so "visible film frame borders" was added to its avoid list (not re-rendered).

### Still open from the spec
Agent tool and package fields to set the film look; a per-shot override with a reason; the style test set and the Film Look Bible; scene adaptation (day and night, interior and exterior); blend ratios and per-attribute strengths; a lock check that compares generated frames for drift.
