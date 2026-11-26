# Generator test: "Juno and the Silent Bell" (2026-11-25)

A fresh project made with the Script Generator (`D:\AI Video Production Editor Script Generator Main Files`, project `04_Juno_And_The_Silent_Bell`), then imported, filmed through VEO Studio and exported in the installed app (QA copy, build 3.2.86). Folder: `F:\ai-video-production-editor-qa\qa-juno-bell`.

| | |
|---|---|
| Kind | 3D family cartoon, niche Cartoon, structure Character_Story |
| Size | 15 shots × 8 s planned, 9 scenes, 7 chapters, 120 s planned |
| Cast / places / props | Narrator (woman, voice only), Juno (girl), Bolt (boy), Mother Sparrow / 3 / 3 |
| Checker | 0 errors, 13 warnings (explained in the project's `6_Push_Report.md`) |
| Result | 15 clips, 7.85 s each, with sound. Export 1:57.77, 1920×1080, video and sound (mean −23.6 dB, peak −1.7 dB) |

## Checked in the app

| Earlier finding | Result |
|---|---|
| QA-09 "shots total" warning | Import showed no warning at all. The package had no such line; the false "1 shots" warning was not tried again. |
| QA-01 narrator and speaker gender | The Voice setting of Narrator, Juno and Bolt read "From the description (woman / girl / boy)": the app took it from `voiceNotes`. |
| QA-05 music cue and SFX | The Filming page says "Planned: 9 music cues, 15 sound effects, 15 transitions": one cue per scene, one SFX line per shot, as written. Not made (no key). |
| Import counts | Preview matched the files: 15 shots in 9 scenes, 13 narrated, 4 characters, 3 places, 3 props, 7 chapters, 12 moodboard notes. |
| Narrator question | Asked on the first Film while Voice was "Automatic"; "Video model speaks" chosen. |
| 3.2.39 fresh clips | Check sound ran on all 15 ("Sound checked on 15 clips") and Export to Timeline took all 15, including two clips filmed in the same session. |
| 3.2.40 Export page | Range "Entire sequence", length 1:57:22, file name `qa-juno-bell` (the folder name, not the project title). |
| Title card | One title, drawn by the video model (`drawn: video`) and visible once in the export. The app's "Place text cards" was not used. |

## Findings

### App
1. **A prop reference image can hold people.** The Juno's Handbell image shows a girl, an old man and a small child with the handbell. The one-character rule of 3.2.42 covers character references only.
2. **Bolt drifts between shots.** Even with the lock "copper quills, round glass eyes, brass wheels" in every prompt, Bolt is a different shape in shots 10, 11 and 13 (barrel body, blurred or gold quills) and has an odd mechanical arm in shot 5. The Gemini continuity review (needs a key) would flag it.
3. **A reference was attached to a shot that lists no characters.** Shot 2 (the clock face, no characters) got the Mother Sparrow image as a context image. Not yet understood.
4. **Extra pigeons** appear in the bell room frames (5 to 7); the prompts do not ask for them.
5. **A "1 failed" label** shows in the page header after the references and frames were made. Not yet found what it refers to.
6. **Shot descriptions still say "STATUS: Planned, unrendered."** after the clip is filmed. The status line comes from the package and is never updated.
7. **The Export file name comes from the folder name**, not the project title.

### Generator
8. **A short film cannot meet both the chapter rule and the YouTube rule.** A seven-beat structure needs 7 chapters (checker error), and YouTube needs each chapter to be at least 10 seconds (checker error). With 8-second shots every beat needs two shots, so a seven-beat structure needs at least 14 shots. The first version (12 shots) failed; the project was lengthened to 15.
9. **The doubled-title warning ignores `drawn:`.** A card marked `drawn: video` with its words in the prompt is correct per `Structures/README.md`, but the checker warns anyway.
10. **The structure share warnings cannot be met on a short film.** A beat of two shots is 13% of 15 shots; Cold open and Tag and close ask for 4–6% and 5–7%.
11. **Narrated shots on invented story lines "cite no source".** The story's own canon (`S0`) has no URL, so nothing can be cited. The warning is expected for fiction.

## Fixed afterwards (3.2.91, app findings only)

| Finding | What changed |
|---|---|
| 1 Prop picture with people | A prop or product reference asks for the object alone (unit tests; not regenerated yet). |
| 3 Sparrow attached to the clock shot | Cause found: the fallback text match used the words of a character's description ("soft", "round", "still"). A character is now matched by name or tags only (unit test with this film's sparrow and clock shot). |
| 6 "Planned, unrendered" status | Dropped on import; other STATUS lines are kept (unit test). |
| 7 Export file name | Starts from the project title; a typed name is kept (unit test). |

