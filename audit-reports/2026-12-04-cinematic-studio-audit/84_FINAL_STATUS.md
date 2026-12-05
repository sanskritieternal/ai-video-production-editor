# 84 — Final status of the roadmap (2026-12-04)

Branch `claude/gifted-edison-347a1m`. This is the one document to read for **what is done, what was checked how, and what is left**. It replaces the
"draft" and "not done" lines of `62`, `80`, `81`, `82`, `83` and `01` (each now points here). Method throughout: the real editor under a virtual display
(Electron 45.6.1) for live checks, real ffmpeg for export checks, fakes for providers, **no paid generation**. "Seen live" means seen working in the
running editor or in a real render; "unit-tested" means automated tests only; "type-checked" means the build passes and nothing more.

Nothing was versioned, tagged, packaged, pushed as a tag, merged or turned into a pull request. The tracker rows are APP-294 to APP-360 in
`tracker/APP.md`; the open items for you are in `tracker/OWNER_TODO.md`.

## Release by release

| Release | State | Seen live | Unit-tested only / type-checked only | Left (owner list) |
|---|---|---|---|---|
| **1a Safety** | Built. Public-release check passes (the 9 product-content hits are allowed by path, as you decided). Electron upgraded to 45.6.1; `npm audit` 0 high or critical (6 moderate, dev tools only). Presenter-audio test fixed (it was the test). | Error panel, restore dialog and history, paid-tool approval dialog and token checks, app start on Electron 45 | Schema gate, backups, key storage, path guard, ComfyUI approval, MCP auth | CI never ran (Actions account, O-03); Windows and macOS runs of the key store and the Electron upgrade (O-04, O-08); a secret-shaped string in `future-improve/*.html` (O-07) |
| **1b Identity** | Built: `shotId`, out-of-date tracking, "Redo N out of date", links by number follow the shot, reference rename by name | Out-of-date mark and redo button | Tracking, number mapping and link rewrite | References are still linked by name, not id (L-08) |
| **2 Knowledge** | Registry, resolver, 16 conflict rules, composition, weather, eyeline and screen-side libraries, generated coverage document with a drift test | Vocabulary, search and conflicts through the tool server | Registry, coverage document, Director | Costume, prop, sound and cut-grammar libraries; shot-type, lighting and lens phrases still live in asset-bound data files (L-07) |
| **3 Director** | Eyeline, screen side, focus distance fields; Shot look pickers; in-app Review coverage panel; camera lint with screen-side and eyeline rules; one compile step for standalone prompts; framing words in the video prompt; Script Generator writes and reads the new fields | — | All of it (the panels and pickers were not opened in the running app) | Four prompt assembly paths inside the Project Hub still separate (L-18) |
| **4 Continuity** | Defect checks (outfit, missing/draft references, cast, location, light, props) with confidence, attribution to shot and reference, and "Intended" override; reference approval and priority; QA loop library with pass cap and spending limit; spending guard on the existing refine loops | — | All of it; a seeded outfit change is found and attributed to the shots and the reference | The in-app refine loops were not rewritten to use the loop library; no picture-based defect finder was added |
| **5 Automation and cost** | Spend limits, job ledger, paid-tool approval (earlier); failure classification with retry rules, abortable provider requests, bulk retries and Cancel running, keep-awake for the bulk queue; Node Space typed ports, connection checks, resume, graph files | Paid-tool dialog; bulk queue per project | Everything else, with fake providers | Node processing (Sampler is a pass-through; Tracker/Stabilize/Inpaint only toggle overlays), graph-to-shot links (L-17); a spending limit stopping a real run |
| **6 Editing and delivery** | Blend modes, halation and bloom in the export; loudness target; frame-rate model (23.976, 29.97, 59.94, drop-frame) in timecode, EDL, FCPXML and export; audio policy (project, scene, shot); one audio-source decision; chroma key, custom LUT, opacity keyframes, clip disable (earlier); EDL, SRT, VTT, Premiere XML | Real renders measured: screen gives cyan, multiply gives black, glow lights neighbouring pixels, -23 LUFS target measured within 2.5 LU, 29.97 render, EDL/SRT/VTT from the app | Frame-rate maths, xmeml structure, audio policy | AAF (O-13); opening the files in Premiere and Resolve (O-12); preview-versus-export frame comparison; render cache and proxy toggle (L-13) |
| **7 Scale** | Baseline at 100, 500, 1,000 and 5,000 shots; budgets; off-screen tile skipping; Bulk queue windowing; Media Health (unused, missing, copies, recoverable cleanup, relink) | Baseline numbers, scroll fix at 1,000 and 5,000 shots, 2,000-row bulk table, Media Health scan, cleanup, undo and relink | Budgets test, media module on real folders | Windowed shot lists and the 22,000-line Project Hub split (L-19); chunked shot requests (C-003, C-004, C-022); memory numbers; Windows and macOS |
| **8 Differentiators** | One piece: the dropped-frame meter from upstream | — | Meter | Previs, animatic, AI rough cut, SAM audio, Photo editor tools, 3D compositing, render cache (L-13) |

