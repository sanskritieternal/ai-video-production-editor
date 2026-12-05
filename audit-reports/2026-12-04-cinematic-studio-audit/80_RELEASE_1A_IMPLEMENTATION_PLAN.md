# 80 — Release 1a implementation plan: safety floor

**Status (2026-12-04): the plan was approved and carried out; results are in `81_RELEASE_1A_RESULTS.md` and the final state in `84_FINAL_STATUS.md`. The text below is the original plan.** It turns Release 1a of `62_RELEASE_IMPLEMENTATION_ROADMAP.md` into tasks. Finding IDs (A-001 …) are in `data/IMPROVEMENT_BACKLOG.json` with evidence paths and acceptance criteria; this file adds order, steps, tests, rollback.

**Caveats you should weigh**
- 239 of 243 findings were not re-checked by me against the running app. **Task 0 verifies the ones this plan depends on before any code is written.** If a finding does not reproduce, its task is dropped, not forced.
- Effort tags are judgement calls (S ≈ days, M ≈ 1–2 weeks of one engineer), not measurements; replace them once we know who builds this and how fast.
- Every file path below was checked to exist in the tree on 2026-12-04; line numbers come from the reviewers and may have drifted, so re-read before editing.

## Goal and non-goals
**Goal:** a crash, a rename, an upgrade or an agent action cannot silently corrupt or orphan project data; secrets leave plaintext storage; releases are gated by CI.
**Non-goals (later releases):** stable shot/scene ids and stale tracking (1b), spend caps (R5), export parity (R6), splitting `ProjectHubWorkspace`, any upstream port. Do **not** refactor `ProjectHubWorkspace.tsx` (22.8k lines) in these PRs — touch the minimum lines, behind tests.

## Working rules (from `CLAUDE.md`, applies to every task)
- One branch per task group from latest `main`; recheck the free version number against `origin/main` before bumping; run `git status` first (other sessions may edit the same folder) and stage only your files.
- Each shipped build: patch version bump, `## [X.Y.Z]` in `CHANGELOG.md`, local annotated tag `vX.Y.Z` (tags stay local until you say push).
- Tracker: add/update the row in `tracker/APP.md`, run `python tracker/build_master.py`, commit both. Mark Completed only with the version and whether it was **checked live** or **only unit-tested**.
- Gates per PR: `npx tsc -p tsconfig.build.json --noEmit`, `npm test` (see T10 for known failures), `python tracker/build_master.py --check`.
- No push, PR, merge or tag push until you say so.
- New saved fields on `ShotPrompt`, `ReferenceItem`, `StoryBible`, world/outfit/age types need a `fieldGuide.ts` decision (written/planned/skipped) or the build fails.

## Task 0 — Live verification (gate; no code) · S
Needs the app running (the `ai-video-studio` MCP server was down during the audit) and **no paid generation**.
| Check | How | Pass = finding confirmed |
|---|---|---|
| A-001 | Dev build; force an error in a workspace (temporary throw in a scratch branch) and an unhandled `Promise.reject` from the console | Whole page replaced by overlay; sidebar gone |
| A-002 | Project with a character used in ≥2 shots; rename in Casting; open the shots and export a package | Shots still show the old name / join lost |
| A-003 | Add an unknown top-level key to a project JSON copy, open, save, diff | Key missing after save |
| A-005 | Save twice, inspect project folder | Only one `project.backup.json` |
| F-013 | DevTools → Application → localStorage after saving a key (use a dummy key, never a real one) | Plaintext value present |
| F-005 | From DevTools call the exposed `project:readFile` bridge with a path outside any project (a harmless file such as a temp text file) | Read succeeds |
| B-012 / APP-193 | Apply a Director treatment in-app; inspect resulting shot's `cameraMovementPreset` | Preset unset (decides whether to reopen APP-193) |
Output: a short results table appended to the audit folder (`81_TASK0_LIVE_CHECK_RESULTS.md`), tracker rows added for confirmed items. Unconfirmed items are removed from this plan.

## Task order and dependencies
```
T0 ─┬─ T1 error boundary ───────────────┐
    ├─ T2 schema version + passthrough ─┼─ T3 backup history ─ (later: R1b migration v2→v3)
    ├─ T4 reference rename (interim fix)│
    ├─ T5 safeStorage for secrets       │
    ├─ T6 IPC approved-roots            ├─ T7 ComfyUI exec confirm ─ T8 MCP auth tests
    └─ T9 CI workflow ─ T10 test fixes ─ T11 public-release ─ T12 npm audit
```
T9 should land early so the others run under a gate. T2 must precede any upstream port or new top-level project key.

