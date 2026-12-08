# Release 3.2.224 - packaged build check (2026-12-08)

Built from commit `34f0566a` (release commit over main `57ece718`, version 3.2.223), tag `v3.2.224` (local).
Package: `F:/ai-video-production-editor-build/release-3.2.224/win-unpacked` (unpacked, unsigned, no installer).

## What is in it
- Settings, AI providers, Anthropic Claude: **Fetch models** sends Anthropic's own headers (`x-api-key`, `anthropic-version: 2023-06-01`) and asks for 1000 models a page, so it no longer ends in "HTTP 400: anthropic-version: header is required" (APP-505, PR 386). Everything else on main is as in 3.2.223.

## Checked
| Check | Result |
|---|---|
| `tsc -p tsconfig.build.json --noEmit` | exit 0 |
| Full `npm test` on the exact built tree | 4687 run, 4684 pass, 0 fail, 3 skipped |
| `npm run build` and `npx electron-builder --dir --config.directories.output=release-3.2.224` | exit 0 |
| `app.asar` sha256 | `97399b2c0079145534d5660ba0fbd342ebc3da8eaee910bc1a4198f97d266ddf` (same on a copy) |
| `app.asar` entries / files in win-unpacked | 13,006 / 480; `isexe` present (6 entries) |
| `"version": "3.2.224"` and the changelog heading inside the asar; exe ProductVersion | present; 3.2.224.0 |
| The fix inside the asar (`models?limit=1000`, `anthropic-version`) | present |
| Packaged exe run on a robocopy copy, isolated profile (`--user-data-dir`, CDP on 9348) | page loaded from the asar; the Dashboard rendered (Simple mode); the process tree was stopped by PID and the copy deleted |
| Request shape of the fix | unit tests (3) and one call to the live Anthropic API with a placeholder key: 401 invalid x-api-key (the key is checked), not the header error |

## Not checked
- **The Fetch models button in the packaged app.** A scripted click-through from the Dashboard to Settings, AI providers, Anthropic Claude did not reach the Anthropic card after four attempts (the clicks on "Open Settings" and "Add a provider key" did not open Settings in the script), so the request the page sends was not read in the package. Check it by hand (owner row O-48).
- Any call with a real key: the Anthropic key in the user environment is rejected (401), so no review or ranking call was made (O-44).
- The installer, signing, an export or a filming run in the package.
