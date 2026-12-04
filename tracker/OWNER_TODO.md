# Open items for the owner, and work saved for later

This file collects everything an agent could not or should not finish alone: decisions, checks that need your machines or accounts, and work that was left on purpose. Each item says what to do and where the detail is. When an item is done, change its **Status** to Done and say how (do not delete the row). Work items that have a tracker row point to it; the tracker stays the place for bugs and improvements.

Last updated 2026-12-04 (end of the audit and Release 1a/1b/2/6 work on branch `claude/gifted-edison-347a1m`).

Status values: **Open** (nobody has done it), **Blocked** (needs something named in the row), **Later** (work an agent can do when asked), **Done**.

## A. Decisions and actions only you can take

| # | Item | Status | What to do | Detail |
|---|---|---|---|---|
| O-01 | Cut a version | Open | Tell the agent to bump the version, write the `## [X.Y.Z]` CHANGELOG section (the current entries are under `[Unreleased]`) and make the local annotated tag. You package it. | `RELEASE_PROCESS.md`; CHANGELOG `[Unreleased]` |
| O-02 | Pull request | Open | Say whether to open one for `claude/gifted-edison-347a1m` (about 30 commits ahead of `main`). Nothing was pushed to `main`, nothing merged. | `git log origin/main..HEAD` |
| O-03 | GitHub Actions account | Blocked | Fix the account or billing problem that makes every workflow end in `startup_failure`. Then enable the workflows and mark the Linux job of `pr-checks.yml` as required (Windows after its first green run). | `RELEASE_PROCESS.md` ("Workflow status"); `.github/workflows/pr-checks.yml`; APP-302 |
| O-04 | Key encryption on a real machine | Open | On Windows and on macOS (with a keyring): enter a provider key, restart, confirm it still works and no `*_api_key` is left in the page's storage. On Linux without a keyring the app keeps the old behaviour, by design. | APP-298 (only unit-tested; this container had no keyring) |
| O-05 | ComfyUI launch dialog | Open | Start ComfyUI from the app; confirm the native "Start ComfyUI?" dialog shows the exact command line and appears once per command line. | APP-300 (native dialog, unit-tested only) |
| O-06 | The 9 public-release-check hits | Done | Allowed by exact path as you decided (`nameAllowedPaths` in `scripts/check-public-release.mjs`). Run `node scripts/check-public-release.mjs` once on your machine and in CI to confirm. | APP-304 |
| O-07 | Secret-shaped string in two large files | Open | Look for a Google-API-key-shaped string in `future-improve/layout-playful-review.html` and `future-improve/layout-white-scroll-review.html` (about 43 MB each; probably noise inside a base64 image). If it is a live key, revoke it. It was never printed or verified. | audit finding F-014 area; `audit-reports/.../domains/F_platform_security_quality.md` |
| O-08 | Packaged smoke test of the Electron 45 upgrade | Open | Electron is now 45.6.1 and works on Linux (tests and live app). Build the installers (`npm run build`, see RELEASE_PROCESS.md) and smoke-test start, open a project, play, export on Windows and macOS. | APP-305 |
| O-09 | Stray scratch files | Open | Delete `/tracker_add2.py` and `/rowsA.py` (outside the repo, harmless, left by an agent mistake; a safety check blocked the agent from removing them). | n/a |
| O-10 | Product name and trademark | Open | Decide the product name question (the app ships under a name `TRADEMARK.md` reserves) and the Depth Anything V2 weights licence before adopting that upstream feature. | audit F-039; upstream register UP-007 |
| O-11 | Live checks left for a person | Open | Things that need a provider, money or another application: (1) a spending limit stopping a real bulk run; (2) a fal video job resumed after a restart; (3) a batch checkpoint written by a real batch and resumed on another computer; (4) pressing **Redo N out of date** on a real project; (5) the snapshot taken by the real Import and agent-edit buttons; (6) a real storyboard picture made with composition, weather and focal length; (7) EDL, SRT and VTT opened in Resolve, Premiere and Avid; (8) an export with chroma key, a custom LUT and opacity keyframes in the running app. Set a spending limit first. | APP-306, 307, 314, 318, 319, 320, 321, 323; `audit-reports/.../82_OPTIONS_A_TO_E_RESULTS.md`, `83_NEXT_FIVE_RESULTS.md` |
| O-12 | Open the new Premiere XML (xmeml) in Premiere Pro and Resolve | Open | Export a short timeline as Premiere / Final Cut 7 XML from the Export page and import it (Premiere: File > Import). Check cuts, track layout and that media links. The structure is tested, no import was run. | APP-330 |
| O-13 | AAF export | Open | AAF is a binary container; it needs a library (for example pyaaf2) and a customer who needs it. Say if you want it and which tool reads it. Not built. | APP-330 |

## B. Work saved for later (an agent can do these when asked)

