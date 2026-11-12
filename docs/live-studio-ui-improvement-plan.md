# Live Studio UI improvement plan

Status: working agreement, 7 November 2026. The Electron app and its source are the product under review. The old HTML preview is outside this workstream. This document defines how each live workspace will be captured, improved, and checked before the next one begins.

Implementation update, 11 November 2026: P1-06 completed rule 11, P1-07 completed project-specific conversation ownership, and P1-08 completed rule 12. AI Assistant is a full left-navigation workspace immediately before Review, while the right quick popup remains available. Both presentations share the active project/thread while projects remain isolated; multiple threads, explicit legacy import, Save/Save As behavior, scoped local-agent sessions/tools, visible approval scope/origin, safe yield/takeover/resume/stop/retry and restart recovery are verified in the [P1-07 report](../future-improve/p1-07-project-specific-assistant-conversations.md) and [P1-08 report](../future-improve/p1-08-studio-agent-handoff-and-recovery.md).

Model-system update, 11 November 2026: P1-09 added one task-level capability/availability record shared by Settings, direct generation pages, Project Hub, Auto routing, Nodes and Assistant tools. Existing IDs remain compatible, task-incompatible Auto choices are excluded, and verification/setup status is visible in both themes and compact layouts. See the [P1-09 report](../future-improve/p1-09-shared-model-capability-record.md).

## Goal and scope

Make the live Studio consistent, readable, and primarily English without losing existing capabilities. Improve the current UI in place. Include shared navigation, dialogs, overlays, empty and populated states, disabled states, progress, failures, and Electron-originated messages. A screenshot of an empty page alone is insufficient evidence for a workspace that changes with project data.

The first deliverable for each workspace is a **before** screenshot set and a feature inventory. Implementation follows that baseline. The final deliverable is a matching **after** screenshot set, behavior checks, and a workspace change record. Add verified user-visible results to the root [CHANGELOG.md](../CHANGELOG.md) under Unreleased. Work one workspace at a time; shared components may be changed when their affected workspaces are listed and checked together.

## Non-negotiable preservation rules

1. **Inventory before editing.** Record every visible action, tab, mode, panel, menu, shortcut hint, status, and project-dependent state in the workspace. Inspect source for controls that the current project does not expose. Note the path or component that owns each feature.
2. **No silent feature removal.** Do not delete, hide with CSS, disable, rename without mapping, or replace an existing control or workflow merely to simplify the layout. If a feature seems redundant or broken, document its purpose and ask for a product decision before removing it. A redesign may move a feature only when its new location remains discoverable and its behavior is verified.
3. **Preserve behavior and data contracts.** Keep command handlers, keyboard shortcuts, persistence keys, project schemas, provider settings, IPC calls, and saved-project compatibility intact unless the change explicitly requires a migration and has been reviewed.
4. **Finish each workspace.** A page is not done when its default screen looks good. Cover its available tabs, panels, dialogs, menu/popover states, scrolling, compact window layout, populated and empty states, loading and error feedback, and keyboard/focus behavior where relevant.
5. **Use the live app as evidence.** Compare before/after captures at the same window size, zoom, project fixture, selected item, scroll position, and UI state. Do not treat the former HTML preview as a specification.
6. **English is the primary Studio language.** Visible navigation, labels, help, status, validation, errors, accessibility names, tooltips, and Electron-originated messages should be English by default. Translate user-facing copy; do not translate media names, user-entered text, code identifiers, or provider output. Keep existing locale resources and future localization paths intact.
7. **Readable contrast everywhere.** Check text, icons, input values and placeholders, borders, focus rings, selected states, disabled states, badges, overlays, and content over images or video. A border should remain visible against both adjacent surfaces. Do not solve a contrast problem by hiding information.
8. **Support one shared design system with complete Light and Dark modes.** Preserve the existing Light and Dark choices. Replace workspace-specific forced colours with shared semantic tokens that resolve correctly in the selected mode. Update foreground text, secondary text, icons, controls, borders, overlays, and state colours together so each remains legible in both modes. Keep media viewers, scopes, timelines, waveforms, transparency grids, and similar inspection surfaces deliberately dark where that improves content judgement; their surrounding workspace chrome follows the selected mode. Do not introduce a third white-only theme or force every content surface to become light.
9. **Make changes reviewable.** Keep each workspace change bounded, list affected components and features, and record intentional moves or wording changes. Do not mix unrelated cleanup into a visual change.
10. **Avoid unintended live operations.** Screenshots and navigation must not trigger generation, payment, provider calls, export, destructive actions, or approval. Use safe fixtures for states that cannot be observed read-only. Check whether an agent or render is active before navigating: a previous audit caused Studio Agent to yield on manual workspace switch.
11. **Keep both Assistant entry points.** Add an **AI Assistant** item in the left sidebar immediately before **Review**, as shown in the earlier HTML proposal, while retaining the existing right-side Assistant popup. The sidebar entry should open a full workspace view; the right-side entry should continue to open the quick-access popup. Both must use the same underlying conversations, settings, and capabilities, with clear navigation between them. Inventory and preserve every existing popup feature before implementing the full view.
12. **Preserve Studio Agent control.** The existing settings offer **Agent mode** or **Manual only**, plus approvals for **Important decisions** or **Every action**. Show these controls and the current mode clearly in both Assistant entry points, using plain English to explain what the agent can do. Agent mode starts from an explicit assistant request; it does not mean unrestricted autonomous operation. Keep pending approvals, progress, stop/yield behavior, and manual takeover visible and functional. Do not silently broaden automatic approval while redesigning the Assistant.

