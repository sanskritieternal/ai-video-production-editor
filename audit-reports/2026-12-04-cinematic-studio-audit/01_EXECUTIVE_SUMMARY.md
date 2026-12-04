# 01 — Executive summary

**AI Cinematic Studio — current state audit, gap analysis and blueprint**

> **Update 2026-12-04, end of the roadmap work:** this summary describes the repository **as it was when audited**. Since then the roadmap's eight releases were worked on; what is done, how each part was checked and what is left is in `84_FINAL_STATUS.md`. The figures below (tests, tracker rows, findings) are the audit-time figures.
Audit date 2026-12-04 · repo `sanskritieternal/ai-video-production-editor` · branch `claude/gifted-edison-347a1m` · HEAD `1b46f14` · app version 3.2.208 · GPL-3.0-or-later

> **How far to trust this report.** Seven specialist reviewers read source and ran tests/tooling. **Nobody launched the Electron app, called a paid provider, or rendered a video** (no Electron/ffmpeg binaries in this container, the `ai-video-studio` MCP server was not running, and paid generation was not authorised). So the strongest evidence level reached for any *product* behaviour is **E4 (a test exists/passed)**. Build/test/audit tooling output is labelled E5 in the findings but is *tooling* runtime, not app runtime. Test plans A–L (§32 of the brief) were **not executed**. Competitor benchmarking and provider-capability verification against live docs were **not done** (outbound network blocked). Where this report names a lead-verified claim it says so; everything else is the domain reviewer's evidence, cited by path in the findings. Section scores are given as coarse levels, not 0–100, because that precision would be unsupported.

## 1. Ground truth about the repository

| Fact | Value | Method |
|---|---|---|
| Our `main` history | **1,555 commits** (the local checkout is shallow: 231 visible) | `git fetch --depth=3000` in a scratch clone |
| Fork point | `a368af4`, 2026-10-28, upstream v3.2.0 | `git merge-base` |
| Custom-only commits since fork | **1,404** (858 non-merge) | `git rev-list` |
| Upstream-only commits since fork | **31**, shipping v3.3.0/3.3.1/3.4.0 on 2026-12-02 | same |
| Divergence | fork: 1,930 files, +238k/−11k lines · upstream: 143 files, +15k/−2k | `git diff --shortstat` |
| Size | 2,788 tracked files; ~329k lines TS/TSX in `src/`; ~26k lines Electron JS | `git ls-files`, `wc` |
| Tests | 497 test files (401 src, 93 electron, 3 scripts); full run **3,974 tests: 3,780 pass, 110 fail, 84 skipped** (150 s) | executed by Agent F |
| Typecheck | `tsc -p tsconfig.build.json` exit 0 | executed |
| Tracker | 338 rows (APP 293, GEN 45): 304 Completed, 18 Closed, 5 Pending, 4 Needs you, 4 Blocked(key), 3 On hold | `tracker/*.md` |
| Uncommitted work at start | none | `git status` |

The 110 test failures are all in `electron/*.test.js`. Confirmed causes: missing `ffmpeg-static`/Electron binaries (I installed with `--ignore-scripts`) and 6 Windows-path assertions failing on Linux. **~94 caption/Devanagari assertion failures were not root-caused** — do not call them regressions or environment noise until someone looks.

## 2. What we already have (verified capabilities)

