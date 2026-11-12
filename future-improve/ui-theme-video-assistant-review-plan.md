# UI theme, Video and Assistant review plan

Date: 2026-11-07. Status: review and planning only; no production changes applied.

## Evidence and limits

- Computer-use review of the generated HTML: Microdrama, Research, Import and Video. Microdrama has dark text on dark surfaces; Research and Import retain independent dark themes; Video has a large sticky readiness/cost section that occupies much of the form while scrolling.
- Computer-use review of the live Electron app: opened AI Tools, opened the Assistant, scrolled existing conversation history, inspected the latest visible response and closed the Assistant. No message was sent, no provider request was started and no generation task was cancelled by this review.
- The live Assistant has a dark surface within the light application, a barely readable title, dark response text on a dark grey bubble, a horizontal scrollbar and heavily wrapped long messages. The guide has another scroll region above the conversation. Provider choices and the Close button compete for header space.
- The Ayurveda project was open while the Assistant displayed earlier Maharana Pratap conversation content. Source confirms a shared message-storage key (`assistant_messages_v2`), rather than project/thread storage. This establishes shared history; it does not prove that a model acted on the wrong project.
- The live storyboard also showed pale prompt text on a white inspector and substantial unused space below the workspace. Typography and viewport containment therefore need coverage beyond the Assistant.
- Other listed workspaces remain on the review checklist. Their inclusion below is planned scope, not a claim that every page, subtab, dialog and provider was visually verified.

## Agreed design direction

Retain the existing navigation, feature names and workflow. In light mode, use the current cream application background, white panels, dark readable text, cyan actions and pale selected states throughout. Make dark mode a complete supported theme rather than letting individual workspaces force it independently.

Use shared semantic variables for surfaces, primary/secondary text, borders, selected/hover/focus states, actions and statuses. Update workspace-specific variables as well as hardcoded classes. Media viewers, transparency grids, waveforms and scopes need deliberate viewing backgrounds and distinguishable visual data.

Do not add a third white-only theme. The selected Light or Dark mode governs shared shell and workspace chrome; deliberately dark inspection surfaces may remain dark in either mode when required for accurate media judgement. Theme selection must persist after Electron closes and reopens.

## Work packages and acceptance criteria

### A. Shared theme and readability — first priority

| Workspace | Required review and proposed treatment |
| --- | --- |
| Microdrama | Theme screenplay fields, beat labels, checklist cards and all three tabs together. Correct unreadable headings and descriptions. |
| Research | Theme Internal Research, Knowledge Graph and NotebookLM panels; preserve distinguishable graph nodes, links, source labels and warnings. |
| Import | Theme places, media list/grid, inspector, search, selected rows and import footer. Review existing mixed-language labels for consistency. |
| Design | Theme asset/template panels, toolbar, inspector and dialogs; preserve canvas boundaries, guides and selection handles. |
| Set Design | Theme asset library, scene controls and inspectors; review overlays against both bright and dark 3D scenes. |
| Scene Map | Theme planning, overview and 3D controls; maintain readable labels, grid, paths, cones and selected objects. |
| Avatar | Theme character lists, model/voice controls, forms, preview panels and error/status messages. |
| Sound | Theme Studio, Fairlight and Pro Tools panels; preserve distinct waveforms, meters, buses, track selections and transport states. |
| Timeline | Theme library, tools, track headers, inspectors and dialogs; maintain legible clips, markers, playhead and selection states. |
| Photo | Theme tools, adjustment/layer panels, menus and dialogs; preserve transparency grid and image comparison visibility. |
| Upscale | Theme settings, queue, comparison controls and job states. Keep original/result labels clear. |
| Composite | Theme available tool/node views, graph and layer controls; preserve visible connections, ports and selections. |
| Trim | Theme source/sequence controls, trim tools and status; verify handles and timecode readability. |
| Color | Theme grading controls and labels across available panels; keep scopes, curve channels and colour data meaningful. |
| Analysis | Theme inputs, progress, results, report sections, errors and unavailable-feature messages. |
| Export | Theme Premiere and DaVinci layouts, settings tabs, destinations, queue and footer; check enabled/disabled actions and file names. |
| Project pipeline and remaining pages | Regression review so shared theme changes also correct inspector prompts and do not damage previously readable content. |

Acceptance: readable headings, body text, placeholders, links, inline code, code blocks, selected text, errors and disabled controls in each theme. Verify computed contrast and screenshots, keyboard focus and high zoom. Avoid a blanket text-colour override that breaks coloured buttons or viewers.

### B. Viewport, scrolling and panel layout

Bound the app to the available window height. Keep the header and primary navigation reachable, and give long content deliberate scroll regions. Investigate the live app's unused bottom area and header displacement before applying workspace-specific height patches.

For every work package: review desktop, small laptop, short window, narrow layout and high zoom; preserve access to all controls; wrap long labels and messages; allow panels to shrink; keep dialog header/footer controls reachable. Avoid nested scroll regions unless each has a clear purpose.

### C. Video layout and dynamic controls

