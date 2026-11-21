# Feature proposals — November 2026

Recorded: 2026-11-18, against version 3.2.12 (branch `feat/veo-studio-integration`).
Status: items 1 to 3 were **built in the dev tree on 2026-11-18** (uncommitted, not yet in a packaged build); see "Build notes" below. Items 5 and 6 and the first stage of item 4 were built on 2026-11-19 and are in 3.2.15; see "Build notes for items 4 to 6". The rest of item 4, item 7 and item 9 were **built in the dev tree on 2026-11-19** (after 3.2.15, not yet in a packaged build); see "Build notes for items 4, 7 and 9". Item 8 is blocked on test keys, item 10 needs a terms check first, and items 11 to 14 are proposals only. These are not yet numbered tracks in the [main index](README.md); add them there once a proposal is accepted.

## Build notes for items 1 to 3

Built and checked: type check clean, full suite 1,196 passed and 1 skipped, Lore and Look screens exercised in the web preview.

- **Lore:** type, details, on-screen look and example line per term; "What to add" guide with nine types; "Still to add" hints; "Suggest from script" with a preview list. Code: `src/data/loreGuide.ts`, `ProjectWorldbuildingPanel.tsx`.
- **Custom looks:** create, edit, delete, select; optional thumbnail; "My looks" kept on the device; a selected custom look's text and avoid list reach image prompts through `buildWorldLook`.
- **MCP setup:** copyable client config, bridge and connection file paths with Show in folder, Test connection, and a corrected Claude Desktop config path on Windows and Linux. Code: `electron/agent-connect.js`, `electron/agent-connect-utils.js`, `StudioConnectPanel.tsx`.
- `project_update_world` accepts the new lore fields and `customLooks`.

Left out of this build, still open:

- Links from a lore term to factions and regions.
- "Describe from images" for looks, and reference images sent to the image model. The thumbnail only labels the tile and is stored inside the project file as a small data URL, not in the media folder.
- Lore terms are still not added to image prompts.

Not yet verified live: the Settings panel changes (they need the desktop app, not the web preview), "Suggest from script" against a real text model, and Claude Desktop picking up the config at the new Windows path.

## Build notes for items 4 to 6

Built 2026-11-19 against 3.2.14. Type check clean; full suite 1,221 passed and 1 skipped; notices, the question box and the Plugins page exercised in the web preview.

- **Item 4, stage 1 only.** `src/services/appDialogs.ts` (`notify`, `confirmAction`) and `src/components/AppDialogHost.tsx`, mounted once in `App.tsx`. All 53 native `alert`/`confirm` calls in `App.tsx` are replaced. A guard test (`appDialogs.test.ts`) fails if a native dialog returns to a migrated file. `getStudioAgentStatus` reports open questions as `pendingConfirmations`.
- **Item 5.** The stale pointer was already fixed earlier (the recovery marker is written on open and on save). What was added is the visible notice after recovery, with a way to pick another project. No notice is shown when the reopen fails; the load error is shown instead.
- **Item 6.** `addPluginLut` / `removePluginLut` in `pluginService.ts`; row wording in `pluginAssetState.ts`. LUTs were already fetched at install (first 24); the new button covers the rest and any that failed.

Still open:

- Item 4: 52 native dialogs remain outside `App.tsx` (Avatar 10, AI Assistant 9, Analysis 5, World panel 5, Microdrama 4, Inspector 4, Looks palette 3, others 12). Agents cannot yet answer a pending question with the approve/reject tools; they can only see it. Success messages were not moved to the Activity list.
- Item 5: the proposal's side-by-side choice between two projects was not built, because only one project is ever restored.
- Item 6: "Show in folder" after saving a DCTL was not built. The save goes through the system download dialog and the app does not learn where the file went.

Not verified live: the reopened-project notice after a real force-quit (needs the desktop app), a LUT download from GitHub (the web preview blocks outside requests, so a local test file was used), and the added LUT appearing in the Color page list.

## Build notes for items 4, 7 and 9

Built 2026-11-19 against 3.2.15. Type check clean; full suite 1,250 passed and 1 skipped; the welcome screen, the Analysis page and the text question exercised in the web preview.

