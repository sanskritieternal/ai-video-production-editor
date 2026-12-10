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
- Whether the new voice sounds more Indian: only the owner can judge (owner row O-73).

## Checked later the same day, in the QA copy
- The line of 2026-12-10 was filmed again with hosted VEO Studio (Veo 3.1 Lite). The request sent said "Voice: English as spoken in India", "an adult woman", and no longer "neutral accent" or "middle-aged". The clip came back with sound.
