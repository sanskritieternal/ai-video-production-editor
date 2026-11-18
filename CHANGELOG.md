# Changelog

User-visible changes to AI Video Production Editor are recorded here. Keep the newest release first. This file covers **shipped application changes**; planned work belongs in [future improvements](future-improve/README.md), and page-level before/after evidence belongs with the [live UI improvement plan](docs/live-studio-ui-improvement-plan.md).

## [Unreleased]

- Added a read-only P1-03 Light/Dark audit that captures identical default states for every workspace exposed to the current Pro-mode session, records unavailable pages explicitly, and avoids project/provider mutations.
- Migrated Microdrama's Light mode from a forced dark palette to shared semantic surfaces, text and borders while preserving its original Dark mode, workflow accents, tabs and actions.
- Updated the shared right-side AI Assistant drawer to follow Light and Dark semantic surfaces and reserved header space so Close no longer covers Clear Chat.
- Completed the paired Light/Dark design system across every artist workspace and the director-only Review page, preserving purposeful dark viewers while making surrounding chrome, controls, borders and status text readable in either mode.
- Added repeatable desktop, compact-window, 150%-zoom and Light/Dark feature-parity checks so theme changes cannot silently hide controls or reintroduce clipped and low-contrast UI.
- Completed the English-first Studio migration across all 28 live workspaces and Electron-originated messages, including hidden menus, dialogs, populated states and failure feedback. Light/Dark audits report zero likely German/French UI strings with unchanged feature parity; see the [P1-04 final evidence](future-improve/p1-04-english-studio-language.md).
- Completed responsive viewport, scrolling and panel fit across all 28 live workspaces. Desktop, minimum-window and 150%-effective Light/Dark audits now keep headers, controls, panels and actions reachable without removing features; see the [P1-05 final evidence](future-improve/p1-05-responsive-layout.md).
- Added AI Assistant as a full left-navigation workspace immediately before Review while retaining the right quick popup. Both views share conversation history, drafts, settings, tools and project context, with direct switching, readable compact layouts and accessible popup focus behavior; see the [P1-06 final evidence](future-improve/p1-06-assistant-surfaces.md).
- Added project-specific, persistent Assistant conversations with new, rename, search, archive and export controls. Each thread retains its own draft, provider/mode, attachment and scroll state; first save and Save As preserve the correct histories, legacy shared chat remains explicitly recoverable, and local-agent tools remain bound to their originating project/thread; see the [P1-07 final evidence](future-improve/p1-07-project-specific-assistant-conversations.md).
- Completed Studio Agent handoff and recovery in both Assistant views. Mode, approval scope, active step and origin stay visible; manual takeover, yield, resume, stop/cancel and retry are explicit; pending approvals survive restart without auto-approval, while interrupted work fails safely and recoverably. See the [P1-08 final evidence](future-improve/p1-08-studio-agent-handoff-and-recovery.md).
- Added a shared task-level model capability and availability record across Settings, direct generation pages, Project Hub, Auto routing, Nodes and Assistant tools. Existing IDs remain compatible, unverified provider output and setup requirements are visible, task-incompatible Auto choices are excluded, and the Video selector now exposes its full registered catalog. See the [P1-09 final evidence](future-improve/p1-09-shared-model-capability-record.md).
- Added a shared production text-provider system with explicit Gemini API, local/OpenAI-compatible and signed-in Codex CLI routes. Global defaults and project overrides show provider, model and connection type without changing image/video providers or silently switching billing routes. Director output and imported plans are schema-validated and previewed before applying, stable shot/media data is preserved, and existing clips can be attached without marking unrelated shots complete. See the [P1-10 final evidence](future-improve/p1-10-shared-text-provider.md).
- Added a truthful provider-output release gate across the advertised model catalog. Settings now distinguishes historical live-output evidence, fixture testing, integrated-but-unverified routes, missing provider/local setup, and unsupported routes; adding a key never upgrades verification. Unconfigured ElevenLabs, fal.ai 3D, and World Labs requests stop before billable submission without silently changing providers. See the [P1-11 evidence](future-improve/p1-11-provider-output-verification.md).
- Corrected Scene Wall synchronization so screenplay boundaries create stable scenes independently of storyboard shot count. Duplicate and Unicode headings, uneven scenes, custom/AI parked cards, user edits, links and reels now survive synchronization and save/reopen; native drag, explicit reel selection, keyboard ordering, filters and truthful conflict status pass in packaged Light/Dark desktop and compact layouts. See the [P1-12 evidence](future-improve/p1-12-scene-wall-sync-and-grouping.md).
- Corrected Storyboard PDF pagination with explicit A4-landscape overview, shot and labeled continuation pages. Selected-shot order, complete metadata/prompts, frame aspect ratios, Unicode and missing-frame states are preserved; every page is numbered and owned by one shot. The recorded 12-shot export is now 14 intentional pages instead of 26 sparse spill pages. See the [P1-13 evidence](future-improve/p1-13-storyboard-pdf-pagination.md).
- Completed the Video generation workspace across all 43 existing routes. A visible request summary now reports the submitted duration, format, resolution, frame rate, audio and references; source/provider-controlled routes no longer show ignored selectors; frame inputs appear only when sent; stop/retry states are explicit; and the action area no longer covers advanced controls while scrolling. See the [P1-14 evidence](future-improve/p1-14-video-page-layout-and-controls.md).
- Unified long-running work in the header Activity drawer without removing page-level progress. Filming and Storyboard batches, direct image/video/audio generation, exports, upscale, local model downloads, agents, analysis and provider polling now expose project/workspace origin, honest progress, success/failure/cancel/interrupted recovery, and safe source/retry/stop actions. See the [P1-15 evidence](future-improve/p1-15-unified-activity-visibility.md).
- Made Nodes execution controls truthful without removing existing graphs, templates, routes or results. Local-only, mixed and provider-allowed modes now enforce their stated boundaries; immediate, two-step review and locked policies have real semantics; staged approval is invalidated by graph/route edits and is never persisted. Compatibility sampler values are labelled model-controlled, provider setup is checked per route without silent fallback, and the shared capability/output record is visible. See the [P1-16 evidence](future-improve/p1-16-truthful-nodes-controls.md).
- Added durable project-scoped Nodes jobs with complete step traces, output links, safe interrupted restart recovery, graph-revision-aware retry and truthful cancel behavior. Added native cancellable multi-video finishing for 2–100 saved local clips with portrait/landscape normalization, source or 8-second timing, source-audio preservation or explicit silence, progress, cleanup and persistent project exports. See the [P1-17 evidence](future-improve/p1-17-durable-nodes-queue-and-native-finishing.md).
- Added an opt-in app-wide preferred provider with task-level capability and visible fallback mapping. Explicit job, saved project and workflow selections retain priority; existing defaults and active jobs are not rewritten; unsupported, unconfigured, unavailable and provider-blocked routes remain distinct; and Activity history records the effective provider/model identity. See the [P1-18 evidence](future-improve/p1-18-app-wide-preferred-provider.md).
- Completed measured large-project performance work without removing features or weakening recovery. Unchanged project assets are no longer rewritten, reducing median save by 56% and reopen by 64%; timeline media previews now mount near the viewport, reducing the 600-clip renderer working set by 67% and settled open time by 47% while retaining every clip control. See the [P2-20 evidence](future-improve/p2-20-performance-profiling-and-refactor.md).
- Replaced the Project Hub's combined quick-start percentage with separate Setup, Production and Delivery measures. Planned-shot and rendered-shot denominators now remain visible, empty/legacy and blocked states are explicit, final delivery is scoped to the current timeline on this device, and the same summary is available to Assistant and Studio Connect/MCP. A prepared 190-shot project with one rendered video now truthfully reports 1% Production instead of appearing finished. See the [P1-21 evidence](future-improve/p1-21-truthful-project-progress.md).
- Made NLE interchange claims and failure behavior explicit without removing any export format. FCPXML 1.10 is now identified for Final Cut Pro/Resolve—not Premiere Pro—and FCPXML/OTIO preflight blocks multi-track/overlap or clip-feature states the current serializers cannot preserve instead of silently dropping them. UI and Studio Connect/MCP expose targets, verification level and marker limitations; packaged Unicode-path exports and exact restart persistence pass. Target-app import remains unverified because no supported NLE is installed on the QA machine. See the [P1-22 evidence](future-improve/p1-22-real-nle-interchange.md).

