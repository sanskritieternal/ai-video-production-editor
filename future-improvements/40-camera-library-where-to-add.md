# Camera shots and movements: where to add, from the AI Camera Shots & Movements library

Priority: Useful. Items 1 and 2 first (they fix faults already in the app).
Size: Small to medium per item; 12 items, each its own small release.
Status: Built and completed (APP-183 to APP-190, APP-192, APP-194 to APP-196, APP-203; APP-193 closed): faults fixed in 3.2.134, shot types, angles and lenses in 3.2.135, emotion table, camera rules, cinematic presets and My movements in 3.2.136, focus, POV, drone, pace, second movement and timeline transitions in 3.2.137, follow-ups in 3.2.138 to 3.2.148; most checked live. Left on purpose, with no tracker row: the niche camera packs (Ayurveda shots and Sanatan ritual shots such as abhisheka, havan and Ganga aarti, to be written by us); the generator already has camera notes for Sanatan (GEN-041). Written 2026-11-30 from `C:\Users\Eternal\Downloads\AI_CAMERA_SHOTS_MOVEMENTS_COMPLETE_LIBRARY.zip` (71 files, 1,090 entries). Nothing was run against a video model when it was written.
Related: [28 More lighting presets](28-more-lighting-presets.md) and [29 More camera movements](29-more-camera-movements.md) (both built), [32 Film look layer](32-film-look-layer.md) (built), the genre plan 41.

## What the library really is
- 1,090 entries in 26 catalogs, 34 chapters, JSON and CSV copies of the catalogs, and a master file that is a plain concatenation (0.86% of its lines are unique).
- Per entry only the name and a 1 to 6 word gloss are real. The prompt is one template sentence with 7 unfilled placeholders (none usable as written); the negative-guidance, compatibility and QA text is the same sentence on every entry.
- About 1,000 distinct names after merging duplicates, of which 650 to 720 are single techniques and the rest are recipes.
- No model-support notes; its model-adapter file is empty. Our own hand-written prompts and our live tests are better than anything in it.
- The real value: the names and ideas, the 50-emotion camera table, the chapter rules (continuity, reveals, compound moves, intensity by genre), and the list of what a prompt must say.

## Faults found in our app (fix first)
1. **Movement text stacks up.** The Filming dropdown (`ProjectHubWorkspace.tsx`, `applyCameraMovementToPrompt`) appends "Camera movement: X." and never removes the old line. Pan Left then Dolly In leaves both. "No Movement" leaves the old line in place. Confirmed in source 2026-11-30, not run live.
2. **The motion-prompt writer is not told the chosen preset** (`generateMotionPromptForShot`); the preset text is appended afterwards, so the two can contradict. Read from source.
3. **"No Movement" adds no text**, so a still shot has no "locked camera" sentence. Test live before changing.
4. **The Director's nine movement words are not mapped to our 50 presets** (reader's finding, to verify).
5. Stale text: `src/scriptgen/types.ts` says "sixteen movement ids".
6. Shot-type count: the app has 21 (it includes Worm's Eye in `shotTypeData.ts`), not 20.

## Additions, in order
| # | Addition | From | Size |
|---|---|---|---|
| 1 | Fix faults 1 to 5 above | our app | Small |
| 2 | About 11 shot sizes and types: Medium Close-Up, Big Close-Up, Medium Long, Two-Shot, Group, Profile, Insert, Reaction, Environmental Portrait, Frame Within Frame, Dirty Single | shots file | Small |
| 3 | Camera-height names (knee to eye level) and a real top-down angle (our "Top" is 45 degrees) | angles file | Small |
| 4 | Emotion to camera table (50 emotions, a 2 to 4 word recipe each), linked to the Creative DNA emotion and camera fields | emotion file | Small to medium |
| 5 | Camera rules in the shot-writing prompt (180-degree rule, screen direction, reveal rules, at most two movements); warn when opposite-direction movements meet in one scene | chapters 1 to 20 | Medium |
| 6 | Continuity review is told the neighbouring shots' movement and lens; composition is judged against the chosen composition, not always thirds | chapters, our code | Small to medium |
| 7 | Focus control (shallow, deep, rack, pull) and a stabilization or handheld-intensity control | focus and stabilization files | Medium |
| 8 | A cinematic preset picker that sets shot type, movement and lens in one click, starting with about 28 recipes made only of ids we have | preset catalogs | Medium |
| 9 | About 12 POV options, a fisheye lens, about 5 new drone or FPV moves, orbit direction and degrees | various | Medium |
| 10 | Per-genre intensity defaults and a 6-step camera pace control | chapters, speed file | Small to medium |
| 11 | Editor side: speed curves on the Timeline, directional whip, push and blur transitions | transitions file | Medium |
| 12 | A second movement field with a conflict table | compound file | Medium to large |

## Defaults and custom choices (the user's question of 2026-11-30)
- **Defaults today:** a new shot starts on "No Movement"; camera, lens, shot type and lighting start on Auto. The World page Genre starts empty and takes several chips.
- **Custom today:** Genre has a "My genres" tab. Camera movement does not: the dropdown is a fixed list, and the only custom camera text is the free-text motion prompt of a shot (custom entries exist only for character angles).
- **Plan:** keep the defaults (No Movement, Auto). Add "My movements" (and the same for shot types, lenses and lighting): the user saves a name and prompt text once and picks it in any shot, like the genre chips. The script generator keeps accepting only known ids and warns on others; custom ones are not written by the generator.
- Nothing from the library is forced on anyone: new presets are extra choices.

## Niche camera packs (Sanatan, Ayurveda)
Usable: temple reveals, slow push-ins, Pradakshina orbit (with "clockwise" added). Not to add: deity 360 degrees and idol orbit (the model invents the back of the idol), scripture push-in (garbled Sanskrit), flat-object orbits (yantra, mandala). Missing from the library, to write ourselves: Ayurveda shots and Sanatan ritual shots (abhisheka, havan, Ganga aarti), checked with the niche files.

## Do not adopt
CMS, governance and versioning, numeric quality scores and weights, the generic negative block (it contradicts rack focus, snap and whip entries), the 100 untested presets, the master file, the roll family, persona POVs, director and trademark names.

## Done when
Each item is built and checked in the app as its own release, with a short test with a video model for any new movement (as plan 29 did).

## Open questions
- Build "My movements" with item 2, or after it?
- Should the cinematic preset picker (8) be a separate popup or part of the Filming panel?