## Design system to establish in source

Create a small set of shared semantic tokens and components after inspecting the current CSS and workspace styles. Define paired Light and Dark values for application, panel, elevated and inset surfaces; primary, secondary and disabled text; borders; focus rings; actions; semantic statuses; spacing; corner radii; control heights; and typography. Apply the same roles to the sidebar, workspace header, panels, cards, forms, toolbars, dialogs, notifications, and Assistant surfaces. A workspace must not choose an independent theme that overrides the user's selected mode. Maintain both dense editor controls and comfortable reading areas; use density deliberately rather than giving every component the same spacing. Define hover, active, selected, disabled, pending, success, warning, and error states in both modes. Verify at the actual Electron window sizes used by the app, and verify that the selected mode survives close and reopen.

Prefer tokens over local color overrides. When a contrast fix needs a new token, document the surfaces and states it covers. Ensure selected elements remain distinguishable without relying only on color. Keep focus visible while using mouse, keyboard, and modal controls.

## Baseline and comparison record for each workspace

Capture to `docs/ui-audit/screenshots/<workspace>/before/` before editing and `.../after/` after implementation. Use matching descriptive filenames such as `01-default.png`, `02-populated-selected.png`, `03-dialog-open.png`, `04-error.png`. Keep screenshots local; redact or use a safe fixture before sharing images that contain private media, tokens, chat, or project names.

Record alongside the screenshots:

| Field | Required detail |
| --- | --- |
| Environment | Commit or working-tree snapshot, app build, operating system, Electron window dimensions, display scaling, app zoom |
| Project state | Safe fixture or project identifier, media/item counts, selected item, active tab and mode, active jobs |
| Capture state | Scroll positions, open menus/dialogs, enabled/disabled controls, whether capture is live or fixture-derived |
| Feature inventory | Control name, location before, behavior, handler/component, location after, verification result |
| Issues | Workspace colours that ignore the selected mode, text or icons that fail in either theme, non-English strings, weak contrast, clipping, overflow, missing border, focus problem, confusing hierarchy |
| Decision log | Exact feature movement or copy change, reason, and any user decision required for removal |

Capture the whole scrollable workspace in sections when one viewport is insufficient, including sidebars and inspector panes. Capture matching Light and Dark states and compare equivalent states side by side. Do not count an automated screenshot pass as a behavior test.

## Workspace order and minimum states

