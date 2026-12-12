# More lighting presets (about 20 new, from the 36 lighting styles list)

Priority: Useful
Size: Small to medium. The list and the picture prompts are text; each preset also needs a thumbnail and the preset-id lists must stay equal in four places.
Status: Built and completed in 3.2.125 (APP-117, PR #82): 20 lights added, 39 in all, in three picker groups, with thumbnails; the generator's PRESET_IDS.md and checker were updated. Checked live in the packaged build. Written 2026-11-27 from `F:\AI video improvement\36_lighting_styles_names_and_details.md`.
Related: [29 More camera movements](29-more-camera-movements.md) (same preset-id lists), [32 Film look layer](32-film-look-layer.md) (lighting is one of its layers).

## What we have (source read 2026-11-27)
19 shot lighting presets (`LIGHTING_PRESET_OPTIONS` in `src/data/shotPresetIds.ts`, pictures in `src/data/lightingData.ts`): Golden Hour, Studio, Cinematic Warm, Neon / Cyberpunk, Dramatic / Low Key, Fantasy / Ethereal, Natural / Window, Rembrandt, Split Lighting, Butterfly, Rim Lighting, Silhouette, Practical, Volumetric, Bioluminescence, Candlelight, Hard Light, Blue Hour, Chiaroscuro.

## Idea
Add the lights the file lists that we do not have (matched by name, with a few near-synonyms treated as present, for example Softbox = Studio and Backlighting = Rim):
Soft Mist, Even Daylight, Overcast Light, Sunrise / Dawn, Sunset / Dusk, Moonlight, Tungsten, Fluorescent, Spotlight, High-Key, Firelight, Colored Gel, Loop, Top, Underlighting, Bounce, Diffused, Direct Flash, Strobe, Laser.
Keep the file's three groups (natural and environmental, artificial and studio, advanced cinematic and portrait) as the picker's groups. Each entry carries the file's one-line description as its prompt text.

## Steps
1. Add the ids, labels and prompt text to `src/data/shotPresetIds.ts` and the pictures to `src/data/lightingData.ts`; `shotPresetIds.test.ts` fails if the two drift.
2. Make one thumbnail per new preset (VEO Studio image model), the same size and framing as the existing ones.
3. Copy the new ids into the generator's `PRESET_IDS.md` and its checker, as was done for the first 19 (GEN-002).
4. Check each new light once on a real shot and keep the ones that read clearly.

## Done when
- The picker shows all lights in three groups with thumbnails; a shot with a new light sends its prompt text.
- The generator's checker accepts the new ids; tests pass.

## Open questions
- Take all 20, or only the ones that read clearly in a still picture (Strobe, Laser and Direct Flash may not)?
