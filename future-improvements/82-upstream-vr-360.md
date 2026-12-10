# Plan 82: bring the upstream VR / 360° layer into this app

Status: Stages 0 to 3 done and Stage 4 written 2026-12-10 on branch claude/upstream-vr360; not released. Date: 2026-12-10.
Owner decisions are marked **Owner**. Each stage ends with a gate: the next stage starts only when its gate passes.
Tracker: APP-705.

## Problem

The original project (remote `upstream`) added a 360° layer: an effect "360° Reframe" (a virtual camera inside equirectangular footage: yaw, pitch, roll, field of view, all keyframeable, plus fisheye, little planet, sphere rotation, stereo eye choice and horizon correction), a mouse-driven 360° viewer, a writer for Spherical Video V2 metadata so YouTube, headsets and VLC treat a file as 360°, and `vr_*` MCP tools. This app has none of it. It is one commit and mostly new files (dry run 2026-12-09: 3 conflicted files).

## What is known (Stage 0, 2026-12-10)

| Item | Result |
|---|---|
| Upstream commit | `40cf0d52`, 18 files, about 1,570 lines: `src/vr/` (maths, GLSL, metadata writer, viewer, css), `src/fx/effects/vr360Reframe/`, `src/mcp/modules/vrTools.ts`, tests, `docs/vr-360-plan.md` |
| Conflicts | `src/fx/registry.ts` (our side lacks upstream's ACES effect, so only the VR lines were taken), `src/fx/ui/FxStackPanel.tsx` and `src/workspaces/fusion-ae/AePanels.tsx` (category label lists: our English kept, `vr: '360° / VR'` added) |
| MCP tools | `vrTools.ts` registers itself and `App.tsx` loads every `mcp/modules/*Tools.ts` by glob, so no extra wiring |
| Saved fields | none: the effect stores ordinary effect parameters; no `ShotPrompt`, `ReferenceItem` or `StoryBible` key changes, so no `fieldGuide.ts` decision |
| German text | effect labels, hints, group and preset names, the viewer (buttons, hint, errors), the FxStackPanel row and `docs/vr-360-plan.md` were German; all translated to English. MCP tool descriptions were already English |

## Owner decisions

- None needed. Default taken: English text everywhere, as the project rule says.

## Stage 1: bring the code over (done)

1. Branch `claude/upstream-vr360` off `main`, in a worktree.
2. Cherry-pick `40cf0d52`, resolve the 3 conflicts, translate the German text.
3. Gate: `npx tsc -p tsconfig.build.json --noEmit` passes; `sphere.test.ts` 9, `sphericalMetadata.test.ts` 4, `vrTools.test.ts` 2 pass; full `npm test` (see Progress).

## Stage 2: not in this plan

- Not built upstream either (proposals only, kept in `docs/vr-360-plan.md`): world models as generator nodes, a splat viewer in Set Design, headset preview over WebXR.
- The metadata step has not been run on a real exported MP4 in this app (needs the desktop app). Listed in O-203.

## Stage 3: look at it in the app (done in the browser)

1. Add the effect to a clip, read the labels, open the viewer.
2. Gate: seen working.

## Stage 4: guide and release

1. Edit page guide line, `CHANGELOG.md` (Unreleased), tracker row, owner row, `npm run tasks`.
2. No version bump or tag; the owner decides. Push and pull request only on the owner's word.

## Progress

| Stage | Status |
|---|---|
| 0 Confirm the facts | Done 2026-12-10 |
| 1 Bring the code over | Done: commit on branch `claude/upstream-vr360`; `tsc` passes; 15 VR tests pass; full `npm test` 4912 passed, 0 failed, 4 skipped |
| 3 Seen in the app | Done in the browser dev build (Edit page, a generated 2:1 colour-band test clip): "360° Reframe" is found in Effects, adds to a clip, shows English labels and presets, the Program monitor shows the flat view, and the viewer opens at yaw 0 and shows the green/cyan seam centred with a straight horizon. Not checked: dragging in the viewer, keyframing from the viewer, fisheye and little planet looks, the stereo layouts, the metadata writer on a real MP4, the packaged app, dark/light and 1024 wide |
| 4 Guide and release | Written (see below); no version bump or tag yet |
