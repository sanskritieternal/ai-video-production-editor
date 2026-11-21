# P1-18 — app-wide preferred provider

Completed: 12 November 2026. Scope: one app-wide provider preference, task-level capability/fallback disclosure, preserved workflow/project choices, and truthful job records in the live Electron application.

## Result

P1-18 is complete. Existing users remain on **Custom per workflow** until they opt in. Selecting Gemini, fal.ai, Replicate, xAI, or Local models creates a runtime preference; it does not rewrite the existing `ai_provider_defaults_v1`, `ai_model_defaults_v1`, saved project/workspace choices, API keys, Auto routing, or an already-running request.

## Resolution and safety

- New jobs resolve in this order: explicit job model, saved project/workspace model, workflow override, configured task-compatible preferred provider, then the visible workflow fallback.
- The matrix is task-level across text/planning, images, image edits, video, voice, music, transcription, 3D worlds, and 3D objects. A provider supporting one route is not treated as supporting every route.
- Settings distinguishes supported, unsupported, unconfigured, unavailable, provider-blocked, and overridden routes. It shows the effective model or declared fallback and whether credentials are configured, without displaying credential values.
- **Apply to new projects** is stored explicitly and defaults on. Workflow overrides remain individually editable.
- Provider failures and moderation rejections never trigger another provider through this resolver. Existing provider adapters keep their no-silent-fallback behavior.
- Image, video, voice, and music defaults use the shared resolver. Saved per-project sound choices are applied afterward and therefore retain priority. Existing text/project providers and 3D choices remain explicit higher-priority selections.
- Activity history now retains and displays the actual provider and stable model/route ID for fal.ai, Replicate, Higgsfield, MachGen, and World Labs jobs. Existing task records without `modelId` remain valid.

## Verification evidence

| Gate | Result |
| --- | --- |
| Focused preference, defaults, sound and Activity tests | 25 passed, 0 failed |
| Static P1-18 contract | 34 assertions, 0 failures |
| Development UI | Light/Dark desktop, Light minimum, Dark compact/150%; keyboard selection, editable overrides, scrolling and credential non-disclosure; 4 layouts, 0 failures |
| Exact packaged app | Save, close, restart persistence, complete task map, credential non-disclosure, Dark desktop and Light minimum; 0 failures |
| Full automated suite | 1,051 tests: 1,050 passed, 0 failed, 1 intentional native-host skip |
| Production build | Passed |
| Windows package | Passed; unpacked app and NSIS installer rebuilt |
| Installer SHA-256 | `08A059415B02FA4FE6B7D03C301EA6CEF3CFFBB27F156F4EB5494B769A629272` |

Development results are in [provider-ui.json](../docs/ui-audit/results/p1-18-provider/provider-ui.json), packaged results are in [packaged-provider.json](../docs/ui-audit/results/p1-18-provider/packaged/packaged-provider.json), and screenshots are under [the P1-18 screenshot folder](../docs/ui-audit/screenshots/p1-18-provider/).

No paid provider request was submitted for this gate. UI and packaged checks used placeholder credentials solely to exercise local routing decisions and never pressed a generation action.

## Explicit limits

- A preferred provider is a preference, not a promise of universal coverage. Unsupported tasks continue to use the visible workflow choice.
- The preference does not invent models or upgrade an unverified model’s output-gate status. Model admission remains governed by the separate integration and output-verification gates.
- Historical Activity entries created before P1-18 may show a provider and descriptive label without the new stable `modelId` field.
