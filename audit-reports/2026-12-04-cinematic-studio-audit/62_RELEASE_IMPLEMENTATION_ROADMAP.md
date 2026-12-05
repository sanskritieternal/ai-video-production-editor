# 62 — Release-based implementation roadmap

> **Status (2026-12-04): all eight releases were worked on; see `84_FINAL_STATUS.md` for what is done, how it was checked and what is left.** The text below is the original plan and is kept as written.

No dates: development capacity was not measured. Effort tags are S/M/L/XL from the domain agents' judgement (S ≈ days, M ≈ 1–2 weeks, L ≈ several weeks, XL = multi-month for one engineer) — **estimates, not measurements**. Release numbers follow the repo's patch-per-build rule (`RELEASE_PROCESS.md`); each ships its own CHANGELOG section and local tag. **Nothing here is approved or started** — implementation waits for your review (brief rule 40).

Finding IDs refer to `60_PRIORITIZED_IMPROVEMENT_BACKLOG.md` / `data/IMPROVEMENT_BACKLOG.json`.

## Release 1 — Stability & foundation (adjusted: split into 1a safety, 1b identity)
**Objective:** no data loss, no silent dangling links, enforceable gates.
- 1a Safety: A-001 error boundaries (S) · A-003 schema version gate + migration registry + key passthrough for unknown top-level keys (M) · A-005 ≥3 backup generations (S) · F-013/D-016 `safeStorage` for keys/tokens, migrate existing localStorage (M) · F-005/F-006 IPC path allow-listing + ComfyUI executable allow-list (M) · F-022–F-025 CI on PRs (tsc + tests with binaries), fix 6 Windows-path tests, resolve `npm audit` critical/high, clear `check-public-release` (M) · root-cause the ~94 caption/Devanagari failures (S–M) · tracker row APP-193 reconcile with B-012 (S).
- 1b Identity: A-002 name→id references with a one-time migration (M) · A-004 stable shot/scene ids (L) · C-001 re-key shot drafts on scene move (S–M) · A-006/C-005 content hashes + stale flags on pictures/clips (L).
**Dependencies:** 1a before any upstream port (A-003). 1b blocks Releases 3–5, 7.
**Migration:** versioned project files; backup before migrate; read-old/write-new for one release.
**Acceptance:** rename a reference → 0 dangling shots; throw in any workspace → rest of app usable; open a v2 project → migrated copy, original untouched; CI red on failing test/audit.
**Risks:** `ProjectHubWorkspace` (22.8k lines) is the touch point for most fixes — change behind tests, do not refactor in the same PR. **Gate:** all A/F P0–P1 closed, `npm test` green on Linux+Windows CI.

## Release 2 — Unified cinematic knowledge
Thin typed registry + resolver + conflict table over existing libraries (B-040, M–L); canonical ids/aliases (B-013/B-014); fill gaps by profile data, not code: composition, weather, costume, props, sound/cut grammar (B-029/B-030/B-033/B-034, M each); make `ProductionFormat.shotDuration` and niche/format settings drive defaults and checker rules (C-006/C-007/C-009/C-010, M).
**Acceptance:** every library entry has a stable id and a consumer list generated from code (CI fails on an orphan library); checker flags a shot that violates its niche/format rules.
**Do not:** vector DB, new AI service.

## Release 3 — Director & Shot Designer (structured intent reaches generation)
Fix B-012 (S); expose coverage review and camera lint in-app (B-010/B-011, M); extend `ShotPrompt` with numeric/enum camera, composition, eyeline, screen-side fields, mapped per provider and *only where the provider can use them* (B-018/B-019/B-024, L); merge `promptStyle.ts` + `modelPromptGuides.ts` into one compile step with provenance (B-021/B-022, L); fix model-routing id namespace (D-004, S–M).
**Acceptance:** a Director treatment applied in-app yields identical structured fields to the MCP path; video request payload carries shot type/lens when the model supports it; routing test table passes for each page's ids.

## Release 4 — Character & continuity
Reference priority and approval states; cross-shot defect checks (beyond embedding similarity) with confidence and override; QA loop with a spend ceiling (D-035…D-041); extend film-look/voice drift detectors (keep as-is).
**Acceptance:** a seeded continuity break is detected and attributed to shot+reference; loop stops at the cap.

## Release 5 — Production automation & cost safety (pull the cost pieces forward to Release 1b/3 if budget allows)
Spend cap/budget (D-013, M) · persisted job ids + idempotency keys (D-012/D-028, M) · per-provider failure classification, Retry-After, AbortController (D-010/D-011, L) · human-approved paid gate (D-023, S–M) · per-project queue with estimate/retry/keep-awake, restart-safe states (D-029, L) · Node Space typed ports + connection validation + resume (D-017…D-021, L).
**Acceptance:** killing the app mid-batch and restarting resubmits **zero** already-paid jobs; a batch cannot exceed its cap.

## Release 6 — Professional editing & delivery
Export parity (E-001/E-002, L) · sequence frame rate incl. 23.976/29.97/DF (E-014, L) · loudness target (E-006, M) · interchange preflight relaxed + EDL + SRT/VTT (E-007/E-008, M–L; AAF only if a customer needs it) · audio policy global→scene→shot (E-023, M) · single audio render path (E-005, M) · selective ports UP-021, UP-022, UP-024 then render cache/proxy.
**Acceptance:** reference project preview-vs-export frame comparison within tolerance for every supported effect; round-trip import into Resolve and Premiere **actually performed** (never done so far).

## Release 7 — Long-form & scale
Measure first: build a synthetic 100/500/1,000/5,000-shot project and record open/save/scroll/memory (no numbers exist today; evidence stops at 75–90 shots). Then: list virtualization, split single `project.json`, chunked/continued shot requests (C-003/C-004/C-022), media indexing, safe cleanup/relink (E-037), `ProjectHubWorkspace` split.
**Gate:** budgets agreed *after* the baseline measurement.

## Release 8 — Differentiators (only if proven by use)
Port previs staging ideas + animatic (C-023/C-038) · AI rough-cut/take selection on real data · additional upstream features after licence checks.

## Cross-cutting rules
Every release: update `tracker/` rows, rebuild `MASTER.md`, report what was checked live vs unit-tested, keep `fieldGuide.ts` decisions for any saved-field change, no whole-upstream merges.
