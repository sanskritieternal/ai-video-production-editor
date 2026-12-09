# Release 3.2.230 - packaged build check (2026-12-09)

Built from commit `8086f79b` (release commit over main `109e82b6`, version 3.2.229), tag `v3.2.230` (local, not pushed).
Package: `F:/ai-video-production-editor-build/release-3.2.230/win-unpacked` (unpacked, unsigned, no installer). The QA copy was not touched.

## What is in it
- Explainer videos, draw-on: a picture on a dark, textured ground (a chalkboard from an image model) no longer draws specks along its borders; the draw-on measures how rough the ground is and drops tiny specks. Pictures on a clean ground draw as before (APP-544).

## Checked
| Check | Result |
|---|---|
| Full suite on the PR branch (4,873 tests: 4,869 pass, 0 fail, 4 skipped) and CI on PR 422 | pass; not re-run on the release commit (version and changelog only) |
| `npm run build && npx electron-builder --dir` | EXIT=0 |
| Files in `win-unpacked` | 480 |
| `app.asar` sha256 | `193237741f6c4896f1c517880e1b8c5f5f5e9ec57f2ad858cf1d1aeeef4757a5`, 13,148 entries, `isexe` present |
| Strings in the asar | version 3.2.230, the new tolerance code |
| exe ProductVersion | 3.2.230.0 |
| Start on a robocopy scratch copy with its own profile | the page loaded, 2,074 characters of text, the electron bridge present |
| Earlier measurement (not on this package) | synthetic chalkboard: old tolerance 7,043 ink pixels, new one exactly the 1,686-pixel stroke in 1 piece |

## Not checked
- The draw-on in the running package, and on a real chalkboard picture from a model (owner row O-70).
- No installer, macOS or Linux build.