## T1 — Error boundaries and non-fatal rejections (A-001) · S
- **Files:** `src/index.tsx` (handlers + `renderFatalError`, ~lines 16–46), `src/App.tsx` (workspace switch), pattern in `src/workspaces/StudioToolHost.tsx`, `src/services/appDialogs.ts` (`notify`).
- **Steps:** (1) create `src/components/WorkspaceErrorBoundary.tsx` copying the StudioToolHost pattern: message, **Try again**, **Save project now**, **Go to Dashboard**; (2) wrap each nav workspace render in `App.tsx`; (3) change the `unhandledrejection` handler to `notify(..., {tone:'warning'})` + console/diagnostic log, no `body.innerHTML = ''`; (4) keep the full-page overlay only for bootstrap failure (before React mounts) and `window.error` outside React.
- **Tests:** component test that a throwing child renders the fallback and the sidebar stays; unit test that the rejection handler calls `notify` and leaves `document.body` intact.
- **Acceptance:** thrown render error in one workspace → recoverable panel, rest usable; unhandled rejection → toast, not blank page; emergency save calls the existing project save path.
- **Risk:** swallowing real fatal errors — log everything to the existing diagnostics path. **Rollback:** revert the PR; no data change.

## T2 — Schema version gate and unknown-key passthrough (A-003, F-027) · M
- **Files:** `src/services/projectService.ts` (writer ~1468–1494, whitelisting saver ~1506–1716), `src/types.ts` (project type ~2139), `electron/main.js` (project read/write ~431–463), `electron/project-file-recovery.js`.
- **Steps:** (1) add `schemaVersion` (keep `version: 2` readable); (2) on load: newer than supported → open **read-only with a notice**, never overwrite; (3) keep unknown top-level keys in a passthrough bag and re-emit on save; (4) add `src/services/projectMigrations.ts` with an ordered list and one test per step (empty for now; R1b adds v2→v3); (5) snapshot the file before any migration.
- **Tests:** fixture with unknown key round-trips byte-equal; fixture with future version opens read-only; migration runner test with a fake step.
- **Acceptance:** per `A-003` / `F-027` in the JSON. **Compatibility:** existing v2 files load unchanged. **Rollback:** passthrough keys are inert for older builds; revert the PR.
- **Risk:** `fieldGuide.ts`/script-generator importer interactions — run the 989 scriptgen-area tests.

## T3 — Rolling backup history (A-005) · M (after T2)
- **Files:** `electron/project-file-recovery.js` (+ its test file), `electron/main.js`, a small restore dialog in the renderer.
- **Steps:** keep N (start with 10) timestamped gzip snapshots in a `.history` folder beside the project; snapshot on first save of a session, before package re-import, before agent apply, before migration; prune by count; "Restore version" lists date, shot count, size.
- **Must preserve:** current atomic-save + `project.backup.json` behaviour (8 tests pass today) — extend, don't replace.
- **Acceptance:** per `A-005`; disk use bounded. **Rollback:** feature flag off → old single-backup path.

## T4 — Reference rename keeps shots linked (A-002), interim fix · M
- **Files:** `src/workspaces/ProjectHubWorkspace.tsx` (input ~2186, `updateReferenceFields` ~9975), `src/types.ts` (~1665 name-based fields), `src/services/projectAgentTools.ts` (~144), Scene Wall linked refs.
- **Steps:** (1) commit name edits on blur/Enter, not per keystroke; (2) add `renameReference(id, newName)` that atomically rewrites `shot.characters`, `environment`, `products`, `contextReferences`, Scene Wall `linkedReferenceIds`, in one state update = one undo step; (3) warn on duplicate-name collision; (4) **no new saved fields**, so no `fieldGuide` change. Real id-based joins arrive in R1b.
- **Tests:** pure function tests for `renameReference` (shots, environment, products, collision); undo is one step.
- **Acceptance:** per `A-002`. **Risk:** hidden name consumers (package export, agent tools) — grep every read of those fields before merging.

## T5 — Secrets out of plaintext localStorage (F-013 = D-016) · M
- **Files:** `src/services/keyStorageService.ts`, `src/components/ApiKeyModal.tsx`, `src/components/OnboardingModal.tsx`, `src/services/cloudAuthService.ts`, `electron/main.js` + `electron/preload.js` (new IPC), `electron/redactSecrets.js`, the provider network bridge.
- **Steps:** (1) main process stores with `safeStorage.encryptString` in userData; renderer gets set/has/delete only, never get; (2) bridge attaches the key per provider server-side; (3) one-time migration of existing localStorage keys, then clear them (verify encrypted write succeeded before deleting); (4) handle `safeStorage.isEncryptionAvailable() === false` explicitly (Linux without keyring): warn and keep the old store rather than lose keys; (5) extend `redactSecrets` to new log paths.
- **Tests:** unit tests for the store and migration with a stubbed `safeStorage`; test that no `*_api_key` remains after migration.
- **Acceptance:** per `F-013`. **Risk (highest in 1a):** providers whose SDK call runs in the renderer must go through the bridge — inventory them first (`grep` key reads); cloud sync tokens. **Rollback:** keep a feature flag and the migration copy until verified live on Windows and macOS.

