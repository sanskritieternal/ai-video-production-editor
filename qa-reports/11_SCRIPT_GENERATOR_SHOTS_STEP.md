# Script Generator, phase 2, fifth part: step 4, second half, the shots (2026-11-27)

Branch `feat/script-generator-library`, on top of the script step. Not released, no version bump, no tag. Tracker row APP-147.
Still no real model has been tried on any step.

## What was built

| Part | Where |
|---|---|
| The checker brought in line with the generator's new spoken-card rules (`cardNarration`): the end card stays silent, a card is silent when the brief says off or says nothing, a spoken card needs the narrator's voice fields, must start with the title, and must not say "Chapter N"; the frozen Python answers were made again, with 15 new breakages | `checker/structure.ts`, `checker/frozen/mutations.json` |
| Shot types: a draft for each narrated shot (prompt, action, camera, lens, lighting, movement, music, sounds, transition, extra sources), and the shots of a run (drafts, who draws card words, thumbnail shot) | `types.ts` |
| The shot list made from the script (narrated shots, title card, banners, end card, labels `S01-01`, seconds, lines shared among a scene's shots one speaker to a shot), the text of `5_Shots.md` with the 28 fields, the sound lines and the sources, the thumbnail row, the checks (the generator's checker on the whole package), the prompt and the strict reading of the answer for one chapter, approve and reopen | `shots.ts` |
| The bible's registry (first appearance, "Chapter 2 / Scene 3", the narrator "(voice)") and marketing row | `bible.ts` (`registryOf`), `shots.ts` (`bibleTextOf`) |
| The Shots screen under the script (once the script is approved): per chapter a card for each shot with prompt (word count), action, key message, angle, presets, yaw and pitch, movement, music, sounds, transition; card words drawn by the video model or by the app; thumbnail shot; checks; approve; copy and download | `ShotsStep.tsx`, `WizardWorkspace.tsx` |
| Step 4 shows as done once the shots are approved; reopening the script, bible, research or brief reopens them | `script.ts`, existing reopen functions |

How it behaves:

- A card is made by the app: still camera (`none`, "locked"), no characters, the words on its `CARD:` line; a spoken card (title, then the chapter's one-line preview) gets the narrator's voice fields.
- The model writes only narrated shots. Preset words ("Dolly In", "Close Up") become ids; unknown ones are blank and reported; yaw and pitch are held to -180..180 and -60..60; an answer for a shot outside the chapter is left out; an answer with nothing usable changes nothing.
- A narrated shot with no prompt yet is one error line ("5 of 5 narrated shots have no picture prompt yet") instead of dozens of per-shot errors.
- The music cue is written once per scene, on its first shot.

## Unit-tested

- `shots.test.ts` (12 tests): the shot list and labels; spoken cards and `cardNarration: off`; lines shared among shots; the text of `5_Shots.md` (fields, card lines, voice, sound, sources); cards drawn by the app; a fully written film has no error; the generator's rules show on the screen (locks not repeated, 45-word prompt, unknown speaker); registry, thumbnail row and chapter ranges; the prompt; the answer reader; one round trip and its failures; approve and reopen from every earlier step.
- Checker: 834 breakages (819 + 15 new) equal to the updated Python; the 7 real projects unchanged.
- `npm test`: 2315 tests, 2314 pass, 0 fail, 1 skipped (not a new test). `npx tsc -p tsconfig.build.json --noEmit`: clean.

## Seen working live (browser pane, dev server of the worktree)

Canned model answers (no key here), on the run from the script step (Sanatan niche, Story arc, 8 chapters).

| Check | Result |
|---|---|
| Approve the script: the Shots screen appears below it | Yes |
| "14 shots: 8 narrated and 6 cards" | Yes |
| Draft the shots of all 8 chapters (one request each): 8 of 8 written, presets turned into ids, no error | Yes |
| The checks show only warnings (locks not repeated in the stub's prompts, cards with a preview and no source, beat shares); Approve is enabled | Yes |
| Approve: step 4 shows done; after a reload the run is still approved with 8 drafts | Yes |
| The bible text has the registry (first appearance and "(voice)") and the thumbnail row | Yes |
| Reopen the shots: step 4 loses its tick, the script stays approved | Yes |
| Typing in a prompt box updates the screen | Yes |

## Found while testing (and fixed)

- A spoken title card made the generator's checker count it as a narrated shot with no sound line, so spoken cards now get the scene's music cue (a card is the scene's first shot) and a sound line.
- A text-editing slip had removed a word boundary from the narrator test in the registry; the unit test caught it.

## Seen working live, second pass (2026-11-28, browser pane, three runs made in code and opened in the Wizard)

| Case | Result |
|---|---|
| Film under 90 seconds (64 s, Story arc): 8 shots, no cards, no card choice on the screen, no error, no warning, Approve enabled | Yes |
| Cards drawn by the app (128 s): 16 shots, 3 cards, `CARD: title | "Why Kites Fly" | drawn: app`, the title is not in the prompt, no error | Yes |
| Two speakers in one scene (narrator, then Meera): two shots, `CH-NARRATOR` / narrator then `CH-MEERA` / character, the screen shows "Spoken by MEERA", no error | Yes |

Still not checked: a real model, narrow windows, Copy and Download in the desktop app, and the folder import in the packaged app.

## Not checked

- A real model: whether it repeats the locks, keeps to 40 words, and picks sensible presets.
- A film under 90 seconds (no cards) and cards drawn by the app, live (unit-tested); several speakers in one scene; the screen at narrow widths; Copy and Download in the desktop app.
- The model's answer for the cards' sources: the warning for a card's preview line asks you to write the sources or "No factual claim" by hand.
- Step 5 (final check and package), step 6 (extras), the import into a project, the music style list and the MCP route are the next releases.
