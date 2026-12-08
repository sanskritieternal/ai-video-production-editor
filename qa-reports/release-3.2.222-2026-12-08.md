# Release 3.2.222 - packaged build check (2026-12-08)

Built from commit `3412d021` (release commit over main `a50b93ca`, version 3.2.220), tag `v3.2.222`.
Package: `F:/ai-video-production-editor-build/release-3.2.222/win-unpacked` (unpacked, unsigned, no installer).

## What is in it
- Filming **Review model**: a vision model judges a filmed clip by its own frames (Gemini, OpenAI, Claude, Kimi, DeepSeek models), once per unchanged clip, falling back to the still picture.
- Filming **Ranking model** and **Ranking weights**: a text model picks the references for a shot (Gemini, OpenAI, Claude, DeepSeek, Kimi, GLM, Qwen), with approval and priority weights and a name-match fallback.
- Already on main under Unreleased: every other ffmpeg launch reads local routes only (APP-503), the collaboration policy for a hosted Supabase or Hocuspocus server (APP-501), VEO Studio Custom JSON clip lengths.
- NOT in it: PR 383 (World Labs frames policy, APP-504, in the 3.2.223 branch) and the 3.2.221 release branch (PR 381).

## Checked
| Check | Result |
|---|---|
| `tsc -p tsconfig.build.json --noEmit` | exit 0 |
| Full `npm test` on the exact built tree | 4681 run, 4678 pass, 0 fail, 3 skipped |
| `npm run build` and `npx electron-builder --dir --config.directories.output=release-3.2.222` | exit 0 |
| `app.asar` sha256 | `1208283b2ba5e8e20ea580b086aad021063d1f21be1b2febddb3d241be90d52e` (same on a copy) |
| `app.asar` entries / files in win-unpacked | 13,006 / 480; `isexe` present (6 entries) |
| `"version": "3.2.222"` and the changelog heading inside the asar | present; exe ProductVersion 3.2.222.0 |
| Strings from this release in the asar (Ranking weights, Review model, reference-ranking-config, kimi-k3.1-pro, deepseek-flash) | all present |
| Packaged exe run on a robocopy copy, isolated profile (`--user-data-dir`, CDP on 9347) | page `studio.html` loaded from the asar; the Dashboard rendered (Start, Dashboard, Projects, Distribution, My Project ...); `window.electron` bridge with 42 methods; the process tree was stopped by PID and the copy deleted |

The first isolated start showed an empty page text on the first read (page found, title set); the second start rendered the Dashboard within the wait. Cause of the slower first start not investigated.

## Not checked
- The new Filming controls (Review model, Ranking model, Ranking weights) in the packaged app, in dark and light, at 1600 and 1024 wide. Only rendered to HTML in a unit-style check before.
- Any provider call: no Claude, OpenAI, Kimi, DeepSeek, GLM or Qwen key was used, so every new model is listed-unverified (owner row O-44).
- The installer (only an unpacked build was made), signing, an export or a filming run in the package.
- The 3.2.221 and 3.2.223 packages.
