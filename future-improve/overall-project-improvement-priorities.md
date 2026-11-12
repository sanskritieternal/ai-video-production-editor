# Overall project improvement priorities

Recorded: 8 November 2026. Scope: the live Electron Studio and its supporting code. This is a planning report; it does not change the application. The priorities come from a targeted source review and the prior live UI audit, not a complete security or performance assessment.

## 1. Harden Electron security

**Evidence:** Both the main Studio BrowserWindow and the hidden PDF BrowserWindow set `webSecurity: false` in `electron/main.js`. The main window comment says this permits direct Replicate calls from localhost/file. The PDF window also sets `sandbox: false`. The main window uses context isolation and disables Node integration, which are positive controls, but they do not replace web security.

**Work:** Inventory direct renderer-to-provider calls and PDF asset requirements; move necessary requests to a controlled main-process or application API boundary; restore web security; review navigation, new-window handling, external URLs, IPC sender checks, and PDF isolation. Test packaged and development builds before changing the window settings. [Electron's security checklist](https://www.electronjs.org/docs/latest/tutorial/security) explicitly recommends retaining web security and limiting navigation and external opens.

**Completion evidence:** Packaged and development app workflows still load; provider requests and PDF exports work through the new boundary; security settings and IPC/external-link rules have focused tests or manual verification.

## 2. Complete the live Light/Dark, English and responsive UI program

**Status (11 November 2026): Complete for P1-03 through P1-08.** The paired Light/Dark design system, English-primary Studio program, responsive viewport/panel-fit work, shared full-workspace/quick-popup AI Assistant, project-specific multi-thread conversations, and Studio Agent handoff/recovery now pass the documented workspace, parity, source, interaction, persistence, test, build and Windows packaging gates. See the [P1-04 final evidence](p1-04-english-studio-language.md), [P1-05 final evidence](p1-05-responsive-layout.md), [P1-06 final evidence](p1-06-assistant-surfaces.md), [P1-07 final evidence](p1-07-project-specific-assistant-conversations.md), and [P1-08 final evidence](p1-08-studio-agent-handoff-and-recovery.md).

**Evidence:** The [live UI improvement plan](../docs/live-studio-ui-improvement-plan.md) records inconsistent dark/light workspace surfaces, weak text/border contrast, and German strings in several editor areas. The [language audit](language-audit.md) is a source/static inventory and should be checked against live states.

**Work:** Capture each live workspace in both existing modes before editing. Apply shared semantic tokens with complete Light and Dark values, remove workspace-specific forced themes, preserve every control and state, translate visible Studio and Electron messages into English, and compare matching before/after states. Keep deliberately dark media-inspection surfaces where useful while making their surrounding chrome follow the selected mode. Include the AI Assistant sidebar and existing right popup as planned.

**Completion evidence:** Feature inventories, matching Light/Dark screenshots, English copy and contrast checks in both modes, theme-persistence verification after close/reopen, live interaction checks, responsive checks at desktop/minimum-window/150%-effective viewports, and workspace-by-workspace sign-off. P1-05 closed with 224 responsive checks, 212 compact interaction states, 36 keyboard/scroll checks and zero feature-parity differences. P1-06 expanded the live inventory to 29 workspaces and closed with 232 responsive checks and exact Light/Dark feature parity. P1-07 added isolated project/thread persistence, explicit legacy recovery and origin-bound local-agent/tool verification in both development and packaged apps. P1-08 added visible approval scope and origin, safe yield/takeover/resume/stop/retry behavior, durable pending approvals and fail-closed restart recovery in both Assistant views.

## 3. Unify model capability and availability

**Status (11 November 2026): Complete for P1-09 through P1-11.** The shared record aligns Settings, direct generation pages, Project Hub, task-aware Auto routing, Nodes and Assistant/agent catalogs. The production text layer adds explicit Gemini API, local-server and signed-in Codex routes. The output gate now inventories all advertised routes and separates live evidence, fixture coverage, unverified integration, missing setup and unsupported states without silent provider or billing fallback. See the [P1-09 evidence](p1-09-shared-model-capability-record.md), [P1-10 evidence](p1-10-shared-text-provider.md), and [P1-11 evidence](p1-11-provider-output-verification.md).

**Evidence:** Settings has a short default-model list while Images and Video have much larger lists. Project Hub, Auto routing, Node Space, and other workspaces expose overlapping subsets. See the [model inventory](ai-model-inventory-and-candidates.md).

**Work:** Build a task-level capability record containing provider, model ID, supported inputs, limits, availability, and verified entry points. Use it to drive selection and disable unsupported controls consistently. Do not make a model appear in Auto routing or a workspace until it passes the [new-model integration gate](new-model-integration-gate.md). The [preferred-provider proposal](provider/app-wide-preferred-provider.md) should resolve through the same capability record.

**Completion evidence:** Met. Selection and dispatch share the same task/input records in Settings, direct workspaces, Project Hub, Auto routing, Nodes and applicable agent tools. P1-10 adds a shared production-text adapter, schema validation, cancellation, recoverable failures, safe plan preview/import, stable media preservation and existing-clip attachment. Live and packaged Light/Dark/compact matrices, focused compatibility tests, full suite, build, package and a real signed-in Codex planning run pass.

## 4. Make Studio Agent control and recovery clear

**Status (11 November 2026): Complete for P1-08.** Both Assistant entry points now expose mode, approval scope, active task/step, origin and control state. Manual navigation/takeover, resume, stop/cancel, failure retry and restart recovery pass live and packaged-app checks. See the [P1-08 final evidence](p1-08-studio-agent-handoff-and-recovery.md).

**Evidence:** During the prior live comparison, manual workspace navigation caused Studio Agent to report that it yielded control. The app has Agent/Manual modes, approval settings, task status, and pending approvals, but users need a clear explanation and next action when control changes.

**Work:** Show the active task, current step, approval request, yield reason, and resume/stop actions in both Assistant entry points. Keep approval scope visible, especially when a bundled approval may cover remaining steps. Verify that manual navigation, cancellation, app restart, and provider failures leave a recoverable task state.

**Completion evidence:** Met. Live captures and behavior checks cover running, awaiting approval, yielded, resumed, failed, cancelled and completed states in Light/Dark and desktop/compact layouts. A packaged close/relaunch restores pending approval without granting it, interrupted execution fails recoverably, and no automatic approval behavior was broadened.

## 5. Profile large-project performance, then refactor bottlenecks

**Evidence:** `src/workspaces/ProjectHubWorkspace.tsx` is roughly 20,000 lines and `src/App.tsx` roughly 9,000 lines. Size alone does not prove slowness. [Electron's performance guide](https://www.electronjs.org/docs/latest/tutorial/performance) recommends profiling actual startup, idle, and interaction costs before optimization.

**Work:** Establish a reproducible large-project fixture and measure cold start, workspace switching, timeline/board interactions, memory, and background CPU. Extract state or components where measurements show unnecessary rerenders, expensive work on the main thread, or difficult-to-maintain coupling. Keep behavior and project data compatible.

**Completion evidence:** Before/after measurements on the same fixture and hardware, with no loss of controls, keyboard behavior, or saved-project state.

## 5A. Correct Scene Wall synchronization and grouping

**Status (11 November 2026): Complete for P1-12.** Screenplay scene boundaries, stable scene identity, shot associations, reel membership, and parked custom/AI drafts now share one deterministic mapping. The 12-scene/190-shot QA project retains exactly 12 active scenes, 4 parked cards, and all 190 shot links through synchronization, drag movement, editing, save, and reopen. Duplicate and Unicode headings, uneven scenes, invalid explicit shot associations, Light/Dark desktop/compact layouts, build, Windows package, and packaged-app behavior pass. See the [P1-12 final evidence](p1-12-scene-wall-sync-and-grouping.md).

## 5B. Correct Storyboard PDF pagination

**Status (11 November 2026): Complete for P1-13.** Storyboard export now uses explicit A4-landscape overview, shot and labeled continuation pages with stable numbering, preserved ordering/content/media, Unicode support and missing-frame placeholders. The recorded 12-shot/26-page sparse export is now 14 intentional pages. Single, 12-shot, 24-shot uneven-text and Unicode/missing-media fixtures pass development and exact packaged-executable generation plus rendered visual/layout audits. See the [P1-13 final evidence](p1-13-storyboard-pdf-pagination.md).

## 5C. Unify Activity visibility for long jobs

**Status (11 November 2026): Complete for P1-15.** Existing page progress remains, while the header Activity drawer now reflects Filming/Storyboard batches and the other long-running provider, export, upscale, local-download, agent and analysis routes through one persistent lifecycle. Project/workspace origin, measured or honest indeterminate progress, cancellation, failure, interruption recovery, retry and source navigation pass focused, Light/Dark/compact, full-suite, build, package and packaged-app gates. See the [P1-15 final evidence](p1-15-unified-activity-visibility.md).

## 5D. Make Nodes controls and execution state truthful

**Status (11 November 2026): Complete for P1-16.** Nodes now enforces Local-only, mixed and provider-allowed routing; provides real immediate, two-step review and locked run policies; and invalidates review approval whenever the graph or route changes. Compatibility-only sampler values are visibly model-controlled, provider readiness is checked per route without silent fallback, shared capability/output evidence is visible, and additive saved-mode fields preserve older graphs. Focused contracts, full suite, Light/Dark desktop/minimum/compact UI, production build, Windows package and exact packaged-app checks pass. See the [P1-16 final evidence](p1-16-truthful-nodes-controls.md).

## 5E. Make Nodes jobs durable and finish multi-video runs natively

**Status (12 November 2026): Complete for P1-17.** Nodes jobs and step traces now persist per project with safe interrupted recovery, graph-revision-safe retry, truthful stop/cancel boundaries and output navigation. The Electron app provides cancellable straight-cut finishing for 2–100 saved videos with local-input validation, portrait/landscape normalization, source-length or 8-second slots, audio preservation/silence insertion, progress, cleanup and project output persistence. Focused real-FFmpeg, full-suite, Light/Dark desktop/minimum/compact, production build, Windows package and exact packaged-app restart/reopen gates pass. See the [P1-17 final evidence](p1-17-durable-nodes-queue-and-native-finishing.md).

## 5F. Add an app-wide preferred provider without hiding fallbacks

**Status (12 November 2026): Complete for P1-18.** The Studio now offers an opt-in provider preference resolved against the shared task-level capability record at job time. Explicit job, project and workflow choices retain priority; unsupported, unconfigured, unavailable and blocked routes expose their declared fallback; credentials are never shown; existing defaults are not rewritten; and Activity history retains effective provider/model identity. Focused, full-suite, Light/Dark desktop/minimum/compact, production build, Windows package and exact packaged-app save/restart gates pass. See the [P1-18 final evidence](p1-18-app-wide-preferred-provider.md).

## 6. Exercise project backup and recovery

**Status (10 November 2026): Complete for the P0-02 scope.** See the [implementation and packaged-app evidence](p0-02-project-backup-recovery.md).

**Evidence:** Studio now validates atomic save generations and opens a valid backup non-destructively when the primary is missing or corrupt. Recovery UI, paused autosave, explicit Save As/repair choices, backup preservation, reopen, and media references passed in an isolated packaged Electron fixture.

**Work:** Test corrupt and missing primary files, valid and corrupt backups, interrupted writes, and user-facing recovery messages. Offer a clear way to inspect and save recovered data without silently overwriting the only good copy.

**Completion evidence:** Met: focused recovery tests plus a safe packaged-app recovery walkthrough, with verified project media references after reopen.

## Suggested sequence

1. Security boundary review and a small, testable web-security migration plan.
2. Shared Studio shell baseline, then Light/Dark design-system and English workspace improvements one page at a time.
3. Model capability record and provider preference, followed by candidate models that pass the gate.
4. Agent handoff/recovery states and project backup drills.
5. Performance profiling and targeted refactoring based on measurements.

The security review can proceed alongside screenshot baselining, but broad UI and model changes should remain individually reviewable. No existing feature should be removed as part of these efforts without an explicit product decision.