### Added

- External agents (Claude Code, Codex) can import a written project package — Brief, Research, Production Bible, Script and Shots files — with the new `project_import_package` tool, from a folder path, file paths or inline file contents. It previews by default and writes only with `apply: true`; existing references are matched by name and shots by number, so generated images survive a re-import. Reading from a path needs the desktop app. Covered by automated tests; not yet exercised against a packaged build. Format: [PRODUCTION_BIBLE_FORMAT.md](docs/PRODUCTION_BIBLE_FORMAT.md).
- A controlled Electron request bridge for remote provider calls, with host and redirect validation, connection-time public DNS checks, streamed responses, upload handling, and no-store responses.
- A visible project recovery mode with paused autosave and explicit **Save recovered copy** or confirmed **Repair primary file** actions.

### Changed

- The Studio and storyboard PDF windows now run with browser web security enabled; the PDF renderer is sandboxed and isolated.
- Studio Tailwind styles are compiled into the app, so the Studio no longer runs the Tailwind CDN script.
- The shared Studio shell now uses paired Light/Dark semantic roles for overlay and inset surfaces, separators, disabled text and focus rings; the existing two-theme selector and stored preference remain unchanged. Initial evidence is recorded in [the P1-03 shared-shell audit](docs/ui-audit/shared-shell-p1-03.md).
- The installed Windows app now retains the chosen Light/Dark appearance after a normal close and reopen; final P1-03 evidence is recorded in the [workspace theme audit](docs/ui-audit/p1-03-workspace-theme-audit.md).
- Integration test files that create local HTTP servers or FFmpeg processes now run serially on Windows. Final verification: 977 tests, 976 passed, zero failed, and one intentional native-host skip.

