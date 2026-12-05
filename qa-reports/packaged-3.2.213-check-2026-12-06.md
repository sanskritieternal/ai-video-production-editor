# Packaged check, 3.2.213

Built from commit 937e2bc9 (tag v3.2.213) on 2026-12-06, Windows 11, in the build folder `F:/ai-video-production-editor-build` with `npm run build && npx electron-builder --dir`: the unpacked app only, no installer, unsigned.

- App: `F:/ai-video-production-editor-build/release-3.2.213/win-unpacked/AI Video Production Editor.exe` (480 files)
- app.asar sha256 `7164fae8cfd5269948911bc1a0b36eb4762feb901cd76e99723cf6aed86f10a2`, 13,005 entries
- Electron 45.6.1

`npm test` in the build folder, after the build: 4370 tests, 4367 passed, 0 failed, 3 skipped.

The packaged app was run with a throw-away profile and its own connection file, no provider calls: 12 of 12 passed.

- Runs on Electron 45.6.1; Vivid with the rail sidebar and card Home; the Changelog marks 3.2.213.
- Timeline, Export, Upscale and Photo take the style's panel colour; with Classic the Export page keeps its own.
- MCP lists 686 tools. Sound, Color, Set Design, Images and Project work opened; no page errors.
- The test used its own connection file; the user's connection file was not touched.

Seen in the Timeline picture: the program timecode is shown in full, but at that window size the program monitor's control row is wider than its panel and scrolls sideways, so the duration, the sequence name and the full screen button are out of view until scrolled (added to APP-418).

Not checked: a real project with media, export, sound, connecting an agent, a provider call, the installer, macOS.
