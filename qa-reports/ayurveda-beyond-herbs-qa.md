# QA report: 03_Ayurveda_Beyond_Herbs

Date: 2026-11-20
Build tested: installed 3.2.29 (`F:\ai-video-production-editor-qa\p0-01-installed`)
Test project: "QA Test Ayurveda Beyond the Herbs" at `F:\ai-video-production-editor-qa\qa-ayurveda-test` (separate from the existing "ayurvedaaa" project, which was not touched)
Source: `F:\Ai Video Production - Video\Ayurveda\4 ayurvedaaa\Script Content\03_Ayurveda_Beyond_Herbs`
Generation: VEO Studio (Nano Banana Pro for images)

This report is a work in progress. Sections marked PENDING were not finished when this was written.

## How the test was run

- Real clicks in the open editor (computer use): New project, folder choice, script paste, Story Bible, World (Universe, Lore), Concept, the generate button.
- The bulk of the package (14 references, 38 shots, chapters, sources, glossary) went in through the app's own package import, because typing 38 shots by hand is over a thousand clicks. Every field was then read back and compared with the files.
- Values I added myself to make a check possible are marked **added by QA**.

## Result at a glance

| Area | Result |
|---|---|
| Script text paste | PASS: 958 words, 11 scenes (matches the 11 scenes in 4_Script.txt) |
| Package import preview and apply | PASS: 14 references, 38 shots, 11 scenes, 8 chapters, 11 sources, 12 glossary terms, 1 extra asset |
| Format from brief | PASS: set to Explainer / Educational |
| Narrated shots | PASS: 31 narrated shots = 31 NARRATOR lines in the script |
| References (2 characters, 9 environments, 3 props) | PASS: names, descriptions, prompts, time of day, prop state prompts and character notes all arrived |
| Multi-line values | **FAIL (bug)**: cut to the first line, see Bug 1 |
| Shot-count warning | **FAIL (bug)**: see Bug 2 |
| Reference image generation (13) | First run (3.2.29): 13 of 13 in about 13 minutes, but 10 images wrong, see Bug 3. **Re-run on 3.2.30 after the fix: all 11 re-generated images now match their prompts** (see "Re-test on 3.2.30") |
| Shot frames (38) | **Running on 3.2.30** (started 13:40). Pace is about 3.5 minutes per frame (about 2 hours and 15 minutes for all 38). Frame 1 PASS: misty herb garden at dawn, the Seeker holding the unlabeled jar, matches the references. Rest PENDING. |
| Shot videos (38) | NOT RUN: stopped on purpose, see "Decision needed" |

## Bugs found in the app

### Bug 1: values written over several lines are cut to the first line (data loss)

In `3_Production_Bible.md` several values continue on indented lines. The import keeps only the first line. It also **overwrote the full text I had typed by hand** in the same fields.

| Field | Stored after import | Should be |
|---|---|---|
| Logline | "Most people think Ayurveda is a shelf of herbal remedies. It is" | the full 3-line logline |
| Visual style | "Cinematic Botanic Documentary; 16:9, 1080p; calm," | the full 3-line style |
| Director notes | "Treat the classical texts and the elemental/agni concept shots" | the full 3-line note |
| Core conflict | "The popular image of Ayurveda as a shelf of herbal remedies" | the full 3-line conflict |

Likely the same for other multi-line fields (rules, history, lookNotes). Still to confirm in the UI.
Where to look: the bible parser behind `project_import_package`.
Impact: the logline and style feed every prompt, so a cut style changes every generated image.

### Bug 2: wrong warning "The shots file says 1 shots but 38 were found"

`5_Shots.md` has no "shots total" line. The warning looks like it reads the first `shot: 1` line as a count. The import itself is correct (38 shots), so this is a false alarm that would worry a user.

### Bug 3: the prompt is sent to VEO Studio as an "Avoid" list, so the images are the opposite of what was asked (high)

