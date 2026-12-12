# Plan 52: cartoon style drift in Filming

Status: steps 0 to 7 done (live through the editor on 2026-12-12; clips seen as still frames, voice not heard; the owner plays the cut and signs off), step 8 not started; step 0, 1 and 2 done earlier; step 4 code built 2026-12-12 on branch `claude/plan52-step4` (APP-731), unit-tested only: P0-1, P0-2, P0-3, P0-4 and the P2-2 regression test (it failed on the code before the fix). Not built: P1-1 (a negative line would put "photorealistic" back, against P2-2), P1-2, P1-4. Not done: step 3 (one-shot live test), step 5 (matrix) and step 6 (re-film) need VEO Studio credits and the owner; steps 7 and 8 after them. Date: 2026-12-08, updated 2026-12-12.
Owner decisions are marked **Owner**. Each step ends with a gate: the next step starts only when its gate passes.

## Problem

In the project "The Jar That Lied" (Visual Style: "Bright 2D cartoon"), Script, Concept and Storyboard are cartoon. The clips made in Filming with VEO 3.1 Lite (VEO Studio hosted) come out photorealistic and unrelated to the storyboard frame. Twelve clips are affected (shots 1.1 to 3.2 in the Filming grid). Shots 13 to 20 were not filmed.

## Evidence

- Source: the root-cause note in Downloads ("Cartoon style drift in Filming: root cause and fix plan", 2026-12-07). Its code claims were checked against `origin/main` (e64ff1d6) on 2026-12-08:
  - `src/services/promptStyle.ts` line 332: the style lock applies only when `kind === 'image'`.
  - `src/services/filmingAnchors.ts` line 23: "Keep the same people, place and objects as in the reference images."
  - `src/utils/motionPromptRequest.ts` line 15: fallback "Cinematic, photorealistic".
  - `src/workspaces/ProjectHubWorkspace.tsx` around line 9278: the video prompt is built without the style lock.
- New finding (not in the note): the three saved VEO endpoints are **Custom JSON**, not OpenAI-compatible. Their request body has no image field.
  - In `src/services/endpointRunner.ts` (line 93), a Custom JSON endpoint takes a start frame only if its body contains `{{imageBase64}}`. Ours doesn't.
  - In `src/services/endpointPages.ts`, `endpointVideoInput` then drops the start frame without an error.
  - So the clips were most likely sent as text only. That matches the photorealistic output.
- Earlier in this work the cards were described as already using the hosted support. That was wrong: the conversion to OpenAI-compatible (the console script given in chat) has not been run.

## Owner decisions

- **O1.** Convert the three saved endpoints to OpenAI-compatible (base `https://api.veostudio.net/v1`). This is a settings change in the editor. It stays with the owner: the owner runs the script and enters the keys.
- **O2.** Which shots to film for the test matrix. Default: 1.1, 2.2, 2.5, 3.1 and the end card (shot 20).
- **O3.** Whether to spend credits on the matrix (about 5 clips at 6 seconds each) and on the full re-film (20 clips). Each batch is confirmed before it starts.
- **O4.** Whether the 12 realistic clips are kept as a record or deleted.

## Steps

### Step 0: record the current state (no cost) — DONE 2026-12-08

- Snapshot of the saved project and its inventory: `F:\cartoon-test-2min\snapshots\step0-2026-12-08\` (`project.json`, `script.txt`, `INVENTORY.md`).
- `INVENTORY.md` lists, for each of the 20 shots, the frame file, the clip file (shots 1 to 12 only), and SHA-256 hashes, so later steps can tell whether a file changed. It also lists the 8 references.
- Gate result: passed from disk. The editor connection was down, so no live save was made; the on-disk project was last saved 2026-12-07 14:42 and matches what was shown in the app.

### Step 1: convert the endpoints (owner runs, agent checks) — DONE 2026-12-08

- Checked with the editor's endpoint tool: all three cards are OpenAI-compatible, base `https://api.veostudio.net/v1`, key saved, same ids (`ep-veo-studio-hosted`, `ep-veo-studio-images-hosted`, `ep-veo-studio-voice-hosted`).
- Side effect to note: the voice page's selected voice endpoint is now empty (it was `ep-veo-studio-voice-hosted/default`). Set it again before any voice step.

- Owner runs the conversion script (kept in the chat history) in the editor's developer console, then reloads.
- Agent checks with the endpoint list tool: format is OpenAI-compatible for all three video, image and voice endpoints; keys are still saved.
- Gate: the list shows OpenAI-compatible and "key saved" for each card.

### Step 2: request logging (P1-3 from the note, moved to the front) — BUILT 2026-12-08