- **Item 4, finished for dialogs.** The 52 remaining `alert`/`confirm` calls and 4 `prompt` calls are replaced. `promptText()` was added to `appDialogs.ts` and the host shows a text field for it. The guard test now scans every file under `src` (not a list), so a new native dialog anywhere fails the suite. Converted confirms re-read state after the answer where it matters (World panel deletes, Fusion composition delete, Moodboard board delete).
- **Item 7.** `src/services/analysisRouting.ts` plans each pass from the same rules the request layer already follows (it adds no fallback): Quick Scan goes to the local model when local is the text provider or there is no Gemini key; Audience Fit follows the text provider; Deep and Audio need Gemini. The check runs in the service functions before any upload, so the page and the MCP tools get the same message. For Ollama the model's capabilities are read from `/api/show`; a model known not to read images blocks Quick Scan, an unknown one runs with a warning. `normalizeNeurocinematicsResult` keeps partial results.
- **Item 9.** `src/services/onboardingDetection.ts` (what is ready, what to start with, whether a key is needed) and the Connect step in `OnboardingModal.tsx`. Defaults are saved only when the user leaves the step, only for choices not yet made, and only for areas no connected key covers.

Still open:

- Item 4: agents can see a pending question but cannot answer it with the approve/reject tools. Success messages were not moved to the Activity list.
- Item 7: no model picker for the local Quick Scan on the Analysis page (it uses the model chosen in Local AI). The Audio result has no partial-result handling, because it only runs on Gemini.
- Item 9: VEO Studio is only found on its default port (51008). The "ready" list has no per-item on/off choice. Settings cannot be opened directly on the Claude & Codex tab, so the last step opens Settings and names the tab.

Not verified live: a real Quick Scan on a local vision model (the routing was tested, and the preview used simulated Ollama answers), the `/api/show` capability field on the user's Ollama version, agent sign-in detection on the welcome screen (needs the desktop app), and the converted dialogs page by page in the packaged app.

Sources: the user notes in [docs/improvement needed.md](../docs/improvement%20needed.md), the open and mitigated findings in the [full feature QA pass](../docs/qa-full-feature-test-2026-11-14.md), [ROADMAP.md](../ROADMAP.md), the deferred track 19 in the main index, and a read of the code named in each section.

Size is a rough guide: **S** is about a day, **M** is several days, **L** is a week or more including the usual Light/Dark, compact and packaged-app checks.

## Summary

| # | Feature | Why | Size | Risk |
| --- | --- | --- | --- | --- |
| 1 | Lore guidance and richer lore entries | User note 3: the page does not say what to write | M | Low |
| 2 | Custom visual looks | User note 2: looks are preset-only | M | Low |
| 3 | Agent connection details for any MCP client | User note 1: "no path for MCP" | S | Low |
| 4 | Non-blocking in-app dialogs | QA 5 and 14: a native dialog freezes all tool calls | L | Medium |
| 5 | Resume-last-project prompt | QA 1: wrong project can reopen after a crash | S | Low |
| 6 | Plugin LUTs and DCTLs wired into Color | QA 9: "Open" only saves a file | M | Low |
| 7 | Analysis with a non-Gemini provider | Analysis needs a Gemini key and nothing else works | M | Medium |
| 8 | Release Scribe v3 transcription | Track 19, deferred for missing test keys | S | Blocked on keys |
| 9 | Onboarding that detects what is connected | Roadmap near-term priority | S | Low |
| 10 | Gemini CLI as a subscription agent | Listed as a gap in the text-provider spec | M | Medium |
| 11 | Project cost ledger | No record of real spend per project | M | Low |
| 12 | Shot comparison across models | Roadmap: multi-model output comparison | M | Low |
| 13 | Animatic export from the storyboard | No animatic path exists | M | Low |
| 14 | In-app update check | No updater in the app | M | Medium |

Recommended order: 1, 2, 3 together (all in project setup and small), then 5, then 4 in stages, then 7 and 6. Items 11 to 14 are new scope and should wait for a decision.

## Corrections to the first feature list

Two items in the earlier chat list were wrong and are corrected here:

- **An MCP settings panel already exists.** Settings → Claude & Codex ([StudioConnectPanel.tsx](../src/components/StudioConnectPanel.tsx)) has Connect buttons for Claude Code, Codex and Claude Desktop, and a collapsed section with the MCP URL, REST URL, token and a curl example. Item 3 is therefore a smaller gap than first stated.
- **A first-run wizard already exists.** [OnboardingModal.tsx](../src/components/OnboardingModal.tsx) is a four-step flow with a role choice and provider keys. Item 9 is an improvement to it, not a new wizard.

---

