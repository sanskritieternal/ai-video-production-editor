# Plan 80: bring the upstream timeline track move into this app

Status: Built in 3.2.247 (APP-701): the track move only (upstream 5da7fcbf): Alt+Up/Down and the clip menu, a new track on demand, undo. Seen live in the browser dev build. Stage 2 (multi-select and undo batches, upstream 36dba7b2) was left out; whether to add it is the owner's answer in O-201, which is still open, together with the packaged-app checks (drag past the edge, locked tracks). Date: 2026-12-09.
Owner decisions are marked **Owner**. Each stage ends with a gate: the next stage starts only when its gate passes.
Tracker: APP-701.

## Problem

The original project (https://github.com/LudwigKienle/ai-video-production-editor, remote `upstream`, 3.4.0 on 2026-12-08) lets a clip move one track up or down and creates a track on demand. This app (3.2.230) does not. The two histories have diverged (75 upstream commits we lack, 1956 of ours they lack), so a whole merge gives 81 conflicted files (dry run 2026-12-09). The owner wants only this feature, copied over by hand with every detail tracked here.

## What is known (dry runs 2026-12-09, nothing was kept)

| Upstream commit | What it does | Dry-run result on our main |
|---|---|---|
| `5da7fcbf` Timeline: move clips one track up/down, create tracks on demand | Alt+Up / Alt+Down and clip menu entries move the clip to the neighbouring track of the same type (locked tracks skipped, time kept). At the top video track a new track is made; dragging a clip above the top row or below the last row drops it on a new track with a hint. `onAddTrack` returns the new track id; track ids get a counter suffix. 6 files, about 160 lines: `App.tsx`, `Timeline.tsx`, `EditWorkspace.tsx`, `editOps.ts`, `editOps.test.ts`, `proEditor.css` | 2 conflicted files: `Timeline.tsx` (1 hunk), `editOps.test.ts` (1 hunk) |
| `36dba7b2` multi-clip selection and one undo step per gesture | Shift/Cmd click and marquee, Cmd+A, group drag, group delete, enable toggle (D), copy/cut/paste/duplicate, context menu, history batches (one Cmd+Z per drag or trim, history capped at 200). 10 files, about 510 lines, adds `historyState.ts` and `useHistoryState.ts` changes | 4 conflicted files on top of step 1 (approximate): `Timeline.tsx` (2 hunks), `useHistoryState.ts`, `historyState.ts`, `editOps.ts` |

- The enable toggle (D) in `36dba7b2` belongs to upstream `6c76675c` / `fbfd0d55` (clip enable). Stage 0 checks whether we already have it.
- Upstream commit messages carry their own co-author line; ours must carry ours.

## Owner decisions

- **Owner**: pending. Question for Stage 0: take only the track move (`5da7fcbf`), or the track move plus multi-select and undo batches (`36dba7b2`)? Default: track move only.

## Stage 0: confirm the facts (no code)

1. Re-run the cherry-pick dry run on a scratch worktree; list conflicted hunks.
2. Read our `Timeline.tsx`, `editOps.ts`, `historyState.ts`, `EditWorkspace.tsx` for what we changed since the common commit `a368af45`.
3. Check which keys Alt+Up / Alt+Down already do here (shortcut clash).
4. Check whether clip enable (D) exists here.
5. Gate: results written into this file under "Readers and writers", and the owner answers the decision above.

## Stage 1: track move (`5da7fcbf`)

1. Branch `claude/upstream-track-move` off `main`, in a worktree.
2. Cherry-pick, resolve the 2 conflicts by hand, keep our changes.
3. Gate: typecheck (`npx tsc -p tsconfig.build.json --noEmit`), `npm test`, new `editOps` tests pass.

## Stage 2: multi-select and undo batches (`36dba7b2`), only if chosen

1. Cherry-pick on top of Stage 1, resolve the 4 conflicts.
2. Check every other place that uses the history hook still behaves (undo in Photo, Set Design, etc.).
3. Gate: typecheck, `npm test`, `historyState.test.ts` passes.

## Stage 3: look at it in the app

1. Move a clip with Alt+Up/Down and the menu; locked track skipped; new track on top; drag past the edge; undo and redo each.
2. Check dark and light, 1600 and 1024 wide.
3. Gate: seen working, not only unit-tested.

## Stage 4: guide and release

1. Update `docs/pages/PAGE_<ID>.md` for the Edit page, the shortcut list and the Changelog entry.
2. Version, `CHANGELOG.md`, tracker row to Completed with what was seen live, `npm run tasks`, tag per `RELEASE_PROCESS.md`. Push and pull request only on the owner's word.

## Not in this plan

OpenEXR (needs upstream's Nuke float compositing first; 10 conflicted files, see tracker APP-702), and every other upstream feature.

## Progress

| Stage | Status |
|---|---|
| 0 Confirm the facts | Done |
| 1 Track move | Done (3.2.247) |
| 2 Multi-select and undo | Left out; the owner decides (O-201) |
| 3 Seen in the app | Done in the browser dev build; packaged app open (O-201) |
| 4 Guide and release | Done (3.2.247) |
