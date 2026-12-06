# Packaged check of 3.2.217 (2026-12-06)

- Release commit `bbc73d0c` on main `1a222382` (PR 343), branch `release/3.2.217`, annotated tag `v3.2.217` (local).
- Unpacked build, no installer: `F:/ai-video-production-editor-build/release-3.2.217/win-unpacked/`, built with `npm run build && npx electron-builder --dir --config.directories.output=release-3.2.217`.
- `app.asar` sha256 `51ac93201aa734ff8f61e8b90e9b7a77a337c5c3542930df3612f79de1a6f043`; 480 files, 13,005 entries; the asar holds `"version": "3.2.217"`, the Settings pages (`ai-overview`, `local-ai-sections`) and `isexe`.

## What is in it

Everything on main since 3.2.216: Local AI has no page of its own (APP-436), and the work of other sessions: Color Export .cube, Director shot rules for every format, offline cut detection, the 5 MB diagnostics log cap, NOTICE, and the Bulk queue, Project hub and Script Generator changes (APP-431 to APP-440).

## Source checks

Typecheck passed; the version, design-token and Settings-tab tests passed on the release commit (14 of 14). The full suite is not re-run on the built tree: it passed on main for the Local AI change (4,456 passed, 3 skipped, 0 failed), and GitHub's checks passed on main 5cbe1726. The audit batches (PRs 341 and 343) were merged after that and were not run here.

## Packaged check: 11 of 11

Copy of the package in `F:/ai-video-build-temp/pkg-3.2.217`, own profile and connection file, no provider keys, driven with Playwright. The first start of a fresh profile did not reach Settings within the wait (the same happened with 3.2.216); the second start passed.

- The app reports 3.2.217.
- Settings opens on five tabs, Overview first; six task tiles; the needs-attention line shows with no keys.
- Models and Defaults show; On this computer shows the three Local AI tabs.
- Agents: both tabs; Control from outside shows the connect panel in the desktop app.
- The sidebar Local AI entry opens Settings on On this computer (the old page is gone).
- No page errors.

## Not checked

The other sessions' changes in this build (Export .cube, Director rules, cut detection, the Bulk queue and Project hub changes) were not looked at in the packaged window; an agent tool call that opens the old Local AI route; an installer; screenshots (the screenshot call times out in this setup); real provider keys; Ollama, LM Studio or ComfyUI running.
