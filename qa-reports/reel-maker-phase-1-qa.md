# Reel Maker, phase 1: what was checked (build 3.2.130)

Date: 2026-11-29. Plan: [33-reel-maker.md](../future-improvements/33-reel-maker.md). Tracker: APP-154 (phase 1), APP-167 (the rest).
Built commit: `520a036` (branch `feat/reel-maker`), packaged with `npm run build && npx electron-builder --dir` into `release-3.2.130` of the build worktree: 12,889 asar entries, 462 files, `isexe` present, `app.asar` sha256 `f16c2648866d9ab8949169914022807d2cf3e02106522920533de6035d0575bb`.

## What it does
A voiced, captioned 1080x1920 mp4 from a topic (the model writes the lines) or from the user's own script (used word for word, cut into lines). Two looks: Sticky notes and Big words. Free Edge voices, 13 languages, optional music file looped and lowered under the voice, burned-in captions from the caption library (plan 35), cancel, add to the project.

## Checked live, in the packaged editor (isolated profile, free Edge voice, Gemini and the save dialog stood in)
- The Reel Maker tile is in the CREATE group, opens, and both bridges (`reel`, `edgeTts`) exist in the packaged app.
- Topic mode: one model request, containing the truthfulness rule ("Do not invent statistics, prices ..."); the reply was read into 5 lines.
- Real Edge voice: 5 lines recorded, 5 of 5 timed by the voice's own word times, 17.5 s.
- Music file chosen through the real file input; the level slider appeared.
- Real render through the app's own bridge: 106 progress events up to 100 %, a file saved in the test folder: h264 1080x1920 30 fps, AAC 48 kHz stereo, 17.48 s (planned 17.5 s), 1.1 MB, mean volume -24.5 dB, max -6.9 dB.
- Frames looked at (5): a taped note per line, marker on the key word, dimmed words not yet said, green card for the call to action, burned-in captions below, empty after the last line.
- Cancel: a second render of the same file was cancelled; the busy state ended, no error, the first file kept its size (1,128,734 bytes) and no `.rendering.mp4` partial was left. The first packaged run of this check **found a bug**: the cancel left a 48-byte file in place of the good one. Fixed (render beside the target and move into place; wait for ffmpeg to exit before deleting), with a unit test, and checked again on a rebuilt package.

Earlier, in node: a 30 s-target English reel in both looks with a real Edge voice (32.9 s); in the browser pane against the dev server: the whole screen flow with stubbed bridges, Urdu (right-to-left editor and payload), a 375 px window (stacked; a tile overflow was found and fixed).

## Tests
Reel tests: 56 pass (`src/reel/*.test.ts`, `src/reel/looks/looks.test.ts`, `electron/studio-render.test.js`, `reel-render.test.js`, `reel-ipc.test.js`, `src/workspaces/studioToolsRegistry.test.ts`), three of them run real ffmpeg. `npx tsc -p tsconfig.build.json --noEmit` clean; `npm run build` clean.

## Not checked
- The real save dialog (a packaged test copy with `STUDIO_PACKAGED_TEST=1` and `STUDIO_TEST_REEL_DIR` skips it; a normal run asks).
- The real Gemini model in topic mode (stood in), and how truthful its scripts are: the rule is in the prompt and on screen, nobody has audited the output.
- Music from the music assistant (only a chosen file), and listening to the sound (measured only: length and level).
- Hindi, Bengali and the other non-English languages through the real voice and export; Urdu was only checked in the page and in stills, not as an exported video with a real Urdu voice.
- The packaged app's installer, and the user's own QA copy (not updated).

## Known rough edges
- Big words: words not yet said reserve their space, so a line looks off-centre until it fills (worse in right-to-left).
- The dark-box caption look shows dark stripes inside its box during its 140 ms fade-in (libass draws a box per letter, and the fade makes it see-through).
- Captions repeat the words on the card; turn them off in the form if that is not wanted.
- The planner's word-count target (0.8 of the nominal pace) rests on one real run; lengths came out within about 10 % of the chosen length.
- Phases 2 to 4 (website ads, catalogue, versions to test, presenter) are not built.
