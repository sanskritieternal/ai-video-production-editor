# P1-17 — durable Nodes queue and native finishing

Completed: 12 November 2026. Scope: persistent Nodes run history, restart recovery, safe controls, and an in-app multi-video finishing route in the live Electron application.

## Result

P1-17 is complete. Nodes no longer treats its run trace as disposable component state, and the audited UGC assembly no longer requires an external FFmpeg command. Existing graphs, node families, templates, provider/local routes, generated results, billing checks, and P1-16 run policies remain intact.

## Durable job behavior

- Every submitted graph run creates a project-scoped job with a stable ID, graph fingerprint, execution route, timestamps, per-sink trace, output media IDs, text outputs, error information, and one of: queued, running, completed, failed, cancelled, or interrupted.
- Jobs and their complete step traces are additive fields in `nodeGraph`, capped at 50 recent records. Older projects without jobs still load normally.
- Save/reopen and ordinary autosave preserve terminal history and output links. Project-keyed workspace mounting keeps histories isolated between projects.
- A queued or running record found after app restart is converted to **Interrupted**. The UI states that nothing was automatically resubmitted. Provider billing is never retried silently.
- Graph cancellation is truthful: the active provider request is allowed to settle because those provider adapters do not expose a universal abort, while every remaining queued sink is cancelled before submission.
- Retry is explicit. A failed/cancelled/interrupted graph job can only be prepared when the current graph fingerprint still matches; Review mode still requires the normal two-step approval. Any subsequent graph change stops the retry and requires a new run.
- Native finishing can be cancelled immediately. Failed, cancelled, and interrupted finishes can be prepared again from their saved source outputs.
- Job cards expose expandable keyboard-accessible traces, source-node selection, output reopening, status, timestamps, and safe cancel/retry actions.

## Native finishing behavior

- The Electron main process accepts 2–100 existing local video files. HTTP(S), missing, unsupported, and non-file inputs are rejected before FFmpeg starts.
- Each source is probed, normalized to the chosen **1080 × 1920** or **1920 × 1080** frame at 24 fps, encoded consistently as H.264/AAC, padded or trimmed to its source length or an explicit 8-second editorial slot, and concatenated in graph-output order.
- Existing source audio is preserved. A silent stereo track is added only to sources with no audio so concatenation remains compatible.
- Progress reports probe, normalization, concatenation, and completion stages. Cancellation terminates the active FFmpeg child and temporary intermediates are removed on success, failure, or cancellation.
- The final MP4 is written under the open project’s `exports/nodes` folder, added to project media, linked to the finishing job, and persisted through reopen.
- Output names are sanitized and forced inside the project export folder. The operation never changes provider routes and performs no provider submission or paid fallback.

## Verification evidence

| Gate | Result |
| --- | --- |
| Queue/finishing focused tests | 6 passed, 0 failed, including real mixed-resolution audio/silent FFmpeg assembly and cancellation |
| Static P1-17 contract | 24 assertions across 7 areas, 0 failures |
| Development UI | Light/Dark desktop, Light minimum and Dark compact/150%; keyboard traces and scroll captures; 4 layouts, 0 failures |
| Exact packaged app | Running-to-interrupted recovery, no auto-resubmit copy, mismatched-graph retry rejection, real native finish, output reopening, disk output, autosave, close/reopen persistence, Dark desktop and Light minimum; 0 failures |
| Full automated suite | 1,043 tests: 1,042 passed, 0 failed, 1 intentional native-host skip |
| Production build | Passed |
| Windows package | Passed; unpacked app and NSIS installer rebuilt |
| Installer SHA-256 | `DA752F51B40C4873C415F3321C7B356DED1F859EE84F539A538453B75FC7D7D4` |

Development results are in [nodes-ui.json](../docs/ui-audit/results/p1-17-nodes/nodes-ui.json), packaged results are in [packaged-nodes.json](../docs/ui-audit/results/p1-17-nodes/packaged/packaged-nodes.json), and screenshots are under [the P1-17 screenshot folder](../docs/ui-audit/screenshots/p1-17-nodes/).

No paid provider job was submitted for this gate. UI tests used a local two-plate graph; native finishing tests generated local color/audio fixtures.

## Explicit limits

- Graph provider calls cannot all be force-aborted through one shared API, so **Stop after step** prevents future submissions but does not claim to revoke the currently active provider request.
- Work does not auto-resume after process restart. It fails closed as Interrupted and requires an explicit retry.
- Native finishing is straight-cut concatenation with frame/audio normalization. It does not claim captions, transitions, compositing, color management, or a replacement for the full timeline/export workspace.