## 1. Lore guidance and richer lore entries

**Problem.** The Lore section tells the user to add "names, ranks, spells, relics and slang" and offers two single-line inputs. It does not say what makes a useful entry, and there is nowhere to put more than a short meaning.

**Current state.**

- A lore entry is `{ id, term, meaning }` (`WorldbuildingGlossaryEntry` in [src/types.ts](../src/types.ts), line 1189).
- The UI is `renderLore` in [ProjectWorldbuildingPanel.tsx](../src/components/ProjectWorldbuildingPanel.tsx), line 806: a term input and a meaning input with the placeholder "Meaning, relevance, visual cue".
- Starter packs (`WORLD_GLOSSARY_PACKS`) add themed terms in one click.
- The MCP tool `project_update_world` merges glossary items by term and only reads `term` and `meaning` ([projectAgentTools.ts](../src/services/projectAgentTools.ts), line 361).

**Proposal.**

1. Extend the entry with optional fields, so old projects load unchanged:
   - `category`: person or title, place, object or relic, power or magic, technology, faith or custom, creature, slang, event.
   - `details`: a longer description (origin, who uses it, what it means in the story).
   - `visualCue`: how it looks on screen, written so it can go into an image prompt.
   - `usage`: an example line of dialogue or narration that uses the term.
   - `linkedFactionIds`, `linkedRegionIds`: optional links to existing factions and regions.
2. Turn each row into an expandable card. Collapsed, it shows term, category and meaning as today. Expanded, it shows the new fields.
3. Add a "What to add" guide beside the list. It changes with the selected category and gives three or four prompts plus one filled example. For a relic: who made it, what it does, what it costs to use, what it looks like.
4. Add a completeness hint per entry (for example "no visual cue yet") instead of a score.
5. Add "Suggest lore from script". It sends the script and existing world fields through the shared text provider and returns proposed entries in a preview list. The user ticks which ones to add. Existing terms are never overwritten without a tick.
6. Extend `project_update_world` to accept the new fields, still merged by term.

**Open question.** Whether glossary terms are currently added to image prompts was not checked. If they are, `visualCue` should replace `meaning` in that path; if not, decide whether to add only the terms that appear in a shot's text.

**Acceptance.**

- A project saved before the change opens with every term and meaning intact.
- A new entry can be completed using only the on-page guide.
- Suggest-from-script shows a preview and changes nothing until confirmed; a failed or cancelled request leaves the list untouched.
- The MCP tool round-trips the new fields.

## 2. Custom visual looks

**Problem.** A world's visual look can only be chosen from the built-in style library, up to four at a time. A director with their own look has to describe it in the free-text notes, where it has no name, no thumbnail and cannot be reused.

**Current state.**

- `WorldbuildingState.lookStyleIds` holds ids from the style library, and `lookNotes` holds free text ([src/types.ts](../src/types.ts), line 1211).
- `renderLook` ([ProjectWorldbuildingPanel.tsx](../src/components/ProjectWorldbuildingPanel.tsx), line 849) lists `STYLE_PRESETS` as tiles, capped by `MAX_LOOK_STYLES = 4`. Each preset has an id, label, image and prompt.
- The Images page has its own single `customStyle` text field ([ImageGenerationWorkspace.tsx](../src/workspaces/ImageGenerationWorkspace.tsx), line 896), not shared with the world.

**Proposal.**

1. Add `customLooks` to the world: a list of `{ id, label, prompt, avoid, imageUrl, sourceImageUrls }`. Custom ids carry a prefix such as `custom:` so they can sit in `lookStyleIds` beside built-in ids.
2. Add a "New look" tile at the start of the grid. The editor asks for a name, the prompt text, an optional "never show" line and one to four reference images. The first image becomes the tile thumbnail.
3. Add "Describe from images": send the reference images to the selected vision-capable text provider and prefill the prompt text. Mark it as costing credits when it does.
4. Add "Duplicate and edit" on built-in tiles, so a user can start from a preset.
5. Add a personal look library stored in app data, with "Save to my looks" and "Add from my looks", so a look can be reused across projects. The project keeps its own copy, so a project still opens correctly on another machine.
6. Keep the cap of four active looks across built-in and custom combined, because every active look lengthens every prompt.
7. Extend `project_update_world` with `customLooks`, merged by label.

**Acceptance.**

