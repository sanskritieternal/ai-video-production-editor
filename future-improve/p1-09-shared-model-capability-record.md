# P1-09 shared model capability and availability record

Status: **Complete — 11 November 2026**

## Delivered behavior

- A shared model record now describes stable model identity, compatibility aliases, media family, supported tasks, required/optional inputs, integration state, output-verification state, setup requirement and intended entry points.
- Existing Settings and saved-workspace IDs remain valid. Different historical IDs used by Settings, direct pages, Project Hub, Nodes and Assistant tools map to the same record instead of forcing a saved-project migration.
- Settings defaults, Image, Video, Avatar, World, Project Hub, Auto routing, Nodes and applicable Assistant/agent catalogs register through the shared record.
- The Image and Video live-page catalogs and Project Hub/Assistant model tools now return tasks, inputs, availability and verification state alongside labels.
- Settings contains a consolidated, scrollable capability/availability panel. Direct Image, Video, Avatar and Project Hub selectors expose the selected model's verification state.
- “Integrated” is not presented as “provider output verified.” Existing routes without provider-output evidence say **Output not yet verified** and state whether provider, local or custom setup is required.
- Auto routing checks the requested task before choosing a model. Reference edits cannot select text-to-image-only routes, and text-to-video requests cannot select image-to-video-only routes. Fallbacks also remain task-compatible.
- The Video selector is generated from its registered catalog, fixing drift that previously hid valid MachGen and FAL options from the UI.

## Compatibility and safety decisions

| Situation | Result |
| --- | --- |
| Existing saved/default model ID | Remains accepted; no project-schema migration or silent replacement. |
| One model has different IDs across surfaces | Entry-point aliases map them without changing the stored ID. |
| Provider route exists but has no recorded output gate | Shown as **Output not yet verified**. |
| Provider/local/custom setup is missing | The record states the required setup type; it does not claim readiness. |
| Auto receives an unsupported input combination | The model is excluded before ranking; a compatible available fallback is used. |
| A provider is unavailable or deprecated | The availability resolver returns unavailable; routing does not reinterpret it as configured. |
| New model addition | Must declare tasks, inputs, availability, verification and intended entry points and still pass the existing integration gate. |

## Verification evidence

- Capability/default/world/Auto-routing focused suite: **27 passed, 0 failed**. It covers Settings/Hub aliases, unique entry-point IDs, task support, provider versus local setup, text/voice/music records, live catalog declarations, World model compatibility, task-aware image/video routing and safe fallback.
- Live matrix: **4 passed, 0 failed** at desktop and minimum-window sizes in Light and Dark. Every case exposed 53 Image status indicators, 43 Video choices, 185 registered routes/statuses, 93 Project Hub routes, 30 Node routes and 9 Avatar routes with no horizontal overflow. Results: [model-capabilities.json](../docs/ui-audit/results/p1-09-model-capabilities/model-capabilities.json).
- Prior Assistant live regressions: P1-06 **4/4**, P1-07 **4/4**, P1-08 **4/4**, all with zero failures.
- Full application suite: **1,010 tests, 1,009 passed, 0 failed, 1 intentional native OFX-host skip**. One first-run secure-network test-file timing failure passed all **8/8** tests immediately in isolation and the complete suite then passed on rerun.
- TypeScript, production renderer build and Electron main-process build passed.
- Windows NSIS package rebuilt. The packaged app passed **2 P1-09 checks, 0 failed** at desktop Light and minimum-window Dark, exposing the same 185 routes without horizontal/vertical overflow. Results: [packaged-model-capabilities.json](../docs/ui-audit/results/p1-09-model-capabilities/packaged/packaged-model-capabilities.json).
- Packaged regressions: P1-08 **5/5**, P1-07 **5/5**, P1-06 **4/4**, all with zero failures.
- Installer: `release/AI Video Production Editor Setup 3.2.0.exe`, 412,973,586 bytes, SHA-256 `EF9CD493B41E9C11CC75AD6CA87EA20BD674EC0F7C28F5177E295F61A9E55CFD`.

## Scope boundary

P1-09 aligns and describes existing routes; it does not claim every provider/model permutation has produced a verified output. Paid provider-output coverage remains P1-11 and every new model must still pass the [new-model integration gate](new-model-integration-gate.md). No paid generation was triggered for this metadata, routing and UI gate.
