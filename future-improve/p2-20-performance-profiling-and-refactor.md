# P2-20 — measured performance profiling and refactor

Status: **complete**, 12 November 2026.

## Objective

Profile the live Electron application with a reproducible large-project fixture, identify measured startup, switching, interaction, memory or idle-CPU bottlenecks, and refactor only the paths supported by evidence. Preserve every existing control, keyboard behavior, saved model/provider ID, project field and backward-compatible load/save path.

## Required baseline

Measure the same fixture and hardware for:

1. Cold packaged-app start to usable Studio UI.
2. Warm restart to usable Studio UI.
3. Workspace switching across representative heavy pages.
4. Large timeline and board interactions, including scrolling and selection.
5. Renderer and main-process memory after startup, switching and interaction.
6. Idle CPU/background work after the app settles.
7. Save, close and reopen of the large project.

Record fixture identity, hardware/runtime versions, measurement method, repetitions, median and spread. Source-file size alone is not evidence of a performance problem.

## Refactor gate

A refactor is admitted only when a baseline trace identifies unnecessary rerenders, repeated derivation, main-thread blocking work, avoidable eager loading, excessive retained memory or similarly concrete cost. Each change requires before/after measurements on the same fixture and hardware plus feature-parity, keyboard, project-persistence, full-suite, production-build, Windows-package and exact packaged-app verification.

## Initial candidates to measure, not assumptions to implement

- Application shell initialization and project hydration in `src/App.tsx`.
- Project Hub derived state and large lists in `src/workspaces/ProjectHubWorkspace.tsx`.
- Workspace module loading and first-open cost.
- Timeline/board list rendering and selection updates on large fixtures.
- Background subscriptions, autosave, Activity and provider polling while idle.

## Initial packaged baseline — 12 November 2026

The expanded repeatable run used the existing 15.8 MB QA project with 190 storyboard shots, the exact Windows `release/win-unpacked` application, three isolated fresh profiles, and the same computer (Intel Core i7-8750H, 12 logical CPUs, 24 GB RAM, Windows build 10.0.26300). All three rounds completed without failure. Raw evidence: `docs/ui-audit/results/p2-20-performance/baseline.json`.

| Measurement | Median | Observed range |
| --- | ---: | ---: |
| Cold launch to usable Studio shell | 8,176 ms | 7,952–9,407 ms |
| Warm relaunch to usable Studio shell | 5,229 ms | 4,818–5,363 ms |
| Large project open | 1,102 ms | 987–1,375 ms |
| Large project save | 5,237 ms | 5,138–8,394 ms |
| Large project reopen | 6,455 ms | 4,004–7,148 ms |
| Project workspace switch | 591 ms | 544–672 ms |
| Timeline/Edit switch | 177 ms | 171–189 ms |
| Nodes switch | 1,654 ms | 1,632–1,670 ms |
| Moodboard switch | 1,669 ms | 574–1,731 ms |
| Scene Map switch | 657 ms | 633–751 ms |

After the final representative switch, main-process RSS was 178.0–178.1 MB, renderer JS heap was 61.0–77.6 MB, and the rendered document contained 873 DOM elements. Settled main-process CPU measured 0.012–0.017%. These numbers are baselines, not budgets or proof of root cause.

## Save-path trace and first measured refactor

The large fixture contains 56 media files totalling 114,237,155 bytes. A direct three-round trace of the recovery-safe JSON path (`project-io-trace.json`) measured only 38 ms median stringify, 20 ms parse, 600 ms atomic write and 46 ms recovery read. Therefore the atomic backup protocol was not the primary 5–8 second save bottleneck and was left intact.

Code inspection confirmed that every save still rewrote every materialized media asset, including byte-identical files already stored at their final project path. The admitted refactor adds a main-process content-equality gate: size and SHA-256 must both match before an existing asset is retained. Missing Save As targets and changed assets—including same-size changes—are written normally. Focused tests cover all three cases, and the existing recovery suite still proves primary/backup generations, damaged-primary recovery and interrupted-write handling.

The exact Windows package was rebuilt and the same three-round fixture/profile procedure was repeated. Raw evidence: `docs/ui-audit/results/p2-20-performance/after-asset-retain.json`.

| Measurement | Before median | After median | Change |
| --- | ---: | ---: | ---: |
| Cold launch to usable Studio shell | 8,176 ms | 3,475 ms | −4,701 ms |
| Warm relaunch to usable Studio shell | 5,229 ms | 3,058 ms | −2,171 ms |
| Large project open | 1,102 ms | 437 ms | −665 ms |
| Large project save | 5,237 ms | 2,328 ms | **−2,909 ms (−56%)** |
| Large project reopen | 6,455 ms | 2,329 ms | **−4,126 ms (−64%)** |