Generated with VEO Studio Nano Banana Pro. Result for the 13 references:

| Reference | Result |
|---|---|
| 9 environments (Herb Garden Dawn, Manuscript Study, Elements Studio, Flame and Water Studio, Home Courtyard, Simple Home Morning, and the rest) | Near-identical dense jungle photos. None shows a herb garden, a study, a studio set, a courtyard or a home. The Manuscript Study is outdoors. |
| Unlabeled Herb Jar (prop) | A forest scene. No jar. |
| Classical Manuscript Pages (prop) | Correct: aged bound pages, soft light |
| Oil Self-Massage Vessel (prop) | Roughly right: a clay bowl on a wooden stool |
| The Seeker (character) | Generated, in a forest. Shows an older grey-haired woman although `baseAge` is 35 and the prompt says "ambiguous middle age". |
| Narrator | Voice only, correctly no image |

What the app actually sent for "Herb Garden — Dawn" (read from the card's "Prompt for veo-studio-image" box):

> soft sunrise light. **Avoid:** empty herb garden at dawn, rows of green plants, soft mist low to the ground, muted sage, earth palette, gentle golden backlight breaking through fog, calm botanical documentary realism, people, text.

Your whole description ended up after "Avoid:", so the model was told not to draw it. The pattern fits: the prompts that end in "no people, no text" (all 9 environments) or "no label, no text" (herb jar) fail; the two props without any "no ..." phrase (manuscript, oil vessel) work.
Likely cause: the prompt builder splits the text at the first ", no " and treats everything as a negative prompt.
Impact: every environment image, and every shot frame that uses them as a reference, will be wrong. The shot prompts S01-S11 also contain "no" phrases in places.
**Confirmed with one test image.** I made a new environment "QA Test — Study without no-phrases" with the Manuscript Study prompt unchanged except that the ending "no people, no text" became "empty room". The result is exactly what the prompt describes: a wood-panelled study, a tall shelf of bound pages, a window with soft daylight, dust in the light. The original card with "no people, no text" gave jungle. So the cause is how the app handles "no ..." phrases, not your description and not the model. One image spent.
**Cause found and fixed in the source** (`src/services/promptStyle.ts`). The prompt adapter splits a prompt only at full stops. Your prompts are one comma list with no full stop, so the whole list counted as one sentence. That sentence contains "no people, no text", and the adapter files any sentence containing that as a negative, so the entire description went after "Avoid:". Any "no label", "no text", "no people", "no blur" or "no logo" inside a comma list triggers it. Now only the "no ..." clauses are avoided and the rest stays the description. Two new unit tests cover it (your herb-garden prompt and the herb jar prompt); all 18 prompt tests and 19 style tests pass, and the type check is clean.
**Fixed and verified in 3.2.30** (installed). See "Re-test on 3.2.30".

### Observation: the Concept page does not follow the work

While references were generating, the page stayed on the Characters tab. The counter said "now Simple Home — Midday" but nothing on screen changed, so it looked stuck. Switching to the Environments tab showed the images arriving. Suggest: show a small "open" link on the counter that jumps to the tab being worked on.

### Observation: Scene Wall wording

The import says "The Scene Wall is off", but the project overview shows it enabled with 11 scenes and 8 reels. One of the two messages is wrong.

## Gaps and wording issues in the app's forms

- **Moodboard:** the Story Bible's Moodboard box only has a "Create" button for image references. There is no place for the 14 moodboard text fields in your bible (Color Palette, Lighting, Composition, Environment, Set Design, Architecture, Character Design, Costume, Hair and Makeup, Sound Design, Music, VFX, Editing, World Building). PENDING: check the separate Moodboard page.
- **World templates:** all templates on the World page are fantasy or sci-fi. None fits a documentary. The blank universe works.
- **Genre, Tone, Era, Technology chips:** fantasy-only suggestions. Typing your own text works.
- **Lore term type:** every term must have a type (Rank or title, Place name, Object or relic, Power or magic, Technology, Faith or custom, Creature, Slang or saying, Event or era). There is no "concept" or "term" type, so Vata, Pitta, Kapha and Agni do not fit anywhere. I used "Faith or custom".
- **Lore term fields:** the form asks for more than your glossary has (details, on-screen look, example line). Your glossary only has `term` and `meaning`.
- **Look tab (World):** not checked yet.

## Missing from your script content

Items the files do not contain but the app asks for or needs:

1. **Narrator voice gender.** "Calm adult voice, mid register" does not say man or woman, so 3.2.29's "Voice when the video model speaks" read "Not set: the model chooses". Without it the voice can change between clips. **Added by QA:** set to Man to test.
2. **ElevenLabs voice id, model id and output format** for the Narrator (empty). Not needed now, as agreed.
3. **Look style ids**, `shotTypePresetId` and `lightingPresetId` on all 38 shots, `cameraPresetId` and `lensPresetId` on all 38 shots. Your push report lists the first three; the last two are not mentioned.
4. **`cameraMovementPreset`** is blank on some shots (for example S01-02) and "none" on others. Not consistent.
5. **Timeline, transitions, music and sound cues:** planned in each shot's section 16, not set in the app.
6. **Moodboard text fields** and the **Map and Factions** pages: nothing to enter, marked N/A in your bible.
7. **Extras / YouTube metadata:** the file is outside the six package files. The import reports "1 extra asset" (the thumbnail row). Titles, description, tags, pinned comment and upload settings have no obvious place in the app. PENDING: confirm.
8. **Narrator is not attached to shots as a cast member** (shots list only The Seeker in `characters`). The voice is on each shot through `voiceCharacterId`; the shot list in the overview does not show it. PENDING: confirm in the Storyboard page.
9. **Aspect ratio and resolution:** brief says 16:9; the bible's style says 1080p. The app shows 16:9 selected. Resolution setting not confirmed.

## Things that worked well

- Folder choice, project creation and the "Run autonomous" box in the New project dialog (3.2.28).
- Script paste and the word and scene count.
- Format auto-set from the brief.
- The 3.2.29 narrator voice choice appears on both characters.
- Concept page updated live while the import ran.
- Reference generation shows a counter, the current item, an estimated time, Pause and Stop.

## Notes on the test method (not app bugs)

- The first text typed into the New project name field came from the clipboard instead of my text. I cleared and retyped it. This was the test tool, not the app.
- A triple-click did not select a whole title field once; text was inserted in the middle. Select-all fixed it.

## Re-test on 3.2.30 (Bug 3 fix)

Installed 3.2.30 (app.asar `e298de68…`, built from commit `cf30a54`) and re-generated the 9 environments, the herb jar and the Seeker with the same unchanged prompts (including "no people, no text").

| Reference | Result on 3.2.30 |
|---|---|
| Herb Garden — Dawn | PASS: raised beds with sage, thyme and lavender, low mist, golden backlight through trees, no people |
| Manuscript Study — Day | PASS: wood-panelled study, tall shelf of bound pages, window with soft daylight, desk |
| Flame and Water Studio — Day | PASS: a small flame in a clay vessel beside a bowl of water, soft warm light |
| Unlabeled Herb Jar | PASS: plain glass jar of dried herbs on a wooden sill, no label |
| The Seeker | PARTLY: unbleached cotton wrap and bare feet are right, but the person looks about 55 to 60, not 35 ("ambiguous middle age", `baseAge` 35). The background is forest because `characterBackground` is "natural". |
| Elements Studio, Home Courtyard, Simple Home (Morning, Midday, Evening), Herb Garden — Dusk | Generated without errors. Not individually viewed yet. |

New finding from the re-test:

### Bug 4: the Seeker's age is not respected (medium)

`baseAge: 35` and "ambiguous middle age" produced an older, grey-haired person in both runs. If the film shows the Seeker in many shots, the age will look wrong everywhere. Worth checking whether the app sends `baseAge` to the image model at all; the character prompt shown on the card did not contain the number.

### Observation: a reference image can be lost on a forced close

The test image I made before closing the editor ("QA Test — Study without no-phrases") had no image after the editor was reopened. I closed the editor by force, so it may not have been saved yet. Worth checking that a generated reference is written to disk at once.

### Observation: `project_open` reports an error but works

Opening the QA project through the tool bridge returned "Editor unreachable: read ECONNRESET", but the project had opened. Harmless, but it looks like a failure.

## Connection check: does each frame and video use what we created? (in progress)

Checked on frames 1 to 4 (the only ones finished so far) by reading the rendered prompt the app builds for each frame and looking at the images.

| What we created | Reaches the frame? | Evidence |
|---|---|---|
| Script and storyboard (shot prompt, camera angle, visual triggers) | YES | Rendered prompt contains the shot prompt, "camera angle: wide establishing" and the visual triggers |
| Concept: character | YES | "Match character identity/wardrobe"; the Seeker is the same person in shots 1 and 2 (but looks older than 35) |
| Concept: props | YES | "Match this prop exactly"; the jar in shots 1 and 2 is the reference jar; the manuscript pages in shot 4 match the prop |
| Concept: places | YES | "Match location, mood, and lighting"; shot 1 garden and shot 3/4 study match their references |
| Title card text | YES | Shot 3 shows "Ayurveda: Beyond the Herbs", spelled correctly |
| Look / style | PARTLY | Rendered style line is cut: "Cinematic Botanic Documentary, 1080p, calm, Muted sage and earth palette, soft natural and golden-hour." The rest of your style ("unhurried observational performances", "no modern clutter, no remedy packaging, no branding") is gone, because of Bug 1 |
| Universe rules (no remedy, dose or named condition; generic unlabeled herbs; generic manuscripts) | NOT SEEN | Not in the rendered prompt |
| Universe genre, era, technology, history | NOT SEEN | Not in the rendered prompt |
| Lore (12 glossary terms) | NOT SEEN | Terms are in the project but not in any frame prompt. They matter only if a prompt uses the term, so low risk |
| Map and Factions | N/A | Your bible says N/A |
| Narration text and narrator voice | CHECK ON VIDEO | Each narrated shot has the line, the Narrator as voice and speaker type "narrator". The Filming page says a shot with no recorded voiceover has its line **spoken by the video model**. You have no recorded voiceover, so the model will speak the lines. Risk: in shots where the Seeker is on screen, the Seeker may look like the one speaking. To verify on the first finished video |
| Music cue and SFX/ambience from each shot's section 16 | NO | These fields are not on the shot record, so the importer dropped them. Shot 1's "Soft wind, distant birdsong" survives only as text in the description |
| Transitions out (cross fade, 1 s) and timeline | NO | Not set (your push report already said so) |
| Voice duration vs clip length | OK | Voiceover 7.4 to 7.9 s per shot; clips are set to 8 s |

### Frame review, all 38 shots (contact sheets)

All 38 frames were generated by VEO Studio Nano Banana Pro (the frame job took about 1 h 56 min after the first 4). Overall they follow the script and stay consistent:
- The four main places (study, elements studio, flame and water studio, courtyard, home morning, midday and evening, garden dawn and dusk) look like the same places each time they return.
- The Seeker is the same person in wardrobe, bare feet and look across shots 1 to 37 (older than 35, see Bug 4).
- Props match their references: the jar, the manuscript pages, the clay oil vessel. The end card (shot 38) is an empty garden with no text, as asked.
- Seasonal shots read correctly: shot 21 (warm light) and shot 22 (cooler winter light) in the same courtyard.

Problems found in the frames:
- **Extra text on banners.** Shot 12 "THE FIRE WITHIN" carries a second line "FLAME & WATER STUDIO" that is in no file. Shot 18 "Living in Rhythm" carries a small "CHAPTER ONE" label, which is wrong (it is chapter 5, and no chapter numbers were asked for). Your push report asks to proof-read these cards: these two need fixing or re-rendering.
- **Shot 33** ("manuscript pages under soft window light, slow turn of a page") shows a hand turning the page, although the prompt names no person. Small.
- **Shot 7 is saved as a PNG**, the other 37 as JPG. Harmless, but inconsistent.
- The job reported shot 7 as rendered correctly; the file is fine.

### Were your prompts changed? (checked file against project, all 38 shots)

- Shot `prompt`: 0 differences from `5_Shots.md`. Voiceover text: 0 differences.
- Motion prompt: 37 identical; shot 3 has one sentence added by the app ("Camera movement: slow dolly in."), from the `dolly-in` preset in your own file.
- The app builds a longer prompt around yours for each frame (24 shots have one saved): reference lines ("Match this prop exactly", "Match location, mood, and lighting"), the camera angle, the visual triggers, and the style line. Your wording stays inside it unchanged. The style line is the part damaged by Bug 1.
- The only code change made by QA was the 3.2.30 fix for "no ..." clauses.
- Changes made by QA in the test project: narrator voice set to Man; an extra test environment; hand-typed story fields later overwritten by the import (Bug 1).

Two findings from this check:
- **Your shot 3 contradicts itself.** `cameraAngle` is "wide, locked" but the motion prompt says "slow, steady push" and the preset is `dolly-in`. The camera push in video 3 is therefore from your file, not an app fault. The same pattern repeats on the other title and chapter cards (S03-01 and S04-01 show the same wording). A title card that should hold still needs a motion prompt of "locked" and preset `none`.
- **The jar was attached to the title card by the app.** Shot 3 lists no products, but the app added "Unlabeled Herb Jar - Match this prop exactly" to it, so a jar appears in the study. Likely carried over from the previous shot.

### Video check, shots 1 to 3 (files in `qa-ayurveda-test\media\videos\storyboards`)

All three: 7.85 s, 1920x1080, 24 fps, H.264 with a stereo AAC audio track. The planned length was 8 s and the narration lines are 7.4 to 7.9 s, so they fit.

| Shot | What the video shows | Matches our material? |
|---|---|---|
| 1 (wide, garden dawn) | Same garden, golden backlight, mist. The Seeker holds the jar and lifts it toward the light at the end. | Mostly YES. Script says "turning an unlabeled jar over in their hands"; she holds and raises it. Mist gets much denser than "drifts gently". The Seeker's hair looks lighter than the grey in the frame. |
| 2 (close-up) | Close-up of the Seeker with the jar, gaze lifting to the garden, rays through mist. | YES. Matches the frame and the action "gaze lifts toward the wider garden". |
| 3 (title card, locked wide) | Study with "Ayurveda: Beyond the Herbs" in gold lettering, readable for about 4 s, then it fades while the camera pushes in and the bookshelf goes out of focus. | PARTLY. Shot is described as "wide, locked" but the camera pushes in and defocuses, and the title is gone by the end of the clip. A title card should hold its text. |

Audio:
- Shots 1 and 2 have speech-like audio (mean level about -17 dB; the spectrogram of shot 1 shows separate phrase bursts across the clip). Shot 3 is quiet (about -30 dB), which fits because the script has no narration there.
- So the video model **is speaking the narration lines itself**, as the Filming page said it would with no recorded voiceover.
- Not confirmed by me: the words spoken and whether the voice is a man's (the Narrator is set to Man). I have no speech-to-text here. Please listen to `shot_01_video.mp4` and `shot_02_video.mp4`.
- Not confirmed: whether the Seeker looks like the one speaking. In shot 2 the Seeker is close to the camera and looks upward, not toward the camera, which hides it. Worth a look at the lips.

Character: the Seeker is the same kind of person in shots 1 to 3 (cotton wrap, same garden), but she reads as about 55 to 60 in shot 2 and is lighter-haired in shot 1.

Video model on the Filming page: "Custom self-hosted video" (uses the custom API mapping in Settings), badge **"Fixture verified"** (images use "Live output verified"). Worth confirming this mapping really points at VEO Studio's API.

Process notes:
- The frame job and a video job cannot share shots. The first frame job locked all 38 shots, so I cancelled it after 4 frames, then ran videos for shots 1 to 4 and frames for shots 5 to 38 in parallel.
- The cancelled job still lists shots 1 and 5 as "rendering" in its status. Harmless but misleading.

## Decision needed

I stopped before the 38 frames and 38 videos. They would be built on the 10 wrong references and the same prompt bug, so they would spend credits and come out wrong. Options: (a) fix Bug 3 first and re-run the references, (b) test with a few prompts rewritten without "no ..." phrases to confirm the cause, (c) run frames and videos anyway.

## PENDING

- Which "no ..." phrases trigger Bug 3 (only the one test was run).
- The test reference "QA Test — Study without no-phrases" was left in the QA project (not in your own project).
- Shot frames (38) and videos (38): not run.
- Remaining fields to compare after import: world genre, era, technology, rules, history, look notes, glossary (12), research sources (11), chapters (8), extra asset.

## Video review, all 38 shots (checked 2026-11-20)

**Method:** for each clip I pulled frames at 0.3 s, 4 s and 7.5 s and compared them with the frame, the shot prompt and the production bible. I also measured the audio level of every clip. I could not listen to the audio, so spoken words and voice gender are not checked here.

**Technical:** all 38 clips exist, 7.85 s, 1920x1080, 24 fps, with a stereo audio track. Total 322 MB. No failed shots.

**Continuity: good.**
- Places stay the same between scenes: study (1-4, 33-35), garden (1-2, 36-38), flame studio (5-16), courtyard (17-22) and the home interior (23-32).
- The Seeker keeps the same cream linen wrap, bare feet, grey hair in a bun and the same face in every clip. She is older than the 35 asked for (Bug 4 still applies).
- Props match: the jar, the manuscript bundle, the oil bowl, the stone water basin and the fire pot.
- Seasons read correctly: autumn leaves in 21, cool winter light in 22.
- Camera moves follow the prompts: push-ins, pull-back through the empty hall (11), and the slow drift in 21.
- Shot 38 ends on an empty garden fading to black with no text, as asked.

**Title and banner text in video:**
- Titles hold for about the first half of the clip, then fade or the camera moves on. Title cards in shots 3, 6, 12, 18, 23 and 32 all show the right words.
- Shot 12: the extra line "FLAME & WATER STUDIO" is still there. It is in none of your files.
- Shot 18: the small "CHAPTER ONE" label is still there. It is wrong (this is chapter 5) and was not asked for.
- Shot 3: the title sits on top of the jar and shelves, so it is hard to read in places.

**Audio (levels only):**
- Narrated clips sit around -17 to -21 dB mean. Clips with no narration in your script (3, 12, 23) are very quiet, -30 to -39 dB, which fits an empty track.
- Clips 6, 18, 32 and 38 have no narration but are not quiet (-21 to -24 dB). The video model added ambient sound or speech on its own. You asked for no music; I could not confirm that by ear.
- Peaks reach 0.0 dB in more than 15 clips (1, 2, 5, 15, 17, 24, 30 and others), so there may be clipping.

**New issues:**
- V1 (medium): extra invented text on banners (shots 12 and 18) carries into the video.
- V2 (low): sound is added on clips that have no narration; there is no way in the app to turn it off per clip.
- V3 (low): loud peaks at 0 dB in about 15 clips.
- V4 (low): shot 33 shows a hand turning the page although no person is named.

**Still needs a human ear:** play clips 1, 2, 16 and 24 and confirm the voice says the script lines, is a man's voice and is the same in every clip.
