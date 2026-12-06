# Packaged check of 3.2.215 (2026-12-06)

- Release commit `edefab5b` on main `0418f475` (PR 331), branch `release/3.2.215`, annotated tag `v3.2.215` (local).
- Unpacked build, no installer: `F:/ai-video-production-editor-build/release-3.2.215/win-unpacked/`, built with `npm run build && npx electron-builder --dir`.
- `app.asar` sha256 `b7a33f7d7ec0f9c408bf034424b57405b994fecae8f878225519fac7352f38c0`; 480 files.

## Source checks

Typecheck and build passed. Full tests: 4,434 reported, 4,431 passed, 0 failed, 3 skipped.

## Packaged check: 11 of 11

Isolated copy with its own profile and connection file, no provider keys; only its own process was ended and the user's connection file was not changed.

- 688 agent tools, ready 7 s after start.
- `endpoints_list` answers without keys; the worker file is in the package.
- A generated video and sound were imported; an audio overwrite then a video overwrite landed on their own tracks (APP-414).
- A paid voice call was answered "Waiting for approval" and did not run (APP-426).
- The Changelog page says "You are on version 3.2.215"; no page errors.

## What changed since 3.2.214

Small click targets on the editing pages (338 to 8 in the page audit). No other code change.

## Not checked

An installer, the larger click targets in the packaged window (only dev-server screenshots of Edit and Export were looked at), real media, any provider call, the approval box answered by a person.
