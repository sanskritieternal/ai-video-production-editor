# App system QA: AI Video Production Editor

Test: "03 Ayurveda: Beyond the Herbs" run end to end on VEO Studio (Nano Banana Pro frames, custom video model).
Date: 2026-11-20. Builds: 3.2.29 (first run), 3.2.30 (re-test). Test project: `F:\ai-video-production-editor-qa\qa-ayurveda-test`.
Full log with evidence: `ayurveda-beyond-herbs-qa.md`. Script-side issues: `2_SCRIPT_CONTENT_QA.md`.

## Result at a glance

| Area | Result |
|---|---|
| New project, folder, script paste, format from brief, autonomous box | PASS |
| Package import (14 references, 38 shots, 11 scenes, 8 chapters, 11 sources, 12 glossary) | PASS, with Bugs 1 and 2 |
| Reference images (13) | PASS on 3.2.30 after Bug 3 fix; Seeker age still wrong (Bug 4) |
| Shot frames (38) | PASS: consistent places, character, props. Banner text bug (Bug 5) |
| Shot videos (38) | PASS: 38 of 38 made, 7.85 s, 1080p, 24 fps, with audio |
| Video audio | Not checked by ear (levels only) |

## Status on 2026-11-26 (packaged 3.2.98)

This report was written on 2026-11-20 for builds 3.2.29 and 3.2.30. Its "Test status" and "Next for the app" sections below are out of date: every fix marked FIXED in source went into builds from 3.2.31 on, and all of it is in 3.2.98. A check of the current source found each fix present (age rule, cards and title text, never-show list from rules, music/SFX/transition notes, quiet-ambience line, narrator voice profile, Concept lore type, Real-World Documentary template, Publish details, Moodboard import).

Live checks made in a second editor on a copy of the settings (3.2.98 code, VEO Studio, Juno QA project):

| Item | Result |
|---|---|
| Bug 4, the age number in the character prompt | PASS. The sent prompt has "The person looks about 8 years old, not older"; the picture shows a child of about 8. |
| Bug 9, ambient sound or speech on a clip with no narration | PASS. The title-card clip was filmed again; the sent prompt ends "Audio: quiet natural ambience only. Avoid: movement, speech, music." Transcription of the new clip found no speech; level about -37 dBFS (rms), peak about -14.5 dBFS. Whether it is ambience or faint music was not judged by ear. |
| Moodboard page | PASS. 14 categories with the imported notes, plus Uncategorized. |
| Look tab (World rules and lore) | PASS. 150 library looks in 12 categories, up to 4 can be picked. |
| Bugs 5, 6 (card text, props on cards) | Seen live in the Juno card test (`4_GENERATOR_TEST_JUNO.md`). |
| Bug 12 (narrator voice differs per clip) | The machine listening check found the narrator at one pitch over four clips. A recorded voiceover from one voice still needs the ElevenLabs key. |
| Video model badge "Fixture verified" | Still needs you: confirm in Settings that the custom video mapping points at VEO Studio's API. |
| Bugs 10 and 11 | Not app bugs (model output and model behaviour). |

## Bugs

