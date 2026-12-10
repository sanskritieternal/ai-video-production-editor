# Release 3.2.233, 2026-12-10

Content: plan 57, characters who speak on screen (APP-559 to APP-564), merged as PR 431.

## Package
- Built from main `1b3bc9ed` in `F:/ai-video-build-220` with `npm run build && npx electron-builder --dir` (06:09 to 06:19 UTC, EXIT=0).
- `release/win-unpacked`: 480 files; app.asar 13,148 entries, sha256 `d240941effb882f4d1761d97c30b7bb5bb257496dc1d538433218e109c68703e`; exe ProductVersion 3.2.233.0.
- CI on `1b3bc9ed`: typecheck and tests passed on Windows and Ubuntu, tracker check passed. Local suite on the same tree: 4,947 passed, 0 failed, 4 skipped.
- Tag `v3.2.233`, local only. The QA copy was not updated.

## Checked in a separate copy of the packaged app (no keys, scratch profile)
- Starts; 688 tools.
- Four seeded speaking shots: the Filming page shows **Characters on screen** with its four choices, the two-speaker shot is refused by name, and the conversation of shots 1 to 3 is listed with framing hints.
- With LTX 2.3 Pro: speakers with no voice are marked, the **Record the speaking shots** button appears and its question names the voice (Edge, the narrator voice) and the characters with no voice. Cancelled; nothing recorded.

## Found
- **APP-565:** the shot written for two speakers is still counted by **Record the speaking shots** (4 lines instead of 3), so confirming would record both lines in one voice.

## Not checked
- No recording, no filming, no voice change, no listening (owner row O-73).
- The test run created a scratch project in `Documents/AI Video Projects`; it was moved to `F:/ai-video-build-temp/pkg-3.2.233/test-project`.
