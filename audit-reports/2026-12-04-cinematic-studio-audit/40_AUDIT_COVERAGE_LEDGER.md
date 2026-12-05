# 40 — Audit coverage ledger

Source-code coverage and runtime-verification coverage are kept separate. **Complete audit coverage is not claimed.**

| Item | Value | Note |
|---|---|---|
| Tracked files | 2788 | `git ls-files` |
| `src/` files | 1829 | |
| Files individually read | **not counted** | 7 reviewers sampled by domain (grep + targeted reads); no per-file ledger was kept. Treat coverage as *domain-sampled*, not exhaustive |
| Workspaces discovered | ~40 nav workspaces + `studioToolsRegistry` tools (Agent A inventory) | the three biggest files (ProjectHub 22.8k, App 10.5k lines) were read selectively |
| Findings | 244 raw, 243 after merging D-016≡F-013 | 128 confirmed, 115 opportunities |
| Findings re-verified by lead | 4 (A-001, A-002 partial, A-003 partial, B-012) | rest rely on the domain agent's cited evidence |
| Upstream commits classified | 31 → 25 entries (UP-001…025) | agent G |
| Protected custom areas | 21 (CP-001…021) | agent G |
| Test files discovered | 497 | |
| Tests executed | full suite: 3974 tests, 3780 pass / 110 fail / 84 skipped | Linux, binaries missing |
| Tests blocked | ffmpeg-dependent and Electron-dependent tests | `--ignore-scripts` install |
| App runtime verification | **none** | no Electron launch, no render, no provider call |
| Not inspected (explicit) | ProjectHub body internals, Moodboard, SceneMap internals, storyboard drag-drop + start/end frames, packaged builds, signing, GitHub Actions status, Supabase RLS against a DB, live provider docs, competitors | see each domain report's "Unknowns" |

## Access limitations
Outbound network allow-list blocked many hosts; the `ai-video-studio` MCP server was down (app not running); paid generation not authorised; local checkout is shallow (origin attributions made by comparison against the upstream clone; merge-base `a368af4` was resolved only in the scratch clone).

## Known inconsistencies between reviewers (not hidden)
- Agents A–F said the merge-base was unavailable in the local shallow clone and derived origins from upstream path presence/line-count proxies; Agent G resolved the merge-base. **Origin labels outside G's register are therefore approximate.**
- Tool-count: changelog says ~675 MCP tools; reviewer grep found 332 explicit names. Unresolved.
- E5 labels in F's findings denote executed tooling (tests/audit/build), not app runtime.
- B-012 contradicts tracker APP-193 (Closed). Unresolved; needs a live check.
