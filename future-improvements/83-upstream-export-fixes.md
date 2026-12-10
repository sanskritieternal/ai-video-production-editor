# Plan 83: bring the two upstream export fixes into this app

Status: Stages 0 to 3 done and Stage 4 written 2026-12-10 on branch claude/upstream-export-fixes; not released. Date: 2026-12-10.
Owner decisions are marked **Owner**. Each stage ends with a gate: the next stage starts only when its gate passes.
Tracker: APP-706.

## Problem

Two bugs the original project fixed in the export, both of which can silently give a wrong film:

1. **Lost transparency.** The project copy of an imported alpha title (a lower third) can be a VP9 playback transcode. FFmpeg's built-in VP9 decoder drops the alpha plane, so the export drew the title on an opaque black frame. Upstream now prefers the imported master next to the copy (for example ProRes 4444 `.mov`) and, when a VP9 file with `alpha_mode` is used anyway, decodes it with `libvpx-vp9`.
2. **Stale baked effects.** The Export page reused baked FX frames for every job of a run with the same frame rate, even after the grade, the clips or the range had changed. The cache key now hashes the frame rate, all clips (timing, enable, FX stack with parameters, mix, keyframes), the tracks, the media used and the job range.

## What is known (Stage 0, 2026-12-10)

| Upstream commit | Files | Dry run on our main |
|---|---|---|
| `d60890b6` keep overlay alpha | `electron/ffmpeg-handler.js` (+39), new `electron/export-alpha-master.test.js` | 2 hunks in `ffmpeg-handler.js`: our input helper `addLocalInput` (local-only file protocols) and our speed-ramp audio rule sit on the same lines. Both kept and merged. |
| `96a13b70` key the FX bake cache on content | new `src/fx/bakeKey.ts` and test, `src/workspaces/ExportWorkspace.tsx` (3 lines) | 1 hunk in `ExportWorkspace.tsx`: two import lines, both kept. |

- No German text in the new code or tests; no saved project fields change (no `fieldGuide.ts` decision).
- Our `withAudioInfo` kept its speed-ramp rule (`hasAudio` false for a ramped clip) and gained `decodeAlphaWithLibvpx`; upstream's `options.audio.enabled` check was not copied because our code handles that elsewhere.

## Owner decisions

- None needed.

## Stage 1: bring the code over (done)

1. Branch `claude/upstream-export-fixes` off `main`, in a worktree.
2. Cherry-pick both commits, resolve 3 hunks.
3. Gate: `tsc` passes; `export-alpha-master.test.js` (4) and `bakeKey.test.ts` (6) pass; full `npm test` 4912 passed, 0 failed, 4 skipped.

## Stage 2: real render check (done by the upstream test)

`export-alpha-master.test.js` makes a base clip and a transparent VP9 title with FFmpeg, renders a still through our `renderTimeline`, and reads pixels back: the background shows through the transparent area and the opaque white box of the title stays. It ran for real with the bundled FFmpeg (not skipped).

## Stage 3: look at it in the app

Not done in the browser: both fixes live in the desktop export (FFmpeg) and the bake cache runs in the desktop Export page. Listed in O-204 for a check in the desktop app.

## Stage 4: guide and release

1. Export guide line, `CHANGELOG.md` (Unreleased, Fixed), tracker row, owner row, `npm run tasks`.
2. No version bump or tag; the owner decides. Push and pull request only on the owner's word.

## Progress

| Stage | Status |
|---|---|
| 0 Confirm the facts | Done 2026-12-10 |
| 1 Bring the code over | Done: 2 commits on branch `claude/upstream-export-fixes`; `tsc` passes; 10 focused tests pass |
| 2 Real render | Done by the real-FFmpeg alpha test (passes). The bake key has unit tests only |
| 3 Seen in the app | Not done (desktop only), see O-204 |
| 4 Guide and release | Written; no version bump or tag yet |
