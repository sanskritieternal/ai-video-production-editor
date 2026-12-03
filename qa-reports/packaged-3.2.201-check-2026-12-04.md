# Packaged 3.2.201 check (2026-12-04)

Package: built from `f39195a` (branch `docs/model-registry-plan`, PR #279), `npm run build && npx electron-builder --dir`, 482 files, 12,999 asar entries, ProductVersion 3.2.201.0.
It was run from a scratch copy with an isolated profile (`STUDIO_USER_DATA_DIR`, own connect file), driven over the debug port; the QA copy and your profile were not touched. No provider key was used.

| Check | Result |
|---|---|
| App starts and renders | passed |
| The bridge has the host approval calls; no host approved at start | passed |
| An unknown host is refused by the request bridge before approval | passed ("Remote host is not allowed") |
| The **native dialog** appears with the host and the endpoint name | passed |
| Allow approves the host, it is listed and saved in `approved-api-hosts.json` | passed |
| After approval the bridge no longer refuses the host (it fails later at DNS) | passed |
| Cancel refuses the host and saves nothing | passed |
| An IP address and a URL are refused without a dialog | passed |
| The approved host survives a real restart; it can be removed | passed |
| Settings has the Models page (226 models); Deepgram is a transcription choice | passed |
| The Models groups show the real services (Replicate, fal, Gemini), no label-only groups | passed |
| The main-process bridge reaches a local server with a Bearer key header | passed |

18 of 18.

How the dialog was answered: Windows UI Automation found the window and pressed Allow or Cancel (the Invoke pattern is not supported by this dialog, so the focused button gets a space key). A human can also answer it.

## Not checked
- Any real provider call (no keys): hosted text providers, Anthropic's compatibility endpoint, Deepgram.
- Project Hub pickers (they need an open project folder, which the harness does not open); Nodes, Video, Avatar and World pickers were seen in the dev server only.
- Adding a fal video model and restarting (dev server only).

## Seen while checking
- A plain page `fetch` to a local server without CORS headers answered 200 in the packaged app, so the local-bridge change for "Fetch models" (`endpointTransport.ts`) was not needed for it to work, but it is harmless and consistent with the other local calls.
- The first harness run blocked on the open dialog and the second dialog stayed open on the screen until the process was stopped.
