# Script content QA: 03_Ayurveda_Beyond_Herbs

Source: `F:\Ai Video Production - Video\Ayurveda\4 ayurvedaaa\Script Content\03_Ayurveda_Beyond_Herbs`
Date: 2026-11-20. App-side bugs are in `1_APP_SYSTEM_QA.md`.

## Overall

The package is clean and complete for what the app needed. 38 shots, 11 scenes, 8 chapters, 31 narrated lines, 12 glossary terms, 11 sources all arrived. The script text is 958 words. Your shot prompts, voiceover and motion prompts reached the app unchanged. The items below are what is missing, unclear or contradictory.

## 1. Missing: add these and test again

| # | Missing item | Why it matters | What I did for the test |
|---|---|---|---|
| 1 | Narrator voice gender (man, woman, boy, girl). "Calm adult voice, mid register" does not say. | The video model speaks the lines itself, so the voice can change between clips. | Set to Man, marked added by QA |
| 2 | Look style ids, `shotTypePresetId`, `lightingPresetId` on all 38 shots | Your push report lists these as to-set-by-hand | Left empty |
| 3 | `cameraPresetId` and `lensPresetId` on all 38 shots | Not mentioned in your push report | Left empty |
| 4 | `cameraMovementPreset` is blank on some shots (S01-02) and "none" on others | Inconsistent; blank is ambiguous | Left as is |
| 5 | Music cue, SFX and ambience per shot, transitions, timeline (section 16) | The app has no field, so they were dropped | Not tested |
| 6 | ElevenLabs voice id, model id, output format for the Narrator | Not used now, as agreed | Empty |
| 7 | Moodboard text fields (14) | The app's moodboard has no field for them | Not entered |
| 8 | A "shots total" line in `5_Shots.md` | Causes the false "1 shots" warning | None |
| 9 | Seeker age: `baseAge` says 35, text says "ambiguous middle age" | Image model made her about 55 to 60 | Not changed |
| 10 | Where the Narrator is attached to shots as a cast member | Shot list shows only the Seeker | Voice is set per shot |

## 2. Contradictions in your files

- **Title and chapter cards say "wide, locked" but the motion prompt says "slow, steady push" and the preset is `dolly-in`.** Seen on shot 3 and the same wording on the chapter cards (shots 6, 12, 18, 23, 32). Result: the camera pushes in and the text fades by the end. If a card should hold still, set the motion prompt to "locked" and the preset to `none`.
- **Shot 33** says "slow turn of a page" with no person named, but a hand turns the page. Say "no hands visible" or name whose hand.
- **Banner prompts say "over small flame and water studio" and "chapter banner".** The words "flame and water studio" and "chapter" are likely what the model printed as extra text (shots 12 and 18). Safer wording: say only that the exact words are the only text.

## 3. Things in your content that need no change

- Brief, bible, script, shots and push report agree with each other (38 shots, 31 narrated, 304 s planned against 300 s).
- `mustAvoid` (remedies, doses, diagnosis, conditions): not violated anywhere I saw in frames or video.
- Open items from research: none.
- Map and Factions: N/A in your bible, nothing to enter.

## 4. Still to check by you

- Listen to clips 1, 2, 16 and 24: does the voice say the script lines, is it a man's voice, is it the same in every clip.
- Confirm no music is in any clip (I measured levels only).
- Proof-read the six title and chapter cards (3, 6, 12, 18, 23, 32) after the banner fix is packaged.
- Choose the final YouTube title (three options) and the thumbnail once frames are final.

## 5. Suggested script-side changes before the next test

1. Add narrator voice gender.
2. Add `cameraMovementPreset: none` and a "locked" motion prompt on all title and chapter cards.
3. Set one Seeker age and use the same number everywhere.
4. Add the preset ids you can (camera, lens, shot type, lighting).
5. Decide where music and SFX should go; give a sample cue to test with.

## Text card on a shot that already shows the title (found in the 3.2.36 export check)

Shot 3 (the title card shot) was generated with "Ayurveda: Beyond the Herbs" already written in the picture. "Place text cards" also puts the same words on V2 at 15.7–23.55 s, so the exported film shows the title twice, overlapped, at two sizes. The export is correct; the text is doubled in the source. Either leave the text card off for shots whose prompt already asks the video model to write the title, or remove the written title from that shot's prompt. (Idea: skip text cards for shots whose prompt contains the card's words.)
