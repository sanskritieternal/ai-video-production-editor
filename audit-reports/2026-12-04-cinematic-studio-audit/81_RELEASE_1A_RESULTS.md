# 81 — Release 1a results (what was built, what was checked)

Branch `claude/gifted-edison-347a1m`, 2026-12-04. Follows `80_RELEASE_1A_IMPLEMENTATION_PLAN.md`. **Task 0 (live checks) was not run: the editor cannot run in this container.** Everything below is unit-tested or type-checked only, and nothing is seen working in a running editor. The tracker rows APP-294 to APP-305 carry the same wording.

| Task | Tracker | Result | How checked |
|---|---|---|---|
| T1 error boundary + non-fatal rejections | APP-294 | Done | policy unit-tested; boundary and wiring type-checked |
| T2 version gate + unknown-key passthrough | APP-295 | Done (Save As does not carry unknown keys) | 22 tests through projectService |
| T3 rolling backup history | APP-296 | Backend done; restore dialog and import/agent snapshots **not built** | 7 tests, real temp folders |
| T4 reference rename | APP-297 | Done (interim, name-based) | 7 helper tests; debounce wiring type-checked |
| T5 keys out of plain localStorage | APP-298 | Done as encryption at rest; keys still readable by the running page; custom-endpoint auth field not covered | 17 tests |
| T6 file-IPC path guard | APP-299 | Done as a **deny-list**, not the allow-list in the audit | 10 tests |
| T7 ComfyUI launch approval | APP-300 | Done | 7 tests |
| T8 MCP server auth tests | APP-301 | Done (tests only) | 11 tests over HTTP |
| T9 PR CI workflow | APP-302 | Written; cannot run until the Actions account issue is fixed | YAML parses |
| T10 test suite | APP-303 | 110 failures → 5 | full run |
| T11 public-release check | APP-304 | Tuned; 9 findings in product content left for the owner | script run |
| T12 dependency advisories | APP-305 | cross-spawn (critical), ws, tar fixed; `npm audit --omit=dev` = 0; Electron not upgraded | npm audit |

## Update at the end of the roadmap work
Since this note: T3 got its restore dialog and more snapshot points, T5 got the custom video, custom endpoint and Unsplash keys, T10's five failures were fixed or explained (the presenter-audio one was the test), T11 passes by path allow-list, T12 upgraded Electron to 45.6.1 (`npm audit` 0 high or critical). The live checks of Task 0 were run in the editor in the later rounds (see `82` and `83`). See `84_FINAL_STATUS.md`.

## Final numbers (at the time of this note)
- `npx tsc -p tsconfig.build.json --noEmit`: exit 0. `vite build`: success (7.7 s). `build_master.py --check`: clean.
- `node scripts/run-tests.mjs`: **4,052 tests, 3,997 pass, 5 fail, 50 skipped** (start of session: 3,974 / 3,780 / 110 / 84).
- The 5 failures, not root-caused: two caption stand-in font height checks (fonts), one partial-export caption timing check, one reel presenter silence level, one test needing the Electron binary. They look environment-dependent but that was not proven.
- The 94 caption failures reported in the audit were the missing ffmpeg binary, not regressions (installing it removed them). Four burn-in tests now skip with a reason because the npm ffmpeg build has no drawtext filter.

## Deviations from the plan (and why)
- T6: deny-list instead of approved roots. Media lives anywhere and no flow could be run to prove an allow-list safe.
- T5: encryption at rest, not main-process injection. Dozens of callers read keys synchronously; a wrapper kept them unchanged.
- T12: no Electron upgrade (your decision); T3: no UI.
- T11: not driven to zero; the remaining hits are product data (style names, world templates, changelog lines).
- No version bump and no tag: nothing was packaged, so the CHANGELOG entry is under [Unreleased].

## Still needs you
Live checks (Task 0 list), fix the Actions account so CI runs, decide the 9 content hits, test the Electron upgrade on Windows and macOS, and the unverified secret-shaped string in the two large `future-improve/*.html` files.
