# 82 — Options A to E: results

Branch `claude/gifted-edison-347a1m`, 2026-12-04. Follows `81_RELEASE_1A_RESULTS.md`. The editor was run for real this time: Electron 41 under a virtual display (Xvfb) with an isolated profile, driven over the DevTools protocol and the local tool server. **No real paid generation was run.**

| Option | What | Seen live | Unit-tested | Tracker |
|---|---|---|---|---|
| A | Spending limits (per run, per session, optional cost); fal job ledger; first paid agent tool call asks the user; bulk queue no longer re-runs interrupted rows | Paid-tool dialog: refuse, allow, not asked again; `spend_guard_status` | spendGuard, ledger, batch run, bulk queue, approval | APP-306..309 |
| B | Director Apply sets the movement preset; Video Auto routing ids; shots follow scene moves | no | directorAgent, modelAutoSelect, shotsRemap | APP-310..312 |
| C | Restore Earlier Version dialog; snapshots before import and agent edits; last 5 failing tests explained | History list and restore end to end; read-only switch bug found and fixed; stacked-dialog bug found and fixed | history view, history store | APP-296, 303 |
| D | Stable `shotId`; "Out of date" tracking, persisted, `project_stale_shots` | Ids on open, stale after a prompt edit (not a note edit), chip on the Storyboard tile, still stale after close and reopen; a key-stability flaw found and fixed | shotIdentity (11) | APP-313, 314 |
| E | Clip disable (D), MCP screenshots, drawtext guard | Tool and a real D keypress; screenshots returned images | clipEnable, timeline tools, server tests | APP-315..317 |

Also seen live in this session (Release 1a): uncaught rejection leaves the app up with a notice; unknown project keys kept; read-only newer-format project; reference rename updates shots and refuses a name clash; path guard; MCP token checks.

## Final numbers
`tsc -p tsconfig.build.json` clean · `node scripts/run-tests.mjs`: **4,108 tests, 4,049 pass, 0 fail, 59 skipped, exit 0** (start of the audit: 3,974 / 3,780 / 110 / 84) · tracker check clean · `npm audit --omit=dev` 0.

## Still not verified live
- T5 key storage: this container has no OS keyring, so the encrypted store reports unavailable and the old behaviour was seen; the encrypted path is unit-tested only. Test it on Windows and macOS.
- T7 ComfyUI launch dialog (a native dialog).
- A real export with a disabled clip; snapshots before an import or agent edit; the per-page error panel; fal job resume against the real service; a spending limit stopping a real batch.

## Not done, on purpose
Upstream's render cache, proxy toggle, Fusion 3D, Photo editor tools, SAM audio (not asked for, large, overlap many of our files); the Electron major upgrade (needs packaged builds); references and timeline clips using `shotId`; per-project bulk queue; anything that spends money.

## Housekeeping
Two stray scratch files from my own mistake sit outside the repo at `/tracker_add2.py` and `/rowsA.py`. A safety check blocked my deleting them; they are harmless and can be removed.


> Update 2026-12-04: the items listed as not done here were worked on afterwards; see `84_FINAL_STATUS.md`.