Evidence-backed by source and passing tests (not by live use unless the tracker says so):
- A large, working **Project Hub** production pipeline (concept → references → shots → filming) with character/world/wardrobe tooling, and dozens of further workspaces/tools (Edit, Export, Color, Fusion, Sound, Voice, Upscale, Photo, Node Space, Bulk Queue, Local AI, Scene Wall, Set Design, Scene Map, Moodboard, Reel, Promo, Explainer, Avatar, Microdrama…).
- A **Script Generator** (research → brief → bible → script → shots → check → extras → import) with a Python-parity TypeScript checker, importers, and a `fieldGuide.ts` build gate that forces a decision for every new saved field. 980/989 scriptgen-area tests passed in Agent C's run.
- A **cinematic knowledge layer**: shot-type, lens, camera-movement, lighting, film-look/style libraries, genre/niche rules, emotion→camera rules, camera lint/advice, director personas.
- **Production plumbing**: per-capability provider defaults + custom video endpoint, 49 provider records, Bulk Queue, batch guard/estimate, autonomous queue, a generate→review→refine→keep-best Filming loop, film-look and voice drift detectors.
- **Agent surface**: an MCP server and assistant backends (Claude/Codex/Gemini text); the changelog states ~675 tools (the reviewer's own grep found 332 explicit names, so treat 675 as unverified).
- **Editing/finishing**: multi-track timeline, speed ramps, rough-cut replace, linked selection, 35 caption looks with Arabic/Devanagari handling, a strong voice/dub/offline-TTS stack, a GPU FX stack and Color-page grades baked through the same renderer as the preview.
- **Safety engineering worth keeping**: IPC sender guard, DNS-pinned network bridge, trash guard, secret redaction, atomic project saves + recovery file (their unit tests passed).

## 3. Where we are better than upstream (evidence: absent upstream by `git ls-tree`, 21 protected areas)

Script Generator, tracker and agent rules, QA reports, caption styles/fonts, reel/promo/explainer/analysis tools, film-look layer, offline+cloud voice stack, per-capability provider defaults and custom video endpoint, bulk/autonomous queue, Electron security guards (upstream v3.4.0 `main.js` lacks the sender guard and still uses `shell:true` for ComfyUI), brand kits/publishing, speed-ramp/rough-cut, richer character sheets (turnaround, 32 expressions, 12 poses). Full list: `data/custom_protection_register.json` (CP-001…021) and `data/custom_vs_upstream_matrix.csv`.

## 4. Where upstream is better (selective adoption only — never a whole merge)

A dry-run `git merge-tree` of our `main` with upstream gives **33 conflicted files / 81 hunks**; 65 files were touched by both sides. Worst: `ProjectHubWorkspace` (10 hunks), `ImageGenerationWorkspace` (8), `PhotoWorkspace` (8). The 31 upstream commits map to 25 register entries (UP-001…025). Highest-value, lowest-risk items:
- **UP-021** clip enable/disable (D key) with mixdown filter; **UP-022** MCP `studio_screenshot`; **UP-024** ffmpeg burn-in test guard (P1).
- **3D Previs** (storyboard → animated 3D scenes, camera per shot, animatic): we have **no equivalent** (C-023, C-038). Port `previs/staging.ts` ideas, not the whole workspace.
- Edit render cache / proxy toggle / dropped-frame meter, SAM-based Photo selection tools, Fusion 3D + depth (licence of Depth Anything V2 weights **unverified** — check before adopting), SAM Audio separation.
- Provider rows (GPT Image 2.6, Seedream 5.5/BytePlus, ElevenLabs v4 — take the model row only, **reject** the upstream default flip, per `docs/UPSTREAM_UPDATE_POLICY.md`).
- Upstream's only dependency delta: `onnxruntime-web ^1.31.1`. No upstream security fixes were found.

## 5. What is not working / confirmed defects (highest priority)

Counts after merging one duplicate: **243 findings** (128 confirmed, 115 opportunities); priority P0 3 · P1 27 · P2 93 · P3 94 · P4 22 · P5 4. P0–P1 detail is in `60_PRIORITIZED_IMPROVEMENT_BACKLOG.md`. The ones that matter most:

| # | Finding | Why it matters | Lead check |
|---|---|---|---|
| A-001 | Any unhandled error/rejection replaces the whole app with a stack-trace overlay (`document.body.innerHTML=''`); no error boundary around App or the workspaces | One bad promise can look like data loss | **verified** |
| A-002 | Renaming a character/location/prop does not update shots that reference it by name | Silent broken links across a project | partly verified (propagation elsewhere not traced) |
| A-003 | Project file has `version: 2` written but never read; saver whitelists top-level keys, so new keys (e.g. upstream `previs`) would be dropped; one backup generation | Migration and data-loss risk before any upstream port | partly verified |
| A-004/A-006, C-005 | A shot is a bare integer; nothing marks images/clips stale after a script, prompt or reference edit; re-import keeps old media when a prompt changed | Cannot answer "what must regenerate?" — the core of selective regeneration | domain agent |
| C-001 | Shot drafts keyed by scene index drift when scenes move | Shot sheets can attach to the wrong scene | domain agent |
| B-012 | Director apply writes `"Camera: <word>"` text and never sets the movement preset; tracker APP-193 is Closed as "fixed" | Tracker vs source conflict | **verified** (fix may live elsewhere) |
| D-004 | Video page "Auto" model routing uses a different id namespace than its ranking table (executed once as a pure function: dialogue → `gemini-omni`, action → Kling v3) | Auto-routing does not do what the docs say | domain agent |
| D-013/D-023 | No spend cap anywhere; MCP paid-gate is a self-supplied `confirm:true` | Uncontrolled spend by an agent or batch | domain agent |
| D-012/D-028/D-029 | fal job ids not persisted + timeout treated retryable; Filming worst case 18 renders/shot (arithmetic from constants); Bulk Queue re-queues rows running at restart, global, capped at 1,000 | Duplicate paid renders | domain agent |
| E-001/E-002 | HQ export throws on chroma key, blend modes, custom .cube LUT, opacity keyframes; silently drops halation/bloom | Preview ≠ export | domain agent |
| E-007/E-008 | FCPXML/OTIO refuse any clip with a transition/speed/effect/text; no EDL/AAF/SRT/VTT export | Cannot hand off to Resolve/Premiere | domain agent |
| E-014 | Fixed 24 fps timecode; no 23.976/29.97/drop-frame | Broadcast/interchange blocker | domain agent |
| F-013 | API keys and cloud OAuth tokens in plaintext renderer localStorage | Credential exposure | domain agent |
| F-022–F-025 | CI off; `check-public-release` fails (22 findings); `npm audit`: 10 vulns (1 critical cross-spawn, 3 high incl. Electron) | Release gates not enforced | executed |
| F-005/F-006 | File IPC trusts renderer-supplied absolute paths; `comfyui:start` runs any executable named in settings | Local code-execution surface | domain agent |

A secret-shaped string appears in two 43 MB HTML files under `future-improve/`. It was **not printed or verified**; treat as unconfirmed until a human checks it.

## 6. What is incomplete, disconnected, missing

- **Incomplete / limited:** Casting (partial), Settings (modal only), Node Space (19 node kinds; ports are names not types; Sampler is a pass-through; Tracker/Stabilize/AI-Inpaint nodes only toggle preview overlays; sequential only, no resume), Microdrama (AI script draft is a mock of three hardcoded scripts), Scene Wall (page switch falls to a placeholder case), animatic (none), LUT export (MCP-only).
- **Disconnected:** `ProductionFormat.shotDuration` (13 formats) read by no code; 26 niches / 13 formats / 27 camera starters are prompt text or click suggestions, the checker validates only the niche name; the deterministic coverage review and camera lint are MCP-only or one card; the Director vocabulary covers 15 of 34 shot types and 7 of 39 lights; ShotPrompt has no numeric focal length/aperture/focus/composition/eyeline/screen side, so those reach generation only as prompt text.
- **Missing:** Prompt Studio, composition/weather/costume/prop libraries, project/scene/shot **audio policy**, delivery loudness target, sequence frame rate, Take/Scene/Season/Episode entities, approval states, relink/duplicate/cleanup of media, spend caps, project schema migration, command palette, list virtualization, localisation of the editor UI.
- **Duplicated:** ~12.5k lines of unreachable root-level legacy code (`components/ hooks/ services/ utils/ workspaces/`); two overlapping prompt compilers; prompt assembly copied in ≥4 places; two audio render paths chosen by whether the Sound page was opened; `future-improve/` vs `future-improvements/`.

## 7. What to preserve · improve · redesign · add · not add

- **Preserve:** the 21 areas in the protection register; the safety guards; `fieldGuide.ts` gate; tracker discipline; project-file recovery; film-look/voice drift detectors; the mixer, caption and voice stacks; Python/TS checker parity.
- **Improve (no rebuild):** Director apply path; model routing ids; export parity; interchange preflight; failure classification across providers; stale tracking.
- **Redesign (evidenced):** shot/scene identity + dependency graph (stable ids, content hashes, stale flags); `ProjectHubWorkspace` (22.8k lines, 177 `useState`) split along its 11 phases; a single typed model registry (49 provider records exist, per-model data is scattered over many lists); credential storage.
- **Add:** a thin typed Cinematic Knowledge registry with resolver and conflict table (B-040 — justified by measured drift, **not** a vector DB: lookups are by id/alias over <1,000 curated entries); spend caps + idempotent jobs; audio policy; EDL/SRT/VTT export; error boundaries; schema versioning; minimal QA loop with spend ceiling (D-041).
- **Do not add:** vector DB/RAG infrastructure, per-genre standalone modules (use profiles), a full 3D engine, a clone of Resolve/Premiere, a multi-agent director swarm, SaaS conversion.

## 8. Build order (dependency-aware) — see `62_RELEASE_IMPLEMENTATION_ROADMAP.md`

1. **Safety floor:** error boundary, schema version + migration + ≥3 backup generations, name→id references, safeStorage, IPC path allow-listing, ComfyUI exec allow-list, CI gate, `npm audit` fixes.
2. **Identity + staleness:** stable shot/scene ids, content hashes, stale flags — everything else (selective regeneration, continuity, previs port, agent) depends on it.
3. **Cost safety:** spend cap, persisted job ids, idempotency keys, fixed routing ids.
4. **Knowledge → execution:** registry, wire Director/MCP paths to presets, expose shot fields to generation requests.
5. **Export parity + interchange + frame rate + loudness.**
6. Then continuity/QA loop, node-space typing, long-form scale, selective upstream ports.

## 9. Production-readiness gates (measurable)

`tsc` clean (met) · `npm test` 100% on Linux+Windows CI with binaries installed (not met: 110 fail) · `npm audit` no critical/high (not met) · `check-public-release` 0 findings (not met: 22) · crash in any workspace leaves rest of app usable (not met) · rename/move/delete of a reference or scene leaves zero dangling links (not met) · export of a reference project is frame-equal to preview for every supported effect (not met, E-001/002) · a 500-shot synthetic project opens, scrolls and saves within agreed budgets (**unmeasured** — no benchmark exists) · a paid batch cannot exceed its declared cap (not met).

## 10. How it becomes industry-leading

The defensible edge is not another generator wrapper; it is **knowledge-driven, explainable, selectively regenerating production control**: a script/shot change marks exactly the stale pictures/clips; the Director's decisions are structured (shot type, lens, movement, eyeline) and reach the generation request, not just prompt text; every paid job is capped, idempotent and attributable; the cut round-trips to Resolve/Premiere. Competitor comparison (Flow, Runway, LTX Studio, ComfyUI, Resolve, etc.) was **not performed** — no live data was reachable; do it as a follow-up before positioning claims.

## 11. Audit limits

See `40_AUDIT_COVERAGE_LEDGER.md`. Not covered: runtime behaviour of the desktop app, real generations/costs/throughput, packaged builds/signing, Supabase RLS against a database, GitHub Actions state, Moodboard/SceneMap/ProjectHub body internals, storyboard drag-drop and start/end-frame flows (UNVERIFIED), live competitor/provider documentation.
