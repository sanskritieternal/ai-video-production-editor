# Script Generator step 4: cast, voice and Leave out on one shot (APP-248, the rest), 2026-12-04

Branch `feat/shot-leave-cast-248c`, built and checked in a **source build** of the branch on top of main 3.2.203 (not packaged, not tagged). Run as an isolated second editor (own profile, own connection file, own debug port 39553); the owner's editor, the shared connection file and every paid provider were not touched. The text route was the real **Codex CLI** (`pipeline_text_provider_v2 = codex-agent`, Codex 0.167.0), which is the owner's own agent sign-in, not a paid API key.

## What was built

The mockup (`mockups/script-generator/05_Step4_Script_And_Shots.md`) draws a Cast row, a Voice menu and a Leave out field on each shot. Three things were missing; the other part of the row (seconds count, Redo shot, Redo all, the "In frame / Voice" line) was built in 3.2.202.

| Control on the shot card | Kept in the draft as | Written into 5_Shots.md as | New in the package format? |
|---|---|---|---|
| **In frame in this shot**: a chip for every bible character (the narrator too) and prop; click to take someone out or put someone in, for this shot only; "Back to the scene's cast" | `cast` (codes; empty follows the scene, `none` is nobody) | the shot's own `characters:` and `products:` lines | no |
| **Voice of this line**: every bible character; empty follows the script | `voice` (a bible code) | `voiceCharacterId:` and `speakerType:` (and "The character speaks the line." in AUDIO) | no |
| **Leave out**: things the picture must not show, comma separated | `leaveOut` | a new optional line `leaveOut:`, only when filled, never on a card | **yes** |

Why Leave out needed a new line: the app had a Leave out only for props and products (`ShotPrompt` had none), and the generator's own checker warns about "no ..." words in a prompt ("the image model draws what it is told about, even in a rule"), so writing "no text" into the shot's `prompt` was not an option. The app now has an optional `ShotPrompt.leaveOut` (a shared type, optional, nothing else changes): the importer reads it, the import preview counts it, `project_upsert_shots` and `project_list_shots` carry it, the Storyboard shot editor shows it, and the shot's picture prompt gets `Do not include: ...` added, the same way a prop's does (a leading "no" or "without" in an item is dropped, so "no text, no logo" reads "Do not include: text, logo.").

Also: the check of a shot now uses its own cast and voice (a line whose speaker is not in the bible is no longer an error when a voice is chosen for the shot; an outfit choice for someone taken out of the shot is an error; a chosen voice the bible no longer has is a warning); Redo shot and Redo all keep the three choices, and the prompt to the model names who is in THIS shot and, by name, who was taken out of it. The field guide (APP-269) lists `leaveOut` as written; `docs/PRODUCTION_BIBLE_FORMAT.md` describes it. **Both checkers** accept the line: the Python one (`tools/check_project.py`, generator commit `d9a768d`, local) and the TypeScript one, with two frozen parity cases (`juno:shot-leaveout`, `makar:shot-leaveout`) whose answers came from running `check_project.py` on the mutated fixtures (no new error or warning in either).

## Checked

- **Unit tests**: `shotCard.test.ts` (14: cast codes and chips, bible choices, a shot with no choice written exactly as before, leaveOut written/read back/counted, cards carry none, cast on the `characters`/`products` lines, voice on `voiceCharacterId`/`speakerType`/AUDIO, a stale voice, outfits against the shot's own cast, Redo prompt and Redo keeping the choices, the upsert tool), `shotLeaveOut.test.ts` (2), the field-guide test, the checker parity test (836 breakages, 2 new), typecheck clean.
- **Live, Script Generator** (a run with the script approved, seeded into the test editor's own IndexedDB): the three controls on shot S02-02 (screenshots `app-248-step4-cast-and-voice.png`, `app-248-step4-leave-out.png`): the kite taken out (chips Narrator off, Meera on, The Kite off; the line under the title reads "In frame: Meera. Voice: Meera."), Voice set to Meera, Leave out `no text, a logo`. The draft in IndexedDB held `cast: CH-MEERA`, `voice: CH-MEERA`, `leaveOut` and no other shot had a choice.
- **Live, Redo shot with the real Codex route**: the first Redo (before the model was told who was taken out) kept all three choices but still drew the kite from the scene's own sentence; after the by-name line was added, the second Redo (29 s) wrote "Eye-level medium close-up of Meera on the rooftop ... her gaze lifted and the loose end of her scarf rising in the breeze" and the action "Meera looks up as the wind lifts the end of her red scarf." with no kite. The three choices were still there afterwards and after a page reload.
- **The written file** (`5_Shots.md`, made by the wizard's own package code from the saved run): the S02-02 block has `characters: CH-MEERA`, `products:` empty, `leaveOut: no text, a logo`, `voiceCharacterId: CH-MEERA`, `speakerType: character`, and "AUDIO: The character speaks the line."
- **Live, import into a project** (`project_import_package` into a scratch project): the preview said `leaveOuts: 1`; after apply, shot 3 (S02-02) has characters `[Meera]`, no products, speaker `character` with Meera's reference as the voice, leaveOut `no text, a logo`; shot 4 kept `[Meera]` + `The Kite` and the narrator (the choices touched only the one shot).
- **Live, Storyboard** (screenshot `app-248-storyboard-prompt-preview.png`): the shot editor shows the Leave out field with the imported text, and the prompt preview of the shot ends "... look. Avoid: text, logo." (Gemini's wording of the line). `project_upsert_shots {shot: 4, leaveOut: "a second kite"}` set it on shot 4.
- **Live, the real generation path without a paid service**: a local stand-in for Draw Things (a small HTTP server on 127.0.0.1:7860 that records the request and answers with a 1x1 picture) was set as the image model and `project_generate_shot_images` was run for shots 3 and 4. The prompt sent for shot 3 ended "... Lighting references: Rooftop - Match location, mood, and lighting. look. Avoid: text, logo." and had a wardrobe reference for Meera but **no** props reference (the kite was taken out); the prompt for shot 4 had "Props references: The Kite - Match this prop exactly." and ended "Avoid: second kite."

## Not checked

- **Redo all with the model** (unit-tested only, it uses the same merge as Redo shot).
- **A real picture** from an image model with the Leave out line: the request text was read, no picture was judged. Image models differ in how well they follow an avoid line.
- A scene with several characters in a shot where more than one was taken out; the narrator put into a frame (unit-tested only).
- The packaged app (source build only); the generator's AI draft does not write `leaveOut` (the line is written by hand).

## Needs you

- Nothing blocks this. The row is Completed; the release (version, changelog, package) is for the release session.
- The generator folder has a local commit (`d9a768d`) on its main branch; that repository has no remote.