Not fixed: 2 (Bolt drift: needs the Gemini review and a key), 4 (extra pigeons), 5 (the "1 failed" label could not be reproduced after the editor restarted). The generator findings 8 to 11 are waiting for your approval.


## Retest in the packaged 3.2.91 (2026-11-25)

| Fix | Result |
|---|---|
| Prop picture without people | A **fresh** prop ("Test Brass Handbell", first generation): the handbell alone on a stone ledge, no people (checked). **Generate again** on the three existing props gave the same people back (checked): the app hands the old picture to the model as a reference, so the fix cannot undo a picture that already has people. |
| Character matched by description words | Not shown by the live run: shot 2 kept its earlier saved context (the sparrow was stored on the shot as "listed" before the fix), and a new prop was attached to it instead (see finding 12). The unit test with the sparrow and the clock shot passes. |
| Export file name | The Export page showed "Juno and the Silent Bell", changed from the folder name `qa-juno-bell` (checked). |
| "STATUS: Planned" dropped on import | Not retested live (needs a new import; unit-tested). |
| "Place text cards" on the title shot | The button was disabled: 0 cards found (finding 13). |

### New findings
12. **A prop is attached to a shot by shared style words.** The new prop's description ended in "polished 3D family animation look"; the words "family" and "animation" in shot 2's prompt made the app attach it to the clock shot. The description rule of the free-text fallback (3 shared words) is still active for props, products and places; 3.2.91 only removed it for characters. Context saved on a shot before a fix also stays: shot 2 still lists the sparrow.
13. **The app finds no text card in a generated project.** It looks for a prompt that starts with "banner", "title card", "card" or "title" and has the words in quotes. The generator's card prompts start "the words ..." and must not contain "banner" or "title card" (QA-14), so "Place text cards" shows 0 cards, and the `drawn: video` / `drawn: app` choice written in the `CARD:` line is never read.
14. **Generate again reuses the old picture.** See the first row above; there is no way to start a reference over without deleting its picture first.

### Fixed afterwards (3.2.92)

| Finding | What changed |
|---|---|
| 12 Prop attached by style words, wrong match kept | Props, products and characters match by name or tags (tags that repeat the style line or the time of day are ignored); places ignore look words; the app's own saved context is worked out again each time. Checked live in 3.2.92: shot 2 now keeps only its own place; the sparrow and the test handbell are gone (two follow-up fixes were needed after the first retest). |
| 13 No text card found | A package's `CARD:` line and its `drawn:` value are read on import; `drawn: app` cards are found without a banner word. Checked in the packaged 3.2.92: `drawn: app` gave "Place text cards (1)", `drawn: video` gave 0; the "STATUS: Planned" line was gone from all 15 shots. |
| 14 Generate again reuses the old picture | New "Start over from the text" in the ⋯ menu. Checked live on The Great Bell: no people in the new picture, but the model dressed the room with cartoon birds, so the picture is still not "the bell alone". |

### Generator changes made (approved: "work on this")
Checker, brief workflow, changelog and `QA_LESSONS.md` (QA-23 to QA-28) in `D:\AI Video Production Editor Script Generator Main Files`; all four projects report 0 errors and Juno is down from 13 warnings to 1.
## Card test in the packaged 3.2.92 (2026-11-25)

The Juno package was imported again with the title card set to `drawn: app` and a prompt without its words, the plate was made again, shot 3 was filmed again, "Place text cards" was run and the film exported.

| Step | Result |
|---|---|
| Import | "Place text cards (1)"; the title shot becomes an app card (checked). |
| Plate (the frame without the words) | **Not clean.** The model wrote "SUNRISE SQUARE" in large letters over the square, twice, with and without the words "clear empty space" and "no lettering" in the shot prompt, and the filmed clip kept it. The plate prompt already says "empty background plate with nothing written on it" and "no text, no letters". |
| Place text cards | "1 text card drawn on the Timeline" (checked, after the project was reopened). |
| Export | The app's card is in the film: Georgia, upper middle, once, for the whole shot (checked). The file is named "Juno and the Silent Bell.mp4" (the 3.2.92 name). The timeline still held the old shot 3 clip, so its baked-in title (bold, at the bottom) showed as well. |

