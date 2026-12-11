# Plan 58: auto-chain frames, the last frame of one clip starts the next

Status: stages 0-4 done (2026-12-11); stage 5 released as 3.2.253; a try with a real video model is still open (O-83). Date: 2026-12-09.
Owner decisions are marked **Owner**. Each stage ends with a gate: the next stage starts only when its gate passes.
Tracker: APP-595.
Written 2026-12-09 as plan 56 / APP-551; renumbered on 2026-12-11 because those numbers were taken meanwhile. The code facts below were read on 2026-12-09, before the features from the original project and the 3.2.240 to 3.2.247 releases, so Stage 0 must check them again.

## Problem

In Filming each shot has "Frame Guides" with an optional Start Frame and End Frame. The start frame is the base image for the clip; today it is the storyboard still, or a picture the user uploads by hand. Every clip therefore begins from its own still, and the end of clip 1 and the start of clip 2 do not match. The owner wants a second mode where the last frame of a finished clip is attached automatically as the start frame of the next clip, so a scene flows. The first mode (today's behaviour) must stay.

## What is known (read-only, 2026-12-09; Stage 0 re-checks it)

- `ShotPrompt.startFrameUrl` and `endFrameUrl` exist (`src/types.ts` about 1736); `projectService.ts` saves them as `endFramePath` and its start-frame twin. The Frame Guides UI is in `src/workspaces/project-hub/FilmingPhase.tsx` (about 1433-1480); the start frame is picked through `getShotFrameGuideSourceUrl` (storyboard still, start frame or sketch).
- Models that take an end frame read `endFrameUrl`: VEO Studio online, Replicate, MachGen, and `fal` and custom endpoints. Others ignore it. The UI note says "End frame is stored for review and applied when supported."
- No code carries a finished clip's last frame into the next shot. "Continuity & context memory" only ranks references and reviews finished clips with Gemini (`filmingRefine.ts`, `visionClipReview.ts`).
- Code that already takes a frame out of a video exists (`visionClipReview.ts`, `autoCutService.ts`, `AnimaticPlayer.tsx`, `replicateService.ts`); Stage 0 picks which one to reuse.
- The memory note on film look tests says frame anchoring made chained tests wrong: a chained start frame overrides what the prompt says. This plan must show clearly when a shot is chained.

## Owner decisions (2026-12-09)

- **Owner**: the switch is one project setting, "Frame mode: Manual / Auto-chain", with a per-shot override (opt out, or pin a picture of its own).
- **Owner**: in Auto-chain the chained frame replaces the storyboard still as the shot's start frame. The old still is kept as an earlier version so it can be restored.
- **Owner**: fully automatic. The frame is attached at film time with no stop for review.
- **Owner**: the chain takes the best of the last few frames, not blindly the very last one; with Gemini review on, Gemini chooses; if no frame is good, it falls back to the storyboard still.

## Choices I made, change them if you disagree

1. **Scene cuts:** the first shot of each scene keeps its storyboard still; only later shots of the same scene chain. A per-scene switch can chain across a cut.
2. **Order:** chained shots of one scene are filmed one after another; separate scenes still run in parallel.
3. **Redoing a clip:** the clips after it are marked "out of date" and are not redone automatically (that spends credits).
4. **Drift:** a "Reset to storyboard" button on any chained shot; after 5 chained clips in a row the shot shows a hint to reset.
5. **End frame:** not in the first version (see "Not in this plan").

## Design

- `ShotPrompt.frameChain`: `'auto' | 'off' | 'pinned'` (default `'auto'` when the project mode is Auto-chain, ignored when Manual), plus `chainedFromShot` (the shot number whose clip gave the frame) and `previousStartFrameUrl` (the still that was replaced). `StoryBible` or the project settings gets `frameMode: 'manual' | 'auto-chain'`. Each new saved key gets a decision in `src/scriptgen/fieldGuide.ts` (`skipped`, with the reason: set in the app).
- `pickChainFrame(videoPath)` in `src/services/`: takes about 8 frames from the last 1.5 seconds, drops blurred or dark ones, optionally asks Gemini to choose, and returns one picture. Pure scoring in its own file, run under node's test runner.
- `resolveStartFrame(shot, previousShot, mode)` in `src/services/`: returns the start frame and says why (manual, chained from shot N, pinned, fell back to storyboard). The Filming batch uses it and the screen shows its reason.
- The Filming batch plans a shot order (`planFilmingOrder`): shots of a chained scene wait for the clip before them; everything else keeps today's parallel behaviour. A failed clip ends the chain at that shot and the next one falls back to its storyboard still, with a message.

## Stage 0: confirm the facts (no code)

1. Re-read the call sites above. List every reader and writer of `startFrameUrl`, `endFrameUrl` and `imageUrl` in the Filming batch.
2. Find the existing frame-from-video code and choose one to reuse.
3. Find how the Filming batch orders and limits parallel clips, and where a finished clip is saved.
4. Check which models take a start frame at all; a model without one cannot chain.
5. Gate: results are written into this file under "Readers and writers".

### Readers and writers (Stage 0 result, 2026-12-11)

- Every Film path (button, batch, re-film, agent tools, Burst) goes through `handleGenerateShotVideo`, so chaining is resolved there.
- The Filming batch already films one clip at a time, so no new ordering machinery was needed: in Auto-chain the batch is only put in screen order. The plan's `planFilmingOrder` and "scenes in parallel" were not built.
- Writers of `startFrameUrl`: the Frame Guides upload and Clear, and the Kling 2x2 panel. In Auto-chain a picture put there by hand is pinned.

### Result (2026-12-11)

Differences from the design: links are stored as `chainedFromShotId` (the lasting id, not the shot number) and `chainedFromTake`; "out of date" is worked out from them, not stored; `'across'` is the per-scene switch, set on the scene's first shot; absent `frameChain` means auto.
Not done: the 3-shot run on a real video model, and Gemini choosing a frame, were not tried (a stand-in video server was used).

## Stage 1: setting and data (APP-595)

1. Add `frameMode` and the three shot keys; migrate nothing (absent means Manual).
2. Project setting UI under the Filming model options; per-shot menu in Frame Guides (Auto, Off, Pin this picture).
3. `fieldGuide.ts` decisions in the same change; the build fails until it is done.
4. Gate: typecheck, `npm test`, an old project opens unchanged in Manual.

## Stage 2: pick the frame

1. `pickChainFrame` with scoring tests: blurred, dark, mid-blink stand-in pictures, a clip shorter than 1.5 seconds, a clip with no readable video.
2. Gemini choice only when "Continuity & context memory" is on and a key is set; otherwise the sharpest clean frame.
3. Gate: unit tests; run on 3 real clips from a past project and look at the chosen frames.

## Stage 3: film in chain order

1. `planFilmingOrder` and `resolveStartFrame`; wire into the Filming batch and the single-shot Film button.
2. Failure, cancel and "regenerate clip N" behaviour: mark later clips out of date; never film them without a click.
3. A model without a start frame: the shot says so and films from its prompt, the chain continues from that clip's last frame.
4. Gate: tests for order, failure and redo; a live run of one scene of 3 shots on a cheap model.

## Stage 4: screens

1. Frame Guides shows "Chained from shot N" with the picture, "Reset to storyboard" and "Pin". The Filming list marks chained and out-of-date shots.
2. Update `docs/pages/PAGE_<ID>.md` for Filming and the Filming help text.
3. Gate: look in dark and light, 1600 and 1024 wide (`node scripts/audit-ui-pages.mjs`).

## Stage 5: release

Version, `CHANGELOG.md`, tracker rows to Completed with what was seen live, `npm run tasks`, tag per `RELEASE_PROCESS.md`. Push and pull request only on the owner's word.

## Not in this plan

- Using the next shot's storyboard still as the end frame (needs a model that takes one; a later step).
- Chaining across scenes by default.
- Widening the clip length or changing the model.

## Open questions for the owner

- 5 clips for the drift hint: built as 5 (the owner asked for the full plan without changing it).
- End-frame option: not included.