## T6 — Approved-roots for path-taking IPC (F-005) · M
- **Files:** `electron/main.js` (~417–502, 644–647), `electron/projectPaths.js` (+ tests), `electron/ipc-sender-guard.js` (**keep**, it is a strength).
- **Steps:** main-process registry of user-approved roots filled by dialogs, drag-drop and recent projects; every path-taking channel resolves inside a root; separate allow-list for media-cache and userData reads.
- **Tests:** registry unit tests; reading outside any root is rejected; opening via dialog still works. **Fix the 4 Windows-path assertions in T10 first** so the suite is trustworthy.
- **Risk:** breaking legitimate flows (importing from arbitrary folders, MCP tools passing paths) — list all callers first; roll out behind a setting that logs would-be denials for one release if needed.

## T7 — ComfyUI launch confirmation (F-006) · S–M (after T6)
- **Files:** `electron/main.js` (~1026–1057). Show a native confirmation with the full command line (same pattern as `networkProxy:approveHost`); store the launch command only in userData, ignore command/args/cwd in `project.json`. **Do not** port upstream's `shell:true` version.

## T8 — MCP server auth tests (F-008) · S
- **Files:** `electron/studio-mcp-server.js` + new test file. Cover no token → 401, wrong token → 403/401, bad Host, browser Origin, health. Token rotation as a follow-up.

## T9 — PR CI workflow (F-022) · S–M (do first or alongside T1)
- **Files:** `.github/workflows/` (new PR workflow), `RELEASE_PROCESS.md` (explains CI is off for an Actions account issue — **resolve that first; it is an account matter I cannot see**).
- **Steps:** on pull_request: `npm ci` (with scripts, so ffmpeg/electron binaries exist), `tsc -p tsconfig.build.json --noEmit`, `npm test`, `python tracker/build_master.py --check`, `node scripts/check-public-release.mjs`. Start as non-blocking until T10–T11 are green, then make required.

## T10 — Make the test suite trustworthy (F-024) · S–M
- Observed: 110 of 3,974 failed here — ffmpeg/Electron binaries missing (my `--ignore-scripts`), 4+ Windows-path assertions (`electron/projectPaths.test.js`, `electron/ffmpeg-handler-paths.test.js`), and **~94 caption/Devanagari/font assertions not root-caused**.
- **Steps:** rerun with a normal `npm ci` to see which failures remain; guard Windows-only assertions by `process.platform` or run on `windows-latest`; make binary-dependent tests skip with a reason; **then root-cause the caption failures** (libass/font environment vs a real regression) and record the verdict in the tracker.
- **Acceptance:** `npm test` green on ubuntu and windows runners.

## T11 — Public-release check (F-023) · S
- `node scripts/check-public-release.mjs --strict-artifacts` currently exits 1 with 22 findings. Inspect each; allow-list fixtures by path or rewrite them; keep the guard otherwise. Also have a human look at the unverified secret-shaped string in the two large `future-improve/*.html` files (do not paste it anywhere).

## T12 — Dependency advisories (F-025) · M
- `npm audit`: 1 critical (cross-spawn), 3 high (Electron, tar, ws). Use `overrides` for cross-spawn/ws/tar; plan the Electron upgrade as its own PR with the packaged smoke/verify scripts (`npm run` verify scripts in `package.json`) — packaged-app testing could **not** be done in this audit, so it needs your Windows/macOS machines.

## Tracker reconciliation (S)
Reopen or annotate APP-193 per Task 0's B-012 result; add one tracker row per task (next free `APP-xxx`; never reuse ids); rebuild `MASTER.md`.

## Release readiness gate for 1a
All hold, each shown with evidence: tsc clean · `npm test` green on Linux+Windows CI · `check-public-release` 0 findings · `npm audit --omit=dev` no high/critical · T1/T2/T4/T5/T6 acceptance criteria met and **checked live** (state which were only unit-tested) · v2 fixture opens, migrates, and the original is untouched · one packaged Windows and one macOS build smoke-tested by a person.

## Suggested PR sequence
1. T9 (CI, non-blocking) + T10 + T11 · 2. T1 · 3. T2 → T3 · 4. T4 · 5. T6 → T7 → T8 · 6. T5 (needs the most live testing) · 7. T12 · each PR = one tracker row + one version bump when it ships a build.

## Decisions I need from you
1. Approve Task 0 (needs the app running; no spend).
2. Who builds and at what pace — to replace the effort tags.
3. Is the CI-off Actions account issue something you can fix, or should CI run elsewhere?
4. Linux without a keyring (T5): warn-and-keep, or require a keyring?
5. Order: security first (T5/T6) or data-integrity first (T2/T3/T4)? I recommend data integrity, because T5/T6 carry the most regression risk.
