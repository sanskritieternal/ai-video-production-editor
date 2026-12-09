# Release 3.2.227 - packaged build check (2026-12-09)

Built from commit `bcdc026b` (release commit over main `4659e10b`, version 3.2.226), tag `v3.2.227` (local, not pushed).
Package: `F:/ai-video-production-editor-build/release-3.2.227/win-unpacked` (unpacked, unsigned, no installer). The QA copy was not touched.

## What is in it
- Dub a clip, speaker tools: a non-English transcription language starts at threshold 0.7 and shows a note (APP-481).
- Offline transcription: a noise-only result for Gujarati now says Whisper small cannot read Gujarati (APP-480).
- Script Generator: the narrator is listed in the characters line of shots they voice; the importer keeps the narrator voice-only (GEN-010).
- Settings, Models: endpoint image and video models list the assistant and automatic-choice entry points (APP-464).
- Test editors keep voice models inside their own profile (APP-482).

## Checked
| Check | Result |
|---|---|
| Typecheck and the full suite (4,821 tests) on the same content before the merge to main | 4,817 pass, 0 fail, 4 skipped |
| CI on PR 406 (tracker, Ubuntu, Windows) | all pass |
| `npm run build && npx electron-builder --dir` | EXIT=0 |
| Files in `win-unpacked` | 480 |
| `app.asar` sha256 | `91b0ff1c5e4dd9bedf28f6bbe6f9e36b7983ab5d3156dba386792236bd1f6337`, 13,148 entries, `isexe` present |
| Version and the new strings in the asar | `"version": "3.2.227"`, the speaker note and the Gujarati error found |
| exe ProductVersion | 3.2.227.0 |
| Start on a robocopy scratch copy with its own profile | the page loaded, the app rendered 1,653 characters of text, the electron bridge was present |

## Not checked
- The five changes in the running package (only unit-tested): see owner row O-65.
- The suite was not re-run on the release commit itself (version and changelog only differ from the tested content).
- No installer, macOS or Linux build.
