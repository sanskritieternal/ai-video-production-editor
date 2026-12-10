# 94. Upstream MCP (agent tools): compare report

Status: option B built 2026-12-10 on branch claude/upstream-mcp, on top of claude/upstream-photo (not merged). Tracker: APP-714.
Compared: your `origin/main` (d9a6fffd) with `upstream/main` (d18345d9). The tool lists were read
by loading each app's tool modules, not by searching text.

## Short answer

The original has 640 agent tools in its modules, your app 600. 47 of yours are not in the original.
87 of theirs are not on your main branch; 29 of those are already on the upstream branches waiting
to be merged. **58 are missing, and only 8 of them can be added now.** The others drive features you
have not added.

Already in your app: screenshots of any page, the list of screen elements, and sending tool calls to
the right window.

## Can be added now (8, free to use)

| Tools | What an agent could do | Work |
|---|---|---|
| `photo_view` | Look at the current Photo picture | Small |
| `photo_fill`, `photo_paint` | Fill a selection with a colour; paint, erase, lighten, darken and clone on a layer, visibly | Small to medium |
| `photo_selection_polygon`, `photo_selection_color`, `photo_selection_modify`, `photo_selection_paint` | Select by outline, by colour (magic wand), grow, shrink, soften and invert, or brush a selection | Medium |
| `cut_speed_ramp` | Set a speed ramp on a clip | Small, but written anew: your speed ramp (start speed to end speed) is simpler than theirs (many points) |

Correction found while building: `photo_selection_set` already did magic wand, colour range, grow,
shrink and invert. `photo_selection_color` and `photo_selection_modify` mostly repeat it; the new
part is softening (feathering) a selection that already exists.

## Cannot be added yet (50)

| Tools | Count | Needs first |
|---|---|---|
| 3D scene building (`setdesign_build_*`, grouping, materials) and `library_apply_texture` | 17 | The 3D scene builder (plan 92) |
| `setdesign_anim_*` | 15 | The animation editor (plan 92) |
| `playback_*` | 8 | The render cache (plan 89) |
| `fusion_*`, `nuke_exercise_*` | 8 | The Fusion/Nuke group (APP-713) |
| `photo_selection_describe`, `photo_copilot_run` | 2 | SAM 3 and the Photo Copilot (plan 90); both cost money |

## Effect of adding and of not adding

- Adding: Claude or Codex can see and edit a picture in Photo by itself, and set a speed ramp.
- Not adding: you do these by hand. Nothing breaks.
- Risk of adding: an agent changes your picture. The painting goes through the same path as your own
  brush, so Undo should take it back; this must be checked when built. The number of strokes in one
  call should be limited (the original has no limit).

## Conflicts

The original's commit 170a4924 conflicts with your Photo page in `studio-mcp-server.js`,
`PhotoWorkspace.tsx`, `photoTools.ts` and `mcpModel.ts`. The Photo tools should be built on top of
the branch `claude/upstream-photo`, which already has the selection brush.

## How to resolve

Add the tools by hand on that branch, in English, with a stroke limit, and take only the small
selection functions the original uses. Do not cherry-pick.

## Options

- **A.** `photo_view`, `photo_fill`, `photo_paint` and the speed ramp tool (5 tools).
- **B.** A plus the four selection tools (8 tools). Recommended: painting is far more useful when an
  agent can also select where to paint.
- **C.** Nothing now; wait for the bigger features.

## Also noticed

The original added work since the earlier reports: moving several selected clips with one Undo step
(36dba7b2, an improvement on the track move you have on `claude/upstream-track-move`), and more
Fusion work (float compositing and OpenEXR in the comp).
