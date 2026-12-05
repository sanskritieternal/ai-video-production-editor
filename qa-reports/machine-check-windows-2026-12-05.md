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
