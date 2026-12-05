# Packaged check of 3.2.214 (2026-12-06)

- Release commit `93f157e4` on main `8cd160e1` (PR 325), branch `release/3.2.214`, annotated tag `v3.2.214` (local).
- Unpacked build, no installer: `F:/ai-video-production-editor-build/release-3.2.214/win-unpacked/`, built with `npm run build && npx electron-builder --dir`.
- `app.asar` sha256 `294d7007306400651535e1771cee35a5e347684fd2fe54934073a4570900cf5f`; 480 files, 13,006 asar entries.

## Source checks

Typecheck and build passed. Full tests: 4,423 reported, 4,419 passed, 3 skipped, 1 failed: `electron/secure-network-proxy.test.js` (APP-207), which then passed 12 of 12 in five runs alone. The error text was not captured.

## Packaged check: 11 of 11

Isolated copy with its own profile and connection file, no provider keys; only its own process was ended and the user's connection file was not changed.

- 688 agent tools, ready 10 s after start.
- `json-worker.js` is in the package; `endpoints_list` answers without keys.
- A generated video and sound were imported; an audio overwrite then a video overwrite landed on their own tracks (APP-414).
- A paid voice call was answered "Waiting for approval" and did not run (APP-422, APP-426).
- The Changelog page says version 3.2.214; no page errors.

## Not checked

An installer, real media, any provider call, the approval box answered by a person, the Color page and monitor rows in the packaged window, script import and transcription changes.
