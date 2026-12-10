# Release 3.2.239, 2026-12-10

Content: APP-571 (the voice profile no longer contradicts a named accent or ages a seen character) on top of 3.2.238.

## Package
- Built from `7c7f9aed` (main `114df4a3` plus the 3.2.238 release commit) in `F:/ai-video-build-220` with `npm run build && npx electron-builder --dir` (13:44 to 13:51 UTC, EXIT=0).
- `release/win-unpacked`: 480 files; app.asar 13,148 entries, sha256 `6b00c508a193dc9d0613ef9be3ef03a5f06b5d376f05e2c944af3a6b124550b6`; exe ProductVersion 3.2.239.0.
- `npm test` on the release commit: 4,979 passed, 0 failed, 4 skipped. No CI run yet: the commit is not pushed.
- Tag `v3.2.239`, local. The QA copy was not updated.

## Checked
- A separate copy of the packaged app starts: 688 tools, the dashboard shows.

## Not checked
- The corrected prompt in the packaged app: no clip was filmed with it. Re-filming the hosted VEO Studio line of 2026-12-10 would show whether the accent comes through (owner row O-73).