| # | Severity | Problem | Status |
|---|---|---|---|
| 1 | High | Values written over several lines in the bible are cut to the first line (logline, visual style, director notes, core conflict). It also overwrote text typed by hand. The cut style line reaches every frame prompt. | FIXED in source: indented continuation lines are folded in. Your real bible now parses with the full logline and style. Test added. |
| 2 | Low | False warning "The shots file says 1 shots but 38 were found". The import itself is right. | FIXED in source: the check read "1" and the next line's "shot" as "1 shots". Test added. |
| 3 | High | A comma list ending in "no people, no text" was sent to the image model entirely as an "Avoid" list, so 10 of 13 reference images were wrong. | FIXED in 3.2.30, verified (all 11 re-generated images match) |
| 4 | Medium | The Seeker's `baseAge` 35 is ignored: she is always about 55 to 60. The age number is not in the character prompt. | FIXED in source: the prompt now says "looks about N years old, not older". Not yet seen on a real image. |
| 5 | Medium | The image model adds text that is in no file on banner cards: "FLAME & WATER STUDIO" (shot 12), "CHAPTER ONE" (shot 18). Carries into the video. | FIXED in source (`promptStyle.ts`, test passes); not packaged, shots 12 and 18 not re-rendered |
| 6 | Medium | The app attaches the jar prop to shot 3 (title card) although the shot lists no products. | FIXED in source: cards with quoted words no longer pull props from free text. Not yet re-rendered. |
| 7 | Medium | Universe rules, genre, era and lore terms never appear in any frame prompt. | FIXED in source: "no ..." items in rules and technology level go into the never-show list, and short genre, tone and era labels join the look (long era or genre notes stay out). Lore terms are still not sent, on purpose: a term's meaning in a picture prompt would put words into the image. |
| 8 | Medium | Music and SFX cues and transitions from each shot are dropped by the importer. | FIXED in source: shots now keep `musicCue`, `sfxCue` and `plannedTransition` as notes (import, tool API, readback). Not wired to the Timeline. |
| 9 | Low | The video model adds ambient sound or speech on clips that have no narration (6, 18, 32, 38). No per-clip switch. | FIXED in source: clips with no narration get "Audio: quiet natural ambience only. No speech, no music"; clips with narration get "No background music". Not yet tried on a real video. |
| 10 | Low | About 15 clips peak at 0 dB (possible clipping). | NOT AN APP BUG: raw model output. The Sound workspace already has loudness measure and mastering; use it at the edit stage. |
| 11 | Low | A hand appears in shot 33 although no person is named. | Model behaviour. Moved to the script file: say "no hands visible" in the shot. |
| 12 | High | The narrator's voice differs from clip to clip from S03-03 on (reported by you; I cannot hear audio). Each clip is generated alone, so the video model picks a new voice each time, even with "one man, the same in every clip" in the prompt. | REDUCED in source, not removed: every narrated clip now carries one fixed voice profile (middle-aged man, mid-register baritone, warm even timbre, neutral accent, unhurried documentary pace, steady volume, plain delivery). Real fix is a recorded voiceover from one TTS voice; none is connected (Gemini and ElevenLabs are off). Needs 3.2.31 and re-rendered clips to judge. |

## Observations (all handled)

- Concept page did not follow the work: FIXED in source. If nothing on the open tab is rendering but a reference on another tab is, the page opens that tab.
- Scene Wall message: FIXED in source. It now says "on but has no scenes yet" or "off" correctly instead of always "off".
- Reference image lost on forced close: FIXED in source. The project is saved right after each reference, frame or video render, instead of waiting for the 20 s autosave.
- `project_open` "Editor unreachable: ECONNRESET": FIXED in source. The message now says the editor closed the connection while the project reloaded, that the call probably went through, and to check with `project_get_overview`.
- Cancelled job still listed shots as "rendering": FIXED in source. Only a running job lists rendering shots.
- Video model badge "Fixture verified": NEEDS YOU. Confirm in Settings that the custom video mapping points at VEO Studio's API.
- Shot 7 frame saved as PNG: left as is, harmless.

## Gaps in the app's forms

 - Lore term types: FIXED in source. New type "Concept or idea" (aliases concept, idea, principle, term, doctrine). Vata, Pitta, Kapha and Agni no longer need "Faith or custom".
- Genre, tone, era and technology chips, and world templates: FIXED in source. Documentary and real-world options added, plus a "Real-World Documentary" template.
- Moodboard text fields (14): CORRECTION. The Moodboard page does have the 14 categories and sticky notes in each; my first report was wrong. What was missing was the import. Now done in source (see future-improvements 11).
- YouTube extras (titles, description, tags, pinned comment): now has a place (Publish details on the Marketing page) and an import from the Extras file. See future-improvements 12.
- Lore form asks for details, on-screen look and an example line that a plain glossary lacks: left as is; they are optional.
- Look tab and Moodboard page: not checked in the app.

## What worked well

- Frames and videos kept the same places, the same Seeker look, and the same props across 38 shots.
- Seasons, camera pushes and the clean end card (shot 38) came out as written.
- Shot prompts, voiceover and motion prompts were not rewritten (0, 0, 1 differences in 38; the one is the preset sentence from your own file).
- Reference generation shows a counter, current item, estimate, Pause and Stop.
- Video jobs run in the background; job status and cancel work.

## Test status of the fixes

- New unit tests pass for Bugs 1, 2, 5, 7 and 8 and for the lore type. Bugs 4, 6 and 9 and the observations are code-only changes with no test yet.
- Whole suite: 1040 of 1040 tests pass (the one earlier failure did not repeat).
- Typecheck with the real build config (`tsconfig.build.json`, covers `src`): 0 errors. An earlier check used `tsconfig.json`, which does not cover `src`, so its "106 errors" count meant nothing.
- Nothing is committed or packaged, and none of it has run on a real image or video yet.

## Next for the app

1. Package 3.2.31 with the banner fix, re-render shots 12 and 18 and their videos.
2. Fix Bug 1 (multi-line import), Bug 2, Bug 4, Bug 6, Bug 7.
3. Decide where music, SFX and transition cues should live.
4. Re-test after the script-side items in `2_SCRIPT_CONTENT_QA.md` are filled in.