- Commit `2383fdbb` on `claude/veo-hosted-full` (tracker APP-494). Full suite: 4584 pass, 0 fail, 3 skipped. Not yet seen in the app; needs a build to show in the Activity drawer.
- Each request writes one line to the Activity drawer (Recent messages) and to the console: model, mode, start frame yes or NO, end frame, references, prompt length.

- For each clip request, log: model id, prompt, whether a start frame was sent, and whether an upload id was returned.
- Show the log in the shot panel.
- Gate: the log is visible for one clip, and the owner can read "start frame: yes" or "no".

### Step 3: one-shot test with the current code and new endpoints — DONE 2026-12-12

Filmed shot 1 through the editor (a build of `claude/plan52-step4`, the owner's saved endpoints): the Activity drawer said "start frame yes", and the new clip stays a 2D cartoon from the storyboard frame (the old clip of the shot showed real people). Details and pictures: `qa-reports/plan52-live-editor-run-2026-12-12.md`. An earlier prompt-level check on VEO Studio is in `qa-reports/plan52-prompt-check-2026-12-12.md`.

### Step 4: code fixes (on a branch, unit tests first) — BUILT 2026-12-12, unit-tested only

- Branch `claude/plan52-step4`, tracker APP-731. Tests: `src/services/cartoonVideoPrompt.test.ts` (P2-2 and the parts below), updated `styleLock.test.ts` and `filmingAnchors.test.ts`.
- P0-1: `lockVideoPrompt` in `promptStyle.ts` (uses `styleLockLead` and `styleLockTrail`, trail without "never photorealistic"); `adaptPromptForModel` runs it for video; Filming runs it again as the last step (after lens, sound and Veo element words) and sends no lens preset when locked; the motion writer gets the style note.
- P0-2: `services/filmingLooks.ts`, the looks of the shot's characters and place (recognition signature, else the first sentence of the description), only when the style is locked.
- P0-3: the anchor sentence says "characters" and is left out when no picture is sent; the old and new sentence are taken out of saved prompts.
- P0-4: `services/filmingStartFrame.ts`, checked in `handleGenerateShotVideo` before any video request (one shot and every batch path go through it).
- The Filming code lives only in `ProjectHubWorkspace.tsx`; the phase files under `project-hub/` hold no copy of it (FilmingPhase only shows `previewFilmingPrompt`).

Priority order, from the root-cause note, with two changes:

- **P0-1** Apply the style lock to video prompts. Medium at the start and end of the final prompt; photo words stripped when the lock is on. Change `promptStyle.ts` line 332 and the two calls in `ProjectHubWorkspace.tsx`.
- **P0-2** Put the character and environment looks into every video prompt, taken from the Concept references (Mira, Pip, Boru, Fen, Nico; the three locations).
- **P0-3** Remove "Keep the same people…" when no pictures are sent. Never use the word "people".
- **P0-4** For image-to-video endpoints, a shot with no start frame shows a visible error and makes no API call. Cover the bulk Filming paths too.
- **P1-1** Negative style line in video prompts.
- **P1-2** Replace the "Cinematic, photorealistic" fallback with the project's style.
- **P1-4** Similarity warning after download when the first frame differs from the storyboard frame.
- **P2-2** Regression test: a cartoon project's video prompt has the medium at start and end, has character looks, and has none of photoreal/cinematic/lens/bokeh/film grain/people. The test fails on the current code.

Changes to a saved field of Project work (for example a new key on ShotPrompt) also need an entry in `src/scriptgen/fieldGuide.ts`, as CLAUDE.md requires.

- Gate: unit tests pass (`npm test`), typecheck passes (`npx tsc -p tsconfig.build.json --noEmit`).

### Step 5: live check of the matrix — DONE 2026-12-12 (looked at as still frames; the owner plays the clips)

Shots 1, 7, 10, 11 and 20 filmed; all five stay a 2D cartoon with the right characters, and the log shows "start frame yes" for every request. Seen: the end card's title is gone by the middle of the clip (APP-733).

### Step 6: remaining shots and the 12 realistic clips — DONE 2026-12-12 (owner reviews every clip)

Shots 2 to 6, 8, 9, 12 and 13 to 19 filmed: 14 of 15 reported done; shot 8 was reported failed ("No new video was produced") although its clip exists (APP-732). One frame of each of the 20 new clips is a 2D cartoon. The 12 realistic clips were kept as earlier versions (decision O4: keep; deleting is the owner's call). Not looked at by the owner yet.

### Step 7: voice and edit — DONE 2026-12-12 on the Timeline (the owner listens and signs off)

- All five characters have a locked free Edge voice (Mira Ana, Pip Roger, Boru Thomas at -10%, Fen Sonia, Nico Brian; `voice_characters_list`). Nineteen lines (shots 1 to 19; the end card has none) were spoken with `voice_speak` and `character` (so each line uses the locked voice exactly), then placed with `voice_dialogue_place`: one audio track per character, each line at the start of its shot plus 0.3 s, levels matched (Mira -3.1 dB, Fen -5.4, Nico -7, Boru -3.5 to the quietest speaker), the quiet round each line cut (12.4 s in all).
- The first pass had six lines that ran past their 4 s clip. The clips had been filmed at 4 s because this project's Seconds setting was 4 s, while the old clips were about 8 s and the plan's lines are up to 6 s. Shots 6, 9, 12, 13, 14 and 16 were filmed again at 6 s and shot 7 at 8 s (7 more clips on VEO Studio); the Seconds setting was put back to 4 s. Result: 20 clips, 96.2 s, and no line runs past its own clip (checked from the Timeline).
- The model's own ambience under the clips was kept (the prompt asked for natural ambient sound, no music, no subtitles); it was not heard by the agent.
- Not done: listening (the agent cannot), captions, a rendered file.
- Gate: the owner plays the cut and signs it off.

### Step 8: review, marketing, publishing details — DONE 2026-12-12 (nothing uploaded or posted; the owner reviews and decides)

- **Review (free checks only):** `project_continuity_check`: 1 medium defect, shots 16 and 17 change location inside one scene (Pond Bank - Midday, then Pond at Sunset). `project_director_review`: scene 1 fine; shots 6 to 20 are reported as "orphans" because the script text has only one scene heading while the storyboard has four scenes. `project_stale_shots`: 0 of 20. `review_get`: no feedback or change requests yet. The Gemini video review was not run (Gemini was over its limit and it spends credits).
- **Marketing:** publish details written into the Marketing page (title, description with four chapters from the cut at 0:00, 0:20, 0:48 and 1:14, 12 tags, thumbnail text "Mint or nettle?", thumbnail prompt, pinned comment with a "never taste a plant a grown-up has not checked" line). A movie poster (2:3) and a YouTube thumbnail (16:9) were made with Nano Banana Pro on VEO Studio hosted (credits authorised); both are saved in the project under Marketing assets. The poster has a small made-up credits line at the bottom ("Pond Tales production", "Coming soon to theaters"): crop or redo it.
- **Publishing page:** shows the same details for copying out; 0 of 16 platforms ticked, no schedule, no export folder written.
- **Follow-up the same day (the items left from the first pass):** the upload settings were written into the project (made for kids Yes, AI disclosure Yes with the reason, category Education, language English, visibility "Private until you have watched the cut", licence standard, paid promotion No, and four "to decide by hand" notes); the finished video was rendered from the Timeline (1:36, 1920x1080, H.264, 101 MB at 8 Mbit/s, `exports/The Jar That Lied.mp4`); YouTube was ticked on the Publishing page with that video and a placeholder time (14 Dec 2026 18:00, change it) and "Export package" wrote `Export/youtube` (video, title, caption, pinned comment, readme) into the project. Nothing was posted: "Mark uploaded" was not pressed and no platform was signed in. Other platforms were not ticked (Instagram, TikTok and the like want a vertical video; this one is horizontal).
- **Social and promo pictures:** made in the editor (VEO Studio hosted, Nano Banana Pro) but the square, the 9:16 and the banner all came out 16:9 (cause: APP-734). Right-shaped versions were made with VEO Studio's own image tool and saved in `exports/marketing/` next to the poster and thumbnail (square 1024x1024, story 768x1376, channel banner 2064x512). They are not in the project's Marketing tab.
- Not done: any upload (it needs your accounts and your word), the made-for-kids switch on YouTube itself (set by hand at upload; the readme does not carry the settings), Gemini video review, captions file.
- Gate: the owner reviews the copy, poster and thumbnail, and decides what is posted.

## Acceptance tests (summary)

- Final video prompt for a cartoon project: medium at start and end, character looks present, no "people", "cinematic", "lens", "bokeh" or "photoreal".
- Start frame sent for every clip, shown in the log.
- First frame of each clip matches the storyboard frame.
- Frames at 50% and 100% stay 2D cartoon.
- Shot with no storyboard frame: visible error, no API call.

## Risks

- Credits: about 26 clips in total (5 for the matrix, about 20 for the full re-film). The spend guard is off in this editor, so the owner is the only limit.
- VEO Studio's daily video limit may stop a batch part way. A stopped batch is restarted from the failed shots only.
- If Step 3 shows the start frame is sent and the photoreal output still happens, the cause is on the VEO side. Options: a stronger model (Omni 10), or a scene picture first (option C in the note).

## Out of scope

- Changing image-prompt behaviour (images already follow the style).
- The options and cancel work on branch `claude/veo-hosted-full` (rebased onto main, not yet released). It is separate, and nothing here depends on it.