## What the numbers are

- `npx tsc -p tsconfig.build.json --noEmit`: clean. `node scripts/check-public-release.mjs`: passes. `python tracker/build_master.py`: 396 rows.
- `node scripts/run-tests.mjs` at the end of the work: see the last section.
- Scale baseline and budgets: `qa-reports/scale/2026-12-04-scale-baseline.md`. 1,000 shots open in 0.6 to 0.9 s and save in 0.3 to 0.4 s; scrolling their tiles went from 84 ms per frame to 25 ms; 5,000 shots open in 1.3 to 2.3 s, save in 0.7 to 1.2 s and scroll at about 8 frames a second (software rendering).

## Things that need a person, in order

1. **O-03** Fix the GitHub Actions account so the PR workflow runs, then run it on Linux and Windows.
2. **O-04, O-08** On Windows and macOS: key encryption, the Electron 45 build, start, open, play, export.
3. **O-05, O-07, O-11** The ComfyUI approval dialog with a real install; the secret-shaped string; live checks that need a provider or money.
4. **O-12** Import the Premiere XML into Premiere Pro and Resolve (the structure is tested, no import was run).
5. **O-01, O-02, O-09, O-10** Version and tag, pull request, the stray files at `/`, product name and licence.
6. Decide which of the later items (L-07, L-08, L-13, L-14, L-17, L-18, L-19, L-20) are wanted.

## What was not done, honestly

- Nothing in this container could open Premiere, Resolve, Avid, a Windows or macOS machine, or a paid provider, so none of those were tried.
- **Update 2026-12-05:** the Shot look pickers, the Review coverage panel, the audio policy panel, the reference approval controls, the frame-rate selector and the dropped-frame badge were clicked through in the running editor and work (APP-352). Windowed tile grids were seen at 5,000 shots (APP-353).
- Still **not seen live**: managed keys (APP-354, no keyring here), chunked shot requests (APP-358), the reference rename by id (APP-357), the new libraries in a real prompt, and SAM Audio / Mirelo (APP-360, fake services only, paid).
- Not ported, needing your decision: render cache and proxy toggle, Fusion 3D and depth, Photo editor tools, 3D Previs, SoundBrowser UI, other provider rows (L-13).
- No render of a halation or bloom was compared with the preview frame by frame.
- No real image or video model was asked to follow the new framing words, the audio policy, or the Director fields.

## Final numbers

`node scripts/run-tests.mjs` at the end of the work (2026-12-05): **4,264 tests, 4,205 pass, 58 skipped**; the one failure in that run was an ordering check in the explainer drafts store (two saves in the same millisecond), which is fixed by making the save time strictly increasing. Skips are tests that need a font, a filter or a binary this container lacks. Start of the audit: 3,974 tests, 110 failing. `npx tsc -p tsconfig.build.json --noEmit` is clean, `npx vite build` and the main-process build succeed, `node scripts/check-public-release.mjs` passes and `python tracker/build_master.py --check` is clean.