The `Workspace` union in `src/types.ts` currently contains 30 identifiers. Confirm live sidebar names and access rules at capture time; the table below is an audit queue, not a claim that every workspace is available in every project.

| Phase | Workspaces | Extra states to capture |
| --- | --- | --- |
| 0: shared shell | Sidebar, header, project switcher, modes, settings, AI Assistant sidebar entry before Review, right-side Assistant popup, common dialogs and notices | Narrow/wide window, scrolling, open menu, focus, active job/approval notice; compare both Assistant entry points, their shared state, Agent/Manual mode, approval settings, and yield/stop states |
| 1: core editing | `PROJECT`, `EDIT`, `TRIM`, `POST`, `COMPOSITING`, `SOUND`, `EXPORT` | Populated media, selected clip, alternate panels, job queue, success/failure, missing media |
| 2: creation | `IMPORT`, `DESIGN`, `IMAGE_GEN`, `VIDEO_GEN`, `NODES`, `PHOTO`, `UPSCALE`, `AVATAR` | Inputs, provider/model settings, disabled action, result, error, history where present |
| 3: planning and visual organization | `MICRODRAMA`, `OUTFIT`, `ASSET_LIBRARY`, `MOODBOARD`, `SET_DESIGN`, `SCENE_MAP`, `SCENE_WALL`, `WORLD_GEN` | Empty and populated boards, selection, editor and inspector, drag/pan/zoom affordances |
| 4: collaboration and utilities | `ANALYSIS`, `REVIEW`, `REQUESTS`, `TEAM`, `PLUGINS`, `LOCAL_AI`, `NOTEBOOKLM` | Empty and populated lists, account/provider state, sharing permissions, dialogs and errors |

For each phase, capture the current app first. The first implementation page should be selected from the captured baseline, with a preference for a shared shell or the Timeline (`EDIT`) because its mixed-language labels and dense controls affect many users. The selected page still gets its own complete before set before any code change.

## English-language approach

The earlier language audit found likely German labels in 13 captured workspaces, particularly Timeline, Export, Sound, Color, and related editor controls. The landing page uses `src/i18n`, while most editor copy is hard-coded. First inventory strings by source location and UI state. Add stable English messages to the Studio's shared language layer, including Electron errors that reach the UI. Replace hard-coded visible strings in the workspace being improved. Preserve existing German and French locale files and avoid changing persisted values or command IDs. Check default, populated, dialog, loading, and failure states in the live app; a source scan alone cannot prove the rendered copy is English.

## Completion gate for one workspace

Before moving to the next page, confirm all of the following:

- Before and after screenshot sets cover matching live states and dimensions in both Light and Dark modes; every scrollable region has been inspected.
- The feature inventory has an after location and behavior result for every existing feature. Any proposed removal remains pending a separate decision.
- English copy is checked in visible UI, tooltips, accessibility labels, and surfaced errors for that workspace.
- Workspace chrome follows the selected Light or Dark mode; text and controls have been checked against both token sets, including open menus and dialogs. Theme selection persists after a packaged-app close and reopen.
- For the Assistant, the left sidebar entry appears immediately before Review; the full view and right-side popup both work and expose the same existing capabilities and conversation state.
- Text, icons, borders, controls, selection, disabled states, and overlays are visibly legible on their actual backgrounds.
- Keyboard focus and primary interactions work; relevant existing tests/build checks pass. Add focused tests only where behavior or regression risk warrants them.
- The change log states what moved or changed and identifies any state that could only be checked with a fixture.

## Current evidence and known limits

The [previous live comparison](../future-improve/live-electron-html-audit.md) directly observed Project/Filming, Timeline, Sound, Export, Color, Composite, Moodboard, and the Assistant overlay. It found populated-state gaps, mixed German and English labels, and an active Studio Agent that yielded after a manual workspace switch. Those observations guide the initial capture order; they do not replace a baseline of all 30 workspaces. The [language inventory](../future-improve/language-audit.md) is a vocabulary scan and may miss strings or count repeated views.

This plan is documentation only. No live workspace UI or feature is changed by this document.
