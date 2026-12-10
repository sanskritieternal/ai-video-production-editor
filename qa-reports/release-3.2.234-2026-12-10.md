# Release 3.2.234, 2026-12-10

Content: APP-565 on top of 3.2.233 (plan 57, characters who speak on screen).

## Package
- Built from `a912d7e1` in `F:/ai-video-build-220` with `npm run build && npx electron-builder --dir` (06:47 to 06:53 UTC, EXIT=0).
- `release/win-unpacked`: 480 files; app.asar 13,148 entries, sha256 `c30355baf62f182378ec66a38790cfcd085e7e9db8e76c8c0eddc0987fd4e583`; exe ProductVersion 3.2.234.0.
- `npm test` on the release commit: 4,949 passed, 0 failed, 4 skipped. No CI run: the commit is not pushed.
- Tag `v3.2.234`, local only. The QA copy was not updated.

## Checked in a separate copy of the packaged app (no keys, scratch profile)
- 688 tools; four seeded speaking shots, one of them written for two speakers, on LTX 2.3 Pro.
- The two-speaker shot is refused by name and is no longer counted: **Record the speaking shots (3 left)**, and the question says "3 lines" and that the named voice speaks for characters with no voice.
- Confirmed with the free Edge voice: the panel then read "3 recorded, 0 to go".

## Seen once, not explained
- APP-566: the first start of the freshly copied app stayed on a blank window for more than three minutes with no tools. After closing it, a second start with a new profile was normal in under 15 seconds.

## Not checked
- Listening to the recordings, filming, changing a voice (owner row O-73).
- The test closed the app from the page right after seeding, and the scratch project on disk did not hold the seeded shots; saving on a normal close was not tested here.
- The scratch project was moved to `F:/ai-video-build-temp/pkg-3.2.234/test-project`.
