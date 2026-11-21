# P1-16 — truthful Nodes controls

Completed: 11 November 2026. Scope: the live Nodes workspace, saved graph compatibility, provider/local routing safeguards, and the exact packaged Windows application.

## Result

P1-16 is complete. Existing node families, templates, controls, saved graphs, provider routes, and generated results remain available. Controls that affect execution now have real behavior, while compatibility-only or provider-controlled values are visibly constrained instead of implying behavior the runner does not perform.

## Delivered behavior

- **Execution modes are explicit.** `Local only` blocks provider-backed nodes; `Mixed routing` lets each node use its configured local or provider route while orchestration remains in the app; `Provider allowed` preserves the former Cloud saved value while truthfully stating that provider nodes run remotely and local processors/orchestration remain in the app.
- **Safety modes are real.** `Run immediately` starts a valid graph; `Review before run` stages a validated, non-submitted plan on the first action and requires a second explicit **Approve & run** action; `Locked` prevents execution. Editing the graph or changing its route invalidates a staged approval, and approval is never persisted across save/reopen.
- **Sampler controls are truthful.** The retained compatibility selector is disabled and labelled as provider/model controlled. The former steps control no longer presents an adjustable value that is not submitted. Saved sampler nodes remain loadable.
- **Validation blocks unsafe or impossible actions.** Invalid graphs, locked graphs, and provider-backed graphs in Local-only mode cannot be submitted. Validation follows upstream connections through the sampler so an empty prompt/model chain cannot be approved.
- **Provider routing remains isolated.** Each provider-backed node performs its own setup/preflight check. Missing setup fails only that route; local branches can still complete. The Nodes workspace does not treat one configured key as proof that every provider is ready, does not silently change providers, and does not broaden paid submission.
- **Capability evidence is visible.** Selected text, image, video, music, and sound-effect routes show the shared model record: provider, tasks, accepted inputs, setup state, and output-verification evidence.
- **Saved projects remain compatible.** Execution and safety modes are additive optional graph fields. Older graphs open as Mixed routing plus Review before run, former Cloud values remain supported, and existing graph/node IDs and results are unchanged.
- **Queue and error language is honest.** Review staging is recorded as not submitted; run traces identify local/provider route failures without representing them as completed output.

## Verification evidence

| Gate | Result |
| --- | --- |
| Focused run-policy and Nodes tests | 11 passed, 0 failed |
| Static P1-16 contract | 17 assertions across 6 areas, 0 failures |
| Development UI matrix | Light/Dark desktop, Light minimum window, Dark compact/150%; keyboard activation/focus and scrolled-state captures; 4 layouts, 0 failures |
| Packaged-app matrix | Exact packaged executable in Dark desktop and Light minimum window; 2 layouts, 0 failures |
| Full automated suite | 1,037 tests: 1,036 passed, 0 failed, 1 intentional native-host skip |
| Production build | Passed |
| Windows package | Passed; unpacked application and NSIS installer rebuilt |
| Installer SHA-256 | `BB17CC7B4614A8CAB58CE394F1F588BC5810B70CA39F9D2626F46E917AFDB719` |

Development results are in [nodes-ui.json](../docs/ui-audit/results/p1-16-nodes/nodes-ui.json), packaged results are in [packaged-nodes.json](../docs/ui-audit/results/p1-16-nodes/packaged/packaged-nodes.json), and matching screenshots are under [the P1-16 screenshot folder](../docs/ui-audit/screenshots/p1-16-nodes/).

The UI verification deliberately stops after the Review preflight and confirms that it says **not submitted**. It does not spend provider credits. Provider submissions continue to use their existing per-route preflight, billing confirmation, output validation, and persistence paths covered by the shared capability/provider-output gates.

## Boundary with P1-17

P1-16 makes the current controls and execution state truthful. Durable background queue persistence across process restarts and a native multi-output finishing/concatenation path remain the separate P1-17 improvement; the Nodes workspace does not claim those capabilities today.
