# Packaged check of 3.2.216 (2026-12-06)

- Release commit `f37a3a94` on main `b1b438d5` (PR 338), branch `release/3.2.216`, annotated tag `v3.2.216` (local).
- Unpacked build, no installer: `F:/ai-video-production-editor-build/release-3.2.216/win-unpacked/`, built with `npm run build && npx electron-builder --dir --config.directories.output=release-3.2.216`.
- `app.asar` sha256 `2984af3c6719430f3247c20c7ee97a6ecbadb4e50a62c86f17eb421563b5c571`; 480 files, 13,006 entries; the asar holds `"version": "3.2.216"`, the Overview and Agents code, and `isexe`.

## What is in it

The Settings work, all in the AI providers area: four tabs (APP-428), an Overview first (APP-430), Local AI under On this computer and one Agents page (APP-429). No other change since 3.2.215.

## Source checks

Typecheck and the version, design-token, tab and readiness tests passed on the release commit (24 of 24). The full suite is not re-run here: GitHub's checks on `main` b1b438d5 (typecheck and tests on Windows and Linux, tracker) passed, and this build is that commit plus the release commit.

## Packaged check: 11 of 11

Copy of the package in `F:/ai-video-build-temp/pkg-3.2.216`, own profile and connection file, no provider keys, driven with Playwright.

- The app reports 3.2.216.
- Settings opens on five tabs, Overview first; six task tiles; the needs-attention line shows with no keys.
- Models tab shows the model list; Defaults has the preferred provider control.
- On this computer shows the three Local AI tabs.
- Agents: the first tab shows the pipeline text provider; Control from outside shows the connect panel (it needs the desktop app).
- The sidebar Local AI entry opens Settings on On this computer.
- No page errors.

## Not checked

An installer; screenshots (the screenshot call timed out in this setup, so none were looked at); dark mode of the new pages in the packaged window; Ollama, LM Studio or ComfyUI running behind On this computer; connecting Claude Code or Codex from Control from outside; real provider keys; the Overview against the owner's real keys (owner item O-33).
