# Release 3.2.229 - packaged build check (2026-12-09)

Built from commit `f2081378` (release commit over main `180deff0`, version 3.2.228), tag `v3.2.229` (local, not pushed).
Package: `F:/ai-video-production-editor-build/release-3.2.229/win-unpacked` (unpacked, unsigned, no installer). The QA copy was not touched.

## What is in it
- Offline transcription: a Whisper loop (one word or letter written over and over) is cut off, and a stretch that looped is read again with the other model (small or turbo) when it is installed (APP-543).
- Dub a clip, speaker tools: asking for a number of people no longer times out on a recording of a minute or two; the search stops when the next try would not fit and the closest result is returned with a note (APP-542).

## Checked
| Check | Result |
|---|---|
| Full suite on the branches before merge (PR 414: 4,830 of 4,834 pass, 0 fail, 4 skipped; PR 416: 4,836 of 4,840) and CI on both PRs | pass; not re-run on the release commit (version and changelog only) |
| `npm run build && npx electron-builder --dir` | EXIT=0 |
| Files in `win-unpacked` | 480 |
| `app.asar` sha256 | `b86e81c9f0761590ef0766a1035bd24cb14edcf44f2f88de3ebdfeb226182753`, 13,148 entries, `isexe` present |
| Strings in the asar | version 3.2.229, the loop-trim pattern, the speaker-count budget, the new model note |
| exe ProductVersion | 3.2.229.0 |
| Start on a robocopy scratch copy with its own profile | the page loaded, 1,651 characters of text, the electron, whisper and speaker bridges present |
| Earlier measurements (not on this package) | 8 real Hindi sentences, worker code in plain node: small word error 0.70 to 0.60, turbo 0.95 to 0.65; speaker count on 85.6 s of speech: finished in 128.7 s, or stopped early with a result at a 70 s budget |

## Not checked
- Both fixes in the running package (owner row O-69).
- No installer, macOS or Linux build.
