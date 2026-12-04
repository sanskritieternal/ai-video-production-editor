# Packaged 3.2.206 check (2026-12-04)

Package: built from `b4b20f4` (branch `release/3.2.206`, main at 3.2.205 plus the release commit), `npm run build && npx electron-builder --dir`, 482 files, 13,001 asar entries, ProductVersion 3.2.206.0, app.asar sha256 `90a551b8…433d`.
Full suite on the same tree: 3,953 pass, 0 fail, 1 skipped.
Run from a scratch copy with an isolated profile and a debug port; the QA copy and your profile were not touched. No provider key was used.

| Check | Result |
|---|---|
| App starts and renders; the bridge has the host approval calls | passed |
| An unknown host is refused before approval; the native dialog shows the host and the endpoint name | passed |
| Allow approves and saves the host; Cancel refuses; an IP address and a URL are refused without a dialog | passed |
| The approved host survives a real restart and can be removed | passed |
| Settings has the Models page (226 models); Deepgram is a transcription choice; groups show Replicate, fal and Gemini | passed |
| **The Providers list has no label-only entries (APP-284)** | passed |
| The main-process bridge reaches a local server with a Bearer key header | passed |

19 of 19.

## Not checked
- The rate-limit wording of APP-285 in the packaged app (unit-tested; seen live only as "User not found" for a wrong key and as a working free-model answer in an isolated Electron dev copy with a real OpenRouter test key).
- Any real provider call in the packaged app.
- The Project Hub, Nodes, Video, Avatar and World pickers in this package (the Project Hub Filming menu was checked in 3.2.201).
