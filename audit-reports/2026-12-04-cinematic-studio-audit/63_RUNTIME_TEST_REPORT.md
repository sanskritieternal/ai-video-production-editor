# 63 — Runtime test report

**Plans A–L from the brief (short film, documentary, animation, devotional, nature, meditation, multi-model, selective regeneration, edit+render, large-scale, regression, failure recovery) were NOT executed.** Reason: no Electron/ffmpeg binaries here, app not running, paid generation not authorised. Below is only what was actually run.

| Command | Scope | Exit | Result |
|---|---|---|---|
| `node scripts/run-tests.mjs  (the script behind `npm test`; --test-concurrency=1 over src/*` | full suite, 497 test files | 1 | 3974 tests: 3780 pass / 110 fail / 84 skip |
| `npx tsc -p tsconfig.build.json --noEmit` | src/ (tests excluded) | 0 | Typecheck clean. |
| `node --test electron/projectPaths.test.js electron/ffmpeg-handler-paths.test.js electron/l` | security-relevant electron unit tests | 1 | 50 tests: 44 pass / 6 fail / 0 skip |
| `npm audit --json` | dependency advisories via registry proxy | 1 | 10 vulnerabilities: 1 critical (cross-spawn), 3 high (electron, tar, ws), 6 moderate (electron-builder chain, minimatch); 857 total deps (339 prod) |
| `node scripts/check-public-release.mjs --strict-artifacts (and without --strict-artifacts)` | repo content gate | 1 | 22 findings in both modes; no blocked artifact files |
| `python3 tracker/build_master.py --check` | tracker | 0 | MASTER.md is up to date |
| `npx vite build --outDir <scratchpad>/dist_F --emptyOutDir` | renderer bundle (output outside repo) | 0 | dist 62 MB; App chunk 6,673,508 B; ProjectHubWorkspace chunk 2,580,120 B; pdf.worker 2,209,730 B; >500 kB chunk warning |

Other executed items by agents: Agent A ran project-file-recovery tests (8, pass); Agent B 14 cinematic test files (129 pass); Agent C 989 tests (980 pass, 9 unclassified); Agent D 9 test files (78 pass) + one pure-function run of `pickVideoModel`; Agent E 50 pure tests (interchange, preflight, editOps, history) pass.

Full machine-readable record: `data/test_results.json`. Failures root-caused: 14 ffmpeg ENOENT, 1 Electron-not-installed, 4+ Windows-path assertions. **Not root-caused: ~94 caption/Devanagari/font assertion failures.**