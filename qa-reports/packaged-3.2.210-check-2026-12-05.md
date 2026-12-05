# Packaged check, 3.2.210

Built from commit 5192af4 on 2026-12-05, Windows 11: `AI Video Production Editor Setup 3.2.210.exe` (458,887,957 bytes, unsigned, sha256 e33ede4a99f1975d887d8eeed004a15a80b4d740e73bc8446badb971f5a49061) and the unpacked build (482 files, app.asar sha256 18e747fcec501fae1c666b1983cefe4c70c1bf4f03b37e098ab3d3124740d485).

`npm test` on the release commit: 4309 tests, 4306 passed, 0 failed, 3 skipped. Typecheck, public-release and release-environment checks pass.

A copy of the unpacked build was run with a throw-away profile, no provider calls: 13 of 13 passed.

- Starts as 3.2.210 on Electron 45.6.1; a dummy key is stored encrypted and survives a restart.
- Saves a project, exports with a chroma key and a custom LUT (measured in the file), closes normally.
- After a restart reopens the project, the preview shows the LUT, playback reaches the end, Settings opens as a page. No page errors.
- Both local voice libraries load from the package (sherpa-onnx 1.13.8 and 2.0.3).

Not checked: running the installer itself, sound by ear, a real provider call, macOS.