1. Arrange the form in this order: scene prompt, engine/model, format/duration/resolution, references, advanced model controls, output/status.
2. Keep only a compact Generate/status row sticky. Put the full readiness checklist and detailed estimate in the scrollable form or an expandable section.
3. Use a two-panel desktop layout for settings/results, with bounded resizing and reset controls. Stack panels at smaller widths, retaining their content order and access to the asset library.
4. Drive available controls from actual model/provider capabilities. Show supported generation modes, required references, duration, resolution, aspect ratio and audio options. Explain genuinely fixed provider values.
5. When the provider/model changes, validate previous settings and explain any adjustment. Ensure the submitted request matches the displayed settings. Do not advertise 8 seconds or 1080p where unsupported.

Acceptance: the prompt, settings and final action remain reachable in a short window; expanding advanced settings does not hide other actions; model changes cannot leave an unsupported duration/resolution selected; the preview clearly distinguishes sample states from real provider validation.

Source starting points: `src/workspaces/VideoGenerationWorkspace.tsx`, `src/services/customVideoAdapter.ts` and the existing video capability/catalog services. The current action block uses `sticky bottom-0` and contains the full readiness grid and cost card.

### D. Assistant popup and message presentation

- A bounded, resizable side panel, plus an expanded chat view. On a narrow screen, fit the available viewport.
- A stable header with current project/thread identity, provider selection and a separate Close control.
- One main message scroller and an always-reachable composer. Bound composer growth and attachment previews.
- Collapse guide, memory and verbose tool results. Keep permission requests and active task status reachable.
- Wrap long prose and URLs. Bound code/table overflow within the message instead of overflowing the complete panel. Render supported Markdown clearly.
- Use distinct readable user, assistant, tool, progress and error styles in both themes.
- Auto-follow new output only when the user is near the bottom; provide a jump-to-latest control while reading older messages.
- Add appropriate dialog naming, keyboard focus handling and focus return to the launcher.

Acceptance: no panel-wide horizontal scrollbar; title and responses readable; provider controls never collide with Close; long messages, code, attachments and tool outputs fit; composer remains reachable in short windows.

Source starting points: `src/components/AIAssistant.tsx`, `src/components/FloatingActionButton.tsx` and the Assistant drawer in `src/App.tsx`.

### E. Project-specific chats and other conversation surfaces

This is a functional work package; HTML can demonstrate the design but cannot prove persistence or isolation.

1. Introduce conversation records keyed by stable project ID and thread ID, including title, provider, timestamps and messages. Define a temporary identity for unsaved projects and migration when saved.
2. Support multiple conversations per project with new, rename, search, archive and export actions. Retain each thread's draft, attachments and scroll position.
3. Associate local-agent session IDs with project, thread and provider. Bind each running turn and its tools to the originating project. Define explicit handling for project switches while a turn is running.
4. Preserve old shared messages in a clearly labelled Legacy shared chat. Let the user explicitly associate/import history; do not silently copy it into every project or discard it.
5. Separate optional global preferences from project-specific memory/context. Show the active scope clearly.
6. Review Team/project chat, research conversation surfaces, local-agent permissions and errors for consistent presentation while retaining their distinct purposes and storage requirements.

Acceptance: project A and B retain separate histories; multiple threads survive close/reopen; rename/save-as behavior is defined; switching projects during a stream does not redirect a tool action to the newly opened project; older shared history remains recoverable. These checks require implementation tests and live app verification.

### F. Full feature documentation

Inventory actual workspaces, tabs, dialogs and controls against source and observed behavior. Extend the existing documentation rather than writing conflicting parallel instructions.

Each feature page should include purpose, navigation path, prerequisites, model/provider requirements, input/output, steps, settings, examples, cancellation/retry/regeneration where implemented, troubleshooting, limitations and verification status. Include unedited UI screenshots and links to related pipeline stages.

Build a searchable documentation index with links from each workspace. Distinguish working/verified features, provider-dependent features, unverified paths and proposed features. Avoid promising that every advertised control has passed a real output test.

Existing starting points: `docs/ui-production-workflow-guide.md`, `docs/FIRST_10_MINUTES.md`, `docs/CAPABILITY_MAP.md`, `docs/model-providers.md`, `docs/local-agents.md` and `docs/local-ai.md`.

## Delivery order

| Phase | Deliverable | Completion condition |
| --- | --- | --- |
| 1 | Shared Light/Dark theme and viewport baseline with Microdrama and Assistant examples | Matching representative views are readable in both modes before broad propagation. |
| 2 | Separate revised HTML for the listed workspaces and Video | Current/proposed comparison; scrolling and model-control sample states checked. |
| 3 | Assistant and conversation-management preview | Project/thread navigation, long messages, tool/error states and short-window layout demonstrated. |
| 4 | Coverage report and documentation inventory | Every listed page has a recorded review status; unsupported/unverified states named. |
| 5 | Approved production integration | Explicit approval to apply the reviewed proposal; implement in small groups with appropriate checks. |
| 6 | Functional chat integration, full retest and completed user guide | Persistence/session isolation tests pass; representative browser and live Electron checks recorded. |

The working project remains unchanged. Approval to review or modify the HTML preview does not itself apply this plan to the production app.