The save/reopen change is directly attributable to avoiding redundant asset writes. Startup, open and workspace-switch improvements are recorded but not attributed to this refactor because the second run may benefit from operating-system and package caches. First-open Nodes and Moodboard remain secondary trace targets. Idle CPU is already negligible and is an evidence-backed no-change decision. Do not split `App.tsx` or `ProjectHubWorkspace.tsx` merely because they are large.

## Deterministic large-interaction fixture and timeline trace

The canonical QA project has 190 shots but only 3 timeline clips and no moodboard items, so it was insufficient for the explicit large-interaction gate. `scripts/lib/p2-20-large-fixture.mjs` now deterministically expands only each disposable benchmark copy to 600 two-second clips and 600 positioned notes (`p2-20-large-interactions-v1`); the source project is never modified. The packaged harness asserts the rendered counts and performs real timeline end-scroll/last-clip selection and board note selection/pan operations, capturing memory after each.

The first 600-clip diagnostic exposed eager creation of a `<video preload="metadata">` for every clip and grew an Electron renderer process to approximately 1.9 GB before the diagnostic was stopped. The admitted refactor retains every clip tile and all selection, drag/drop, trim, label, effect, keyboard and persistence behavior, but mounts image/video/waveform previews only within a one-viewport buffer around the horizontal viewport.

The final package also exposes a non-persistent, automation-injected profiling flag so both implementations can be measured without shipping a user setting or changing project data. `timeline-preview-before-after.json` records three isolated rounds per mode on the identical package and 600-clip fixture:

| Timeline preview strategy | Median settled open | Median renderer working set | Mounted video elements |
| --- | ---: | ---: | ---: |
| Eager legacy behavior | 8,737 ms | 1,583,600 KB | 600 |
| Viewport-windowed previews | 4,675 ms | 519,944 KB | 27 |

Windowing reduced the measured renderer working set by approximately **67%**, settled timeline opening by approximately **47%**, and mounted video elements by **95.5%**, while retaining all 600 clip tiles and their interactions.

The rebuilt exact package then completed three of three expanded-fixture rounds without failure. A follow-up run removed locator auto-scroll/stability overhead and timed trusted pointer input against already-visible items; that is the authoritative interaction file: `docs/ui-audit/results/p2-20-performance/large-interaction-trusted-pointer-3r.json`.

| Expanded-fixture measurement | Median | Range |
| --- | ---: | ---: |
| Timeline end scroll, 600 clips | 252 ms | 204–330 ms |
| Last-clip trusted-pointer selection | 455 ms | 362–601 ms |
| Moodboard pan, 600 notes | 219 ms | 169–234 ms |
| Moodboard trusted-pointer selection | 34 ms | 34–96 ms |
| Project save | 2,037 ms | 2,021–2,068 ms |
| Project reopen | 2,203 ms | 2,088–2,443 ms |

Timeline interaction memory remained about 117–125 MB renderer JS heap with 4,255 DOM nodes; moodboard interaction memory used the same heap range with 1,567 DOM nodes. Main-process settled idle CPU remained negligible. The timeline preview refactor is therefore retained; no background-work refactor is warranted. Moodboard pan/selection and memory do not justify a riskier canvas virtualization change, so the board is an evidence-backed no-change decision. The corrected timeline selection median is 455 ms; no additional data-model or interaction refactor is admitted without a lower-level trace proving application work rather than browser media/layout scheduling.

## Completion evidence

- Reproducible fixture and profiling scripts: `profile-p2-20-baseline.mjs`, `trace-p2-20-project-io.mjs`, `trace-p2-20-timeline-previews.mjs`, and `p2-20-large-fixture.mjs`, with raw results under `docs/ui-audit/results/p2-20-performance/`.
- Before/after save evidence: median save 5,237 → 2,328 ms (−56%); reopen 6,455 → 2,329 ms (−64%).
- Before/after timeline evidence: median renderer working set 1,583,600 → 519,944 KB (−67%); settled open 8,737 → 4,675 ms (−47%).
- Evidence-backed no-change decisions: settled idle main CPU is negligible; 600-note board pan/selection and memory do not justify risky canvas virtualization; component size alone did not trigger refactors.
- Asset equality tests cover retain, same-size mutation and Save As; all existing recovery generations and damaged/interrupted-file tests pass. No project field, provider/model ID, save/load path, control or keyboard behavior was removed.
- Light/Dark captures cover all 29 workspaces. Theme verification passed 168 checks with zero review entries and feature parity found zero differences.
- Responsive verification passed 224 checks with zero failures/clipping; interactions passed 212/212 across 20,652 controls; keyboard/scroll passed 36/36.
- Full suite: 1,060 tests discovered, 1,059 passed, zero failed and one intentional unavailable native OFX-host skip.
- Production TypeScript/Vite/Electron build passed; the Windows directory package was rebuilt with ASAR integrity. The final exact-package smoke passed expanded project open, large interactions, save, reopen, close and warm restart with zero failures (`final-package-restart-smoke.json`).

