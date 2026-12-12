# Plan 52: cartoon style drift in Filming

Status: steps 0, 1 and 2 done; step 4 code built 2026-12-12 on branch `claude/plan52-step4` (APP-731), unit-tested only: P0-1, P0-2, P0-3, P0-4 and the P2-2 regression test (it failed on the code before the fix). Not built: P1-1 (a negative line would put "photorealistic" back, against P2-2), P1-2, P1-4. Not done: step 3 (one-shot live test), step 5 (matrix) and step 6 (re-film) need VEO Studio credits and the owner; steps 7 and 8 after them. Date: 2026-12-08, updated 2026-12-12.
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

### Step 3: one-shot test with the current code and new endpoints — CHECKED AT PROMPT LEVEL 2026-12-12

Done on VEO Studio without the editor (see `qa-reports/plan52-prompt-check-2026-12-12.md`): with a cartoon start frame the style held even with the old prompt (shots 1 and 2); with no start frame the old prompt gave a photoreal clip and the new one the right cartoon. So the drift came from the missing start frame plus a prompt that never named the medium; the style fix stays as the safety. Still to do by the owner: film shot 1.1 through the editor and read "start frame: yes" in the Activity drawer.

- Film shot 1.1 only (cost: 1 clip). Use the existing motion prompt.
- Check the result against the storyboard frame by scrubbing to frame 1.
- Read the log: "start frame: yes" must be there.
- Decision:
  - If the first frame matches and the style holds: the drift was the cards. Continue to Step 4 with the style fix as a small safety change.
  - If the first frame matches but the style is photoreal: the style fix (Step 4) is needed.
  - If "start frame: no": the code path is still dropping the frame. Stop and report.
- Gate: the owner confirms the result.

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

### Step 5: live check of the matrix

- Film shots 1.1, 2.2, 2.5, 3.1 and 20 again, after the fixes. Cost: 5 clips. Owner confirms (O3).
- Owner checks each clip in the app. For each: style is 2D cartoon at start, middle and end; characters keep their looks; first frame matches the storyboard frame; the log shows a start frame.
- Gate: all five pass.

### Step 6: remaining shots and the 12 realistic clips

- Re-film shots 1.1 to 3.2 that have realistic clips, then shots 13 to 20. Cost: about 20 clips. Owner confirms (O3).
- Run the batch with the Project Hub open on screen. The earlier failures ("Project Hub automation is not ready yet") happened when it was not.
- Gate: the owner reviews every clip, and the failures are listed.

### Step 7: voice and edit (after the clips pass)

- Voice lines per shot with each character's locked Edge voice (Ana, Roger, Thomas at -10%, Sonia, Brian). Check with the script tool first.
- Place clips and voice on the timeline.
- Gate: the owner signs off the cut.

### Step 8: review, marketing, publishing details

- Review phase, marketing copy and publishing details. Nothing is uploaded or posted without the owner's word.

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