- A custom look appears as a tile, can be selected, and its prompt text reaches a generated image prompt in the same position as a built-in look.
- Deleting a custom look that is selected removes it from the selection.
- A project with custom looks opens on a machine that has an empty personal library.
- Reference images are stored inside the project media folder, not as external links.

## 3. Agent connection details for any MCP client

**Problem.** The user note says there is "no path for MCP". Confirmed with the user on 2026-11-18: the gap is **missing setup details**, not that the page is hard to find.

- The panel does not show the file path of the stdio bridge or a ready config block, so a client other than the three listed (Cursor, VS Code, Gemini CLI, a custom agent) cannot be set up without reading [docs/agent-connect.md](../docs/agent-connect.md).
- The manual details that do exist (URL, token, curl) are inside a collapsed "Other tools and scripts" section.

Steps 1 to 3 below are the core of this item. Step 4 (naming and a link from the Assistant) is optional polish.

**Current state.** [StudioConnectPanel.tsx](../src/components/StudioConnectPanel.tsx) shows per-client Connect buttons, recent agent actions and, collapsed, the MCP URL, REST URL, token and a curl example. The bridge lives at `~/.ai-video-production-editor/studio-mcp-stdio.js` and reads the live port and token from `studio-connect.json`.

**Proposal.**

1. Show the bridge path and discovery file path in the panel, each with Copy and "Show in folder".
2. Add a "Manual setup" block with a copyable JSON `mcpServers` entry (stdio form) and the HTTP form, so any MCP client can be configured.
3. Add a "Test connection" button that calls the health endpoint and one read-only tool and reports the result in plain words.
4. Rename or subtitle the page so "MCP" is searchable in Settings, and add a link to it from the AI Assistant workspace.
5. Fix the status line, which says "Editor tools are available on this Mac" on every platform (line 80).

**Acceptance.**

- A user can connect a client that is not in the list using only what the panel shows.
- Test connection distinguishes "server not running", "token rejected" and "working".
- No token is written into a copied config; the bridge keeps reading it from the discovery file.

## 4. Non-blocking in-app dialogs

**Problem.** A native `alert` or `confirm` blocks the renderer. While one is open, every MCP and REST call times out, and an agent-driven workflow hangs with no useful error. QA findings 5 and 14 were only mitigated with a clearer timeout message.

**Current state.** There are about 99 `alert(` / `confirm(` call sites in `src`, 53 of them in [App.tsx](../src/App.tsx). Two places already avoid native dialogs and can serve as the pattern: the inline confirm in [KeyframeControls.tsx](../src/fx/ui/KeyframeControls.tsx) and the single-dialog guard in `electron/main.js`.

**Proposal.**

1. Add one dialog host at the app root with promise-based `notify()`, `confirmAction()` and `promptText()` helpers that render themed, non-blocking overlays.
2. Replace success and info alerts with toasts or Activity entries; they need no answer.
3. Migrate confirmations in stages, by area, starting with the ones an agent can trigger (project open/save/replace, generation cost warnings, destructive deletes).
4. Expose the pending dialog over MCP: tool calls made while a confirmation is open return a clear "waiting for user confirmation: <text>" result, and the existing approve/reject agent tools can answer it where the action was agent-initiated.
5. Add a lint rule or test that fails on new `alert(` / `confirm(` calls.

**Risk.** `confirm()` is synchronous; every converted call site becomes async, and code after it must not run early. Stage the work and test each area in the packaged app.

**Acceptance.**

- With any confirmation open, `project_get_overview` still answers.
- No remaining native `alert`/`confirm` in the migrated areas; the guard test passes.
- Keyboard: Enter confirms, Escape cancels, focus returns to the trigger.

## 5. Resume-last-project prompt

**Problem.** After a force-quit the app reopened an older project than the one in use (QA finding 1). It now posts a notice to Activity, which is easy to miss.

**Proposal.** Record the open project path when a project opens and clear it on a clean close. On start, if that marker is still set and differs from what would be restored, show a non-blocking choice: resume the project that was open, or stay on the restored one. Show the project name and last-saved time for both.

**Not checked.** The exact restore logic in `App.tsx` was not read for this proposal; confirm where the stale pointer comes from first.

**Acceptance.** Kill the app with project B open after having closed project A earlier; on relaunch the app offers B.

## 6. Plugin LUTs and DCTLs wired into Color

**Problem.** In Plugins, "Open" on a DCTL saves the file but nothing appears in Color (QA finding 9, partly fixed). The page text says files the studio understands "become available in Color right away".