### Fixed

- The in-app AI Assistant can now choose the Explainer, Documentary treatment, Audiobook, Series pilot and Social short script types when it writes a script; its tool previously offered only the original seven.
- External navigation and IPC now reject untrusted windows and frames, and the Studio blocks injected inline scripts and direct remote connections with a content policy.
- VEO-generated embedded image/video output and storyboard video-version history now persist as project files instead of renderer-only blob URLs. Save and full restart/reload passed in the installed Windows QA app.
- Damaged or missing `project.json` files now open a valid backup without silently rewriting either copy; repair preserves the only known-good backup and restored media references survive reopen.
- Project-file writes again import their recovery validation helpers correctly, preventing a development save-time `ReferenceError`.
- Compact and zoomed post-production pages now keep Cut controls, Color scope tabs, Export transport controls and the shared post-page bar fully visible without removing tools.
- Studio Connect project-phase navigation now waits for the requested page to become active, so a remembered project page cannot make automation report success while displaying a different phase.
- Storyboard PDF cards no longer flow into anonymous blank-heavy browser pages or repeat identical description/prompt text; long content moves to a clearly labeled continuation without truncation.

### Removed

- Nothing recorded yet.

## [3.2.1] - 2026-11-18

Tag `v3.2.1`. This section lists only the changes made on 2026-11-18. Entries still under **Unreleased** above were implemented earlier and have not been checked against this build, so they were not moved here.

### Added

- Studio Agent actions now appear in the header Activity drawer as "Studio Agent · <action>" rows, with a **Stop** button while they run. Stop there does the same as **Stop run** in the Assistant: completed steps are kept and **Retry Run** continues from the first incomplete step. A provider call already in flight still finishes before the agent halts.
- Six production formats in **My Project → Format**: Explainer / Educational, Audiobook / Narrated Story, Animated Series, Podcast / Talk Show, Corporate / Training, and Game Trailer / Cinematic.
- Five script types in the Script step: Explainer, Documentary treatment, Audiobook, Series pilot and Social / Reels short.
- Tools for external agents to fill in creative DNA, research sources, extra (marketing) assets and Scene Wall reels, and to read the Scene Wall.

### Changed

- The Production Bible and Scene templates and [PRODUCTION_BIBLE_FORMAT.md](docs/PRODUCTION_BIBLE_FORMAT.md) were rewritten to one exact, machine-readable format.
- Package metadata (author, repository, issues and homepage links) now points at this repository.
- Each packaged build now gets its own version number and a matching `vX.Y.Z` tag, so the version the app reports identifies the build.

## [3.2.0] - 2026-11-18

Tag `v3.2.0`. The same application changes as 3.2.1 without the package metadata change. Earlier builds also reported 3.2.0 and are not distinguished here.

## Release entry rules

1. Add a short user-facing entry under **Unreleased** when a change is implemented and verified. Remove the “Nothing recorded yet” placeholder for that category. State the affected workflow and practical result; link a detailed audit when useful.
2. Record new features, behavior changes, fixes, removals, compatibility changes, and migrations. Never describe a proposed model or UI as shipped. For provider changes, name the provider/model and any important availability limits.
3. For a live UI change, link or identify its feature inventory and before/after captures. A moved control should say where users now find it. A removed feature needs an explicit product decision.
4. Before a release, verify the entries against the actual release commit and checks, then move them under `## [X.Y.Z] - YYYY-MM-DD`. Keep the package version, release tag, and release notes consistent. Leave **Unreleased** at the top for the next cycle.
5. Write public release notes from the versioned entry. Do not include secrets, private project names, private media, machine-specific paths, or unverified provider-output claims.

The current `package.json` version is **3.2.1**. Older releases have not been reconstructed from Git history here; add a historical section only after checking the matching tag and shipped artifacts. See [RELEASE_PROCESS.md](RELEASE_PROCESS.md) for the current build/tag flow and its documented public-mirror limitation.
