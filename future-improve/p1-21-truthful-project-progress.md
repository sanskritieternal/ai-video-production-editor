# P1-21 — truthful setup, production and delivery progress

Status: **complete 12 November 2026**.

## Result

The live Studio no longer compresses project preparation and one proof render into a misleading project-completion percentage. Project Hub exposes three independent measures:

1. **Setup readiness** — configured generation route, visual reference, shot plan, and storyboard-frame coverage for every planned shot.
2. **Production completion** — rendered video shots divided by all planned shots. No shot plan is “not measurable”; it is never shown as 0% or 100% complete.
3. **Delivery completion** — a completed final media file or image sequence for the current project timeline on this device. Interchange, still, audio-only, another timeline, and unscoped legacy jobs cannot claim final-film delivery.

Each measure carries an explicit state (`unknown`, `not applicable`, `not started`, `in progress`, `blocked`, or `complete`), percentage only when meaningful, numerator/denominator, explanation, and keyboard-accessible drill-down. The 190-shot regression fixture can show **100% Setup**, **1% Production (1/190)**, and an independent Delivery state at the same time.

## Authoritative source audit

| Source or consumer | Meaning before P1-21 | P1-21 result |
| --- | --- | --- |
| `ProjectHubWorkspace::quickstartStatus` and `progressPercent` | Four setup checks; one image/minimal shot condition and one video could finish the bar | Removed. Project Hub subscribes to the shared model and renders three named cards. |
| Setup checklist | Provider, reference, “first shots,” and “first render” | Provider, reference, non-empty shot plan, and complete frame coverage. Production is no longer a setup check. |
| `phaseDone` | Content-presence check used for navigation styling | Preserved and explicitly not treated as completion. |
| Storyboard/Filming scene strip | Per-scene frame/video count over planned scene shots | Preserved; the All chip now also reports total framed/rendered coverage. |
| `project.json` `shotPrompts` | Planned shots plus persisted frame/video paths | Authoritative setup/production denominator and numerator; no schema change. |
| `project.json` timeline clips | Current cut contents | Authoritative prerequisite for delivery. |
| Export queue in `avpe.exportPage.v1` | Device-local jobs with timeline, kind, state, progress, and output path | Strictly filtered to the current timeline; only final media/sequence jobs count. Copy says “on this device.” |
| Activity | Job lifecycle/progress | Remains separate. Failed/interrupted jobs stay visible but never become the whole-project denominator. |
| Assistant `runSetupCheck` | Repeated first-shot/first-video setup wording | Returns the same setup, production, and delivery summary as Project Hub. |
| Studio Connect / MCP | No project-wide truthful progress reader | Added read-only `project_get_progress`, backed by the shared model. |

## Compatibility and persistence

- No project field, provider/model ID, phase, export kind, control, shortcut, or saved media reference was removed.
- Existing and legacy projects require no migration. Missing shot plans produce unknown/not-measurable production; empty projects with available device history report delivery as not applicable; unavailable history remains unknown.
- Existing export jobs remain unchanged. Jobs without a matching timeline are deliberately not attributed to the current project.
- Save/reopen and full packaged restart retain the same 190-shot denominator and rendered-shot numerator. Device-local completed delivery evidence survives restart without being written into `project.json` or implied to sync across devices.

## Verification evidence

### State and integration coverage

- Shared model: empty/legacy, not applicable, partial setup, 190 shots/one render, active filming, fully rendered, pending delivery, failed delivery, cancelled delivery, completed output, non-final output kinds, and cross-project/unscoped delivery exclusion.
- Assistant/MCP: `project_get_progress` and the Assistant setup check use the shared model. The MCP regression proves 100% setup cannot hide 1/190 production.
- Packaged application: partial, pending, failed, completed, native reopen, exact close/relaunch, interrupted Activity isolation, Light/Dark, minimum window and 150%-effective compact window all passed. Results: [packaged progress JSON](../docs/ui-audit/results/p1-21-progress/packaged/packaged-progress.json).
- Live empty-state and interaction matrix: four Light/Dark desktop/minimum/150%-effective layouts, three cards, unknown/not-applicable copy, keyboard drill-down, scrolling and overflow passed. Results: [live progress JSON](../docs/ui-audit/results/p1-21-progress/progress-ui.json).

### Regression and release gates

- Focused progress/MCP tests: **9 passed, 0 failed**.
- Full suite: **1,068 passed, 0 failed, 1 intentional native OFX host skip** (1,069 total).
- Theme verification: **168 checks, 0 findings**.
- Feature parity: **29 workspaces, 0 differences**.
- English live audit: **54 checks, 0 German/French findings**.
- Responsive audit: **224 checks, 0 failures**.
- Compact interaction audit: **212 checks, 0 failures**.
- Keyboard/scroll audit: **36 checks, 0 failures**.
- Production TypeScript/Vite/Electron-main build passed.
- Windows unpacked application and NSIS installer were rebuilt from the final source. The exact unpacked executable passed the packaged state/reopen/restart verifier.

## Evidence locations

- Implementation: `src/services/projectProgress.ts`, `src/workspaces/ProjectHubWorkspace.tsx`, `src/App.tsx`, and `src/mcp/modules/projectProgressTools.ts`.
- Focused tests: `src/services/projectProgress.test.ts` and `src/mcp/modules/projectProgressTools.test.ts`.
- Repeatable verification: `scripts/verify-p1-21-progress-ui.mjs` and `scripts/verify-p1-21-packaged.mjs`.
- Captures: `docs/ui-audit/screenshots/p1-21-progress/`.

No provider generation was required for this correction: it changes the interpretation and presentation of already persisted project/export evidence, and the package fixture uses local deterministic assets.