**Proposal.**

1. For `.cube` files, add an "Add to Color" action that registers the LUT in Color's list and confirms with a toast. An MCP path already exists (`color_ai_lut_plugin`); the button should call the same code.
2. For `.dctl` files, be honest: the app does not run DCTL. Label the action "Save for DaVinci Resolve", show where the file went, and offer "Show in folder".
3. Show per-asset state (saved, added to Color) on the row.

**Acceptance.** A `.cube` from an installed pack is selectable in Color without leaving the app; a DCTL row never implies it is usable in Color.

## 7. Analysis with a non-Gemini provider

**Problem.** Quick, Deep, Audio and Audience analysis call `geminiService` directly with Gemini model ids ([AnalysisWorkspace.tsx](../src/workspaces/AnalysisWorkspace.tsx), lines 3 to 15). An install with only VEO Studio or a local model cannot use Analysis at all.

**Proposal.**

1. Route the frame-based passes (Quick Scan, Audience Fit) through the shared provider layer with a "vision input" capability check, so any connected vision model can run them, including a local one through Ollama or LM Studio.
2. Keep Deep (full video) and Audio passes on providers that accept video or audio, and say so on the page instead of failing.
3. Show which provider and model each pass will use, and block before submission with a clear message when none is connected.
4. Follow the existing rule: no silent fallback to another paid provider.

**Risk.** Local vision models return weaker and less structured output. Validate the structured result and show a partial result rather than failing the whole pass.

**Acceptance.** With only a local vision model connected, Quick Scan completes on a sample clip; with nothing connected, the page explains what is needed before any request is sent.

## 8. Release Scribe v3 transcription

Track 19 in the main index. The adapter, settings entry points, subtitle mapping and tests exist; release is deferred until Gemini and ElevenLabs test keys are supplied so the same-fixture comparison and real-output checks can run. No new design work is needed. Action for the user: supply the two keys.

## 9. Onboarding that detects what is connected

**Current state.** [OnboardingModal.tsx](../src/components/OnboardingModal.tsx) has four steps and lists provider keys with Google Gemini marked as primary.

**Proposal.** Before asking for keys, detect what is already available (VEO Studio local API, Ollama, LM Studio, ComfyUI, signed-in Codex or Claude Code) and show it as "ready". Set the default image, video and text providers from what was found. Add an optional last step that links to the agent connection page from item 3. This matches the fix already made for QA finding 11, where new projects defaulted to an unconfigured Gemini model.

**Acceptance.** On a machine with only VEO Studio running, a first launch ends with VEO Studio selected and no Gemini key requested as required.

## 10. Gemini CLI as a subscription agent

**Built 2026-11-20** in the dev tree: see [gemini-cli-agent.md](gemini-cli-agent.md). The paragraph below is the original proposal.

The text-provider specification ([future-improvement.md](future-improvement.md)) lists Gemini CLI as intended coverage, and notes it is not in the agent selector. No Gemini CLI code was found in `electron/` or `src/`. The work mirrors the existing Codex and Claude Code connections in `electron/local-agents.js`: detect the CLI, show sign-in guidance, and add it as a text-only choice. Recheck the provider's current terms for third-party use of a subscription login before building.

## 11 to 14. New scope (needs a decision)

These are ideas, not gaps in existing features. Each was checked only by a keyword search.

- **11. Project cost ledger.** Today there is a prompt-token estimate before some generations (`buildCostEstimate` in `App.tsx`, line 782) and per-page estimates, but no record of what was actually spent. Add a per-project ledger fed by the Activity lifecycle (provider, model, units, estimated cost from [docs/model-pricing-reference.md](../docs/model-pricing-reference.md)), a project total, and an optional budget warning. Costs stay labelled as estimates.
- **12. Shot comparison across models.** The only compare view is in Upscale. Add "Generate with…" on a storyboard shot to run the same prompt and references on two or three models, show the results side by side, and let the user pick the version to keep. The others stay as versions.
- **13. Animatic export.** No animatic code was found. Build a timed slideshow from storyboard frames using each shot's planned duration, with optional scratch voiceover and music, exported through the existing FFmpeg path. It gives a watchable cut before any video credits are spent.
- **14. In-app update check.** No updater is present. Start with a check against the latest GitHub release and a "new version available" notice with a download link. Full auto-install on Windows should wait for code signing, which the roadmap lists as still under evaluation.
