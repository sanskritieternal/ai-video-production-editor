# Release 3.2.219 (2026-12-08)

Built from commit ca2a02b6 (main 35f34fac = PR 371 merged, plus the version bump and changelog section). Unpacked build in `release-3.2.219/win-unpacked` of the build worktree; tag `v3.2.219` is local.

- app.asar sha256 `c34280947755408e75aa98fa2cc72adf2c6fcabb1abf9c6f3662c9e27cad5bc1`, 13,006 entries, 480 files, `isexe` present, version string 3.2.219 and the NotebookLM pin found in the asar.
- Full suite on this tree: 4,604 tests, 4,601 pass, 0 fail, 3 skipped.
- Packaged check on a robocopy copy (`vf/pkg219.mjs`, own profile and connection file, 10 of 10): Electron 45.6.1, Vivid with rail and card Home, Changelog marks 3.2.219, five pages in five colours, Project hub opens, Settings sections in the sidebar panel, MCP lists 688 tools (so the preload works under the explicit sandbox), no page errors, the owner's connection file untouched. No screenshots.
- Contents: audit batch 8 (Team page file, mode drift test, not-tried-yet hint, explicit sandbox) and batch 9 (pinned NotebookLM server, plugin file hashes, local-only ffmpeg inputs, CSP guard test), one id per model in the hub and pages, hub models added, own voice endpoint for narration, own avatar video endpoint.
- Not checked: any export in the packaged app (the ffmpeg whitelist is covered by tests with the shipped ffmpeg), a real plugin LUT download with a listed hash, running the pinned NotebookLM server through uv, Team/Director/Scene wall steps by clicking, dark mode and 1024 px width in the packaged app, any paid provider run.
- NOT in this build: PR 374 (VEO Studio custom JSON clip lengths, APP-493), merged to main after the build started.
- Tag v3.2.219 pushed and QA copy updated on the owner's word (480 files equal by sha256, exe hash equal, ProductVersion 3.2.219.0; the same two old files app-update.yml and elevate.exe remain); nothing ran from the QA folder.
