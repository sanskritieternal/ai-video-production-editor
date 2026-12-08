# Film look: what the first version leaves out (APP-150)

Status: Built and completed in 3.2.181 (APP-150), parts 1 to 7.

Written 2026-12-02. Nothing here is built yet. Read with plans 32 and 45.

## What exists
One film look per project (`storyBible.filmLook`: primary, secondary, optical layers, strength 0 to 100, lock with a frozen text). `ProjectHubWorkspace.tsx` builds ONE style string (art style, film look, world look) and every shot uses it. The Make Image and Make Video pages have a switch. Real VEO Studio pictures show Bloom, Halation, Vignette, Light Leak and the other optical effects (APP-215, APP-219).

## The seven parts (the APP-150 list) and my advice

**1. Per-shot override with a reason.** A shot can switch the film look off, or use another strength, or another look, with a short reason (for example "flashback: no look", "night: stronger"). Stored on the shot (`filmLookOverride: { mode: 'off' | 'strength' | 'look', value, reason }`); the style string is built per shot instead of once. The reason shows next to the shot and is saved in the package. *Advice: build first. It is the most useful and the smallest.*

**2. Scene adaptation (day or night, interior or exterior).** The same look reads differently at night: the text gets an extra sentence for the scene kind ("night scene: keep the shadows deep, let lights glow", "daylight: keep the highlights from clipping"). Taken from the shot's own lighting preset and location words, so no new field is needed; it can be turned off per project. *Advice: build second, after the per-shot style string exists.*

**3. Blend ratios and per-attribute strengths.** Today one slider covers everything and the secondary look is always "lighter". A ratio for primary and secondary (for example 70/30), and separate strengths for colour, grain and glow. *Advice: only the primary/secondary ratio; per-attribute strength needs the prompt to say each attribute separately, and the model follows that weakly. Leave per-attribute out unless the live test shows it works.*

**4. A lock check that compares generated frames for drift.** After a render, measure whether the picture still matches the locked look (average colour, contrast, grain) against the first shot, and warn when it drifts. Needs a measuring function on the picture and a warning in the shot list. *Advice: build a simple version (colour cast, contrast, vignette ring), shown as a hint, never blocking.*

**5. A test of the film look on video clips.** Film a short clip with each family of look (complete, film, optical, atmosphere) with VEO Studio and see whether the look holds from the first frame to the last (the plan 45 decision 4 said to run it together with this). Credits are allowed. *Advice: run it as a live test, then record the result; no code unless it finds a problem.*

**6. Fields in the project package and the generator's production bible.** The package gets the film look and the per-shot overrides. The Script Generator's production bible needs a new numbered section and a workbook change, which is a separate repository folder with its own rules. *Advice: do the project package (it is app code); leave the generator bible section for a separate step you decide, because it changes your generator's rules and the checker.*

**7. The style test set and the Film Look Bible.** A fixed set of test scenes to render under every look (a way to compare looks), and a written reference (the "Film Look Bible") with each look, what it must show and what it must avoid. *Advice: write the Bible from the library as a document in `docs/`, generated from the data so it cannot drift; the test set is the render test of plan 26 reused. No new app screen.*

## Order I suggest
1 per-shot override, then 2 scene adaptation, then 3 (ratio only), then 4 drift hint, then 6 package fields, then 7 Bible. Part 5 (video test) runs live alongside. Each as its own release, as in plans 43 to 45.

## Questions
1. Scope: all of the above, or only 1 and 2 first?
2. Per-shot override: where should the control sit (shot card, or a dropdown on the shot's style row)?
3. Scene adaptation: on by default, or off until switched on?
4. Generator bible section: leave for later, or draft the section text so you can review it?

## Decisions
Your answers, 2026-12-02:
1. Scope: everything in the advised order: 1 per-shot override, 2 scene adaptation, 3 ratio only, 4 drift hint, 6 package fields, 7 Film Look Bible; part 5 (video-clip test) run live alongside. Each part its own release.
2. The per-shot override control sits on the shot card (Project look / Off / Other strength, with a reason box).
3. Scene adaptation is off until switched on (a project switch).
4. The generator's production bible section is left for later; only the project package fields are built.
