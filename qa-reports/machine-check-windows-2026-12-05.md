# Machine check report

- Date: 2026-12-05T04:10:38.259Z
- OS: win32 10.0.26300 (x64), Node v24.14.1

| Check | Result | Detail |
|---|---|---|
| start | PASS | editor started and answered a tool call on win32 |
| key store | PASS | stored encrypted: true; copy in page storage: false |
| managed keys on | PASS | enabled: true; page sees a placeholder and not the key: true |
| managed keys off | PASS | enabled after switching off: false |
| reference rename by id | PASS | shot 1 now lists ["Verify Mira Renamed"] after the rename, without editing the shot |
| not covered | SKIPPED | export, play-back, Premiere/Resolve import and anything paid are not tested by this script |

No check failed. SKIPPED means it did not run, not that it passed.

## Notes

- Commit tested: `da8e5e7`, built with `npm ci` and `npm run build` in a separate worktree; throw-away editor profile.
- The key store check uses a dummy key: it reads back and is not in page storage. No restart, no look at the file on disk, no provider call.
- macOS not run.

## Restart check (second run, same day)

A separate one-off script, same build, throw-away profile, dummy key stored as `replicate_api_key`, managed keys switched on, editor closed and started again. No provider call.

| Check | Result |
|---|---|
| `secrets.json` names the key but does not hold it in plain text | PASS |
| No file in the profile holds the key in plain text (UTF-8 or UTF-16) | PASS |
| Key survives the restart; managed keys still on | PASS |
| After the restart `localStorage.getItem` gives the placeholder | PASS |
| After the restart the page cannot read the real key at all | **FAIL**: `window.electron.secrets.loadAll()` returns it (APP-363) |

## After the APP-363 fix

Rebuilt with the fix; throw-away profile, dummy key, no provider call.

| Check | Result |
|---|---|
| Managed mode after restart: `secrets.loadAll()` gives the placeholder | PASS |
| Switched off in the same run: `loadAll()` still gives the placeholder | PASS |
| The page saving the placeholder back does not replace the stored key (read after a third start, managed off) | PASS |
| `scripts/verify-on-machine.mjs` again | all five checks PASS |
| `npm test` on Windows | 4261 pass, 2 fail (APP-364) |
| `npx tsc -p tsconfig.build.json --noEmit` and `npm run build` | PASS |