### New findings
15. **The model paints lettering on a card plate.** The new plate and clip carried a made-up title, so "title appears once over a clean plate" could not be reached with VEO Studio Nano Banana Pro. Ideas: leave the location name out of the labels sent with the reference images for a card shot (the made-up words look like the place name, "Sunrise Square"), send no context images at all for a card plate, or paint the plate in a first pass and let a second pass remove writing.
16. **Export to Timeline adds the clips again.** After shot 3 was filmed again, Export to Timeline put 15 more clips on the Timeline (30) instead of replacing shot 3's clip. Undo brought back 15, but then "Place text cards" found no clips until the project was reopened.
17. **An app card does not warn when the shot already has a clip with the words in it.** `drawn: app` means "the picture has no words", so the "Title may already be in the picture" question is not asked, even for an old clip that has them.
### Fixed afterwards (3.2.96, findings 15 to 17)

| Finding | What changed |
|---|---|
| 15 Lettering on the card plate | A second pass takes every word out of the finished plate. Checked live: the first plate had "SUNRISE SQUARE" in the corner, the cleaned one had none; the film shows the app's title once. |
| 16 Export to Timeline adds the clips again | It asks "Replace those clips / Add after"; Replace swapped 15 clips and left 15 (plus the card). Checked live. |
| 17 No warning for a picture not made as a plate | Shots record that their picture was made as a plate; an app card on any other picture asks first (unit tests; the shot checked live had a plate, so no question). |
| New: the export used the first clip of a shot filmed again | The saved file of a re-filmed shot is `shot_NN_video_vN.mp4`, not `shot_NN_video.mp4`. Export to Timeline and Check sound now use the numbered file. Checked live: the export shows the new clip. |

## Listening check by machine (2026-11-25)

Nobody listened to the film; the 15 clips were checked by measurement and transcription instead (faster-whisper "base", run on this PC, no keys).

- **Every narrated line was spoken, nearly word for word.** 13 of 13 narrated shots matched the script (similarity 0.71 to 1.00; 9 of them 1.00). Differences are spelling ("Pennywhistle" heard as "Penny Whistle") and a shouted "Heave! Ho!" heard as "Heeeyve! Oh!". In shot 5 Bolt's "Juno" was heard as "you know" (may be the recogniser or the voice; worth one listen). The two card shots (3 and 15) have no speech.
- **Voices by pitch:** the narrator (woman) about 208 Hz over four clips, Juno (girl) about 320 Hz over five, Bolt (boy) about 344 Hz over four. The narrator is clearly adult and female and the two children sit higher; girl and boy overlap, so pitch cannot tell them apart. Three clips sit well off their speaker's usual pitch (shot 8 Bolt 262 Hz, shot 14 Juno 262 Hz, shot 1 narrator 254 Hz); the pitch estimate can jump an octave, so these are the ones to listen to.
- **An early worry was wrong:** a crude loudness measure suggested some lines were rushed or cut (shot 9: 18 words in 3.7 s); the transcript shows all 18 words are there.
- Not covered: whether the same character sounds like the same person from clip to clip, and the sound effects and music (no key, nothing was made).

## Prop pictures rebuilt and retested (3.2.98, 2026-11-26)

The bell, nest and handbell kept coming back as scenes with people, birds and made-up titles through about ten builds of word changes. This round started by reading what the app really sent to the image service (the prompt text only, read from the app's own process in a second editor on a copy of the settings).

- **Cause found.** The object was about 15 words at the end of a prompt of about 120, behind a long style block, the film's own "never show" list (it named birds) and look notes that named a title card. The rule that asked for "one object only" switched itself off because a prop's text had the word "family". The app also reordered the prompt and put the object last.
- **Fix (3.2.98).** The prop and product picture is built like the character picture: the object, the look, a plain background, framing, "Only this one object is in the picture", locks, and the new **Leave out** text. It is sent as written, and the card's prompt panel shows the same text. The generator got a checker warning with the reasons (people words, style line, place, text words, "no ..." rules, more than 30 words) and the `leaveOut` column.
- **Result.** 3 props (the great bell, the nest, the handbell) twice each with the real image service: all six pictures are one object alone on a plain light backdrop, with no people, birds, animals, text or scene. The sent prompt began with the object and ended with the "Only this one object" line.
- Not covered: other styles and image services, the Leave out field in a live picture (unit tests only), a project with many props.

## Not tested (needs keys or was not done)
Real music and effects, Record narrator, Check frames, the Gemini continuity review and Marketing images (no keys); "Place text cards" was tried with `drawn: app` (see the card test).