| # | Item | Status | Why it matters | Where |
|---|---|---|---|---|
| L-01 | Real timeline frame rate (23.976, 29.97, drop-frame); timecode is fixed at 24 fps | Later | Broadcast and interchange accuracy | audit E-014 |
| L-02 | Delivery loudness target in export, and an audio policy (narration only, no music, silent ...) at project, scene and shot level | Later | Today only a peak limiter; "no music" is a sentence in the prompt | audit E-006, E-023, E-005 (two audio render paths) |
| L-03 | Blend modes, halation and bloom in the FFmpeg export | Later | Export still refuses blend modes other than normal and drops halation/bloom | audit E-001, E-002; APP-320 |
| L-04 | AAF and Premiere XML export; FCPXML for several tracks | Later | Only EDL, OTIO and single-track FCPXML now | audit E-007, E-008; APP-321 |
| L-05 | Pickers for composition, weather, focal length and f-stop in the shot inspector | Later | Only agents and the Director can set them | APP-324 |
| L-06 | The Script Generator writes and reads composition, weather, focal length, f-stop | Later | They are marked skipped in the field guide for now | APP-322 |
| L-07 | Costume, prop, sound and cut-grammar libraries; merge the two overlapping prompt compilers; shot types, lights and lenses take their prompt phrase from the registry | Later | Knowledge still partly lives in several copies | audit B-021, B-022, B-029, B-030, B-034; APP-323 |
| L-08 | Reference and timeline links use `shotId` and reference ids instead of names and shot numbers | Later | Rename is handled by name today; ids make it exact | audit A-002, A-004; APP-313, 297 |
| L-09 | Virtualize the Bulk queue page; rows are all rendered | Later | Thousands of rows scroll slowly | APP-319 |
| L-10 | A saved custom endpoint's own auth field is still in plain storage (inside `custom_endpoints_v1`); keys are still readable by the running page (no per-request injection by the main process) | Later | Finish the credential work | APP-298; audit F-013 |
| L-11 | Save As to a new folder does not carry unknown project keys over; snapshots only on import and agent timeline edits | Later | Small gaps in the version gate and history | APP-295, 296 |
| L-12 | Presenter speech start under ffmpeg 7.0.2 | Done | Test measured with a seek into a WAV; now measures over the whole file and passes on 6.1 and 7.0.2. | APP-303 |
| L-13 | Upstream features not ported: render cache, proxy toggle, dropped-frame meter, Fusion 3D and depth, Photo editor tools, SAM audio, 3D Previs, other provider rows | Later | Port selectively; never merge whole | `audit-reports/.../data/upstream_adoption_register.json` |
| L-14 | Windows code signing, auto-update, macOS microphone entitlement; split the 22,000-line `ProjectHubWorkspace`; remove the unreachable root-level legacy folders; strict TypeScript | Later | Platform and maintainability debt | audit F-019 to F-021, F-033, F-035, F-037 |
| L-15 | The rest of the audit backlog (243 findings) | Later | P2 to P5 items not listed above | `audit-reports/2026-12-04-cinematic-studio-audit/60_PRIORITIZED_IMPROVEMENT_BACKLOG.md` |
| L-16 | Roadmap releases not finished: Release 1a gates (CI on Linux and Windows, `npm audit` high advisories, public-release check at 0, T5 and T7 on real machines); Release 3 (in-app coverage review and camera lint, eyeline, screen side and focus distance fields, one prompt compiler); Release 4 (character and continuity: defect-level checks, QA loop with a spending ceiling, reference approval); Release 5 (per-provider failure classification, Node Space typed ports and resume, bulk retry); Release 6 (frame rate, loudness, audio policy, blend modes); Release 7 (500 to 5,000-shot benchmark, virtualization, project file split, relink and safe cleanup); Release 8 (differentiators) | Later | These are the parts of `62_RELEASE_IMPLEMENTATION_ROADMAP.md` and `80_RELEASE_1A_IMPLEMENTATION_PLAN.md` that were not done | `audit-reports/2026-12-04-cinematic-studio-audit/62_RELEASE_IMPLEMENTATION_ROADMAP.md`, `80_RELEASE_1A_IMPLEMENTATION_PLAN.md`, `01_EXECUTIVE_SUMMARY.md` section 9 |
| L-17 | Node Space: link graph nodes to shots, store models as ids, make the Sampler node do something, give Tracker/Stabilize/Inpaint real processing | Later | Bigger redesign of the node data model; typed ports, validation, resume and graph files are done. | APP-335 |
| L-18 | Merge the four prompt assembly paths inside the Project Hub (storyboard, filming, reference, persona) into the compile step | Later | They already end in the same per-model recipe; merging the assembly needs before/after comparisons with a real image and video model, which spend credit. | APP-339 |
| L-19 | Windowed shot lists (only the visible tiles exist) and a split of `ProjectHubWorkspace.tsx` | Later | At 5,000 shots the tile grids scroll at about 8 frames a second here (1,000 shots: 40). `content-visibility` made 1,000 shots smooth; real windowing needs the page structure changed. See `qa-reports/scale/2026-12-04-scale-baseline.md`. | APP-345 |

## Rule for agents

Whenever you finish a task and something is left for the owner, or you leave work for later on purpose, add a row here (next free `O-` or `L-` number; never reuse one), say what to do and point at the tracker row or report. Do this before you tell the user you are done. Commit this file with the rest of your work.
