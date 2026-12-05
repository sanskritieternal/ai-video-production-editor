# Packaged check, 3.2.211

Built from commit a1443e81 (tag v3.2.211) on 2026-12-05, Windows 11, in the build folder `F:/ai-video-production-editor-build` with `npm run build && npx electron-builder --dir`: the unpacked app only, no installer, unsigned.

- App: `F:/ai-video-production-editor-build/release-3.2.211/win-unpacked/AI Video Production Editor.exe` (480 files, about 1.45 GB)
- app.asar sha256 `bb79c1c3a8d48240f56fe431b5e1bdd70744c9f3da5b799106c1eb5f08579e56`, 13,005 entries
- Electron 45.6.1

`npm test` in the build folder, after the build: 4359 tests, 4356 passed, 0 failed, 3 skipped.

The packaged app was run with a throw-away profile and its own connection file, no provider calls: 13 of 13 passed.

- Runs on Electron 45.6.1; Vivid is the default, with the rail sidebar and the card Home.
- Guide scrolls and lists the page guides; Changelog marks 3.2.211 as this version.
- MCP lists 686 tools and shows the desktop connect panel.
- Classic can be chosen and is kept after a reload.
- Voice, Export, Timeline and Project work opened; no page errors.
- The test used its own connection file; the user's connection file was not touched.

Not checked: connecting an agent from the MCP page, a real project with media, real jobs filling the Home charts, export, sound, a provider call, the installer, macOS.

Not in this build: pull requests 311 and 312, merged into main after the tag.
