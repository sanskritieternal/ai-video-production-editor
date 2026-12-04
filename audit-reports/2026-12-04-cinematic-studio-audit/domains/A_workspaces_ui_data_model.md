# Domain A: Workspaces, UI shell and project data model

Audit date 2026-12-04. Repo: `/home/user/ai-video-production-editor`, v3.2.208, branch `claude/gifted-edison-347a1m`. Upstream reference: `/home/user/ludwigkienle/ai-video-production-editor` (v3.4.0). READ-ONLY audit; the only files written are this report and `data/findings_A.json`.

## 0. Method, evidence and caveats

- Read first: `tracker/APP.md` (293 rows), `tracker/SCRIPT_GENERATOR.md`, `docs/CAPABILITY_MAP.md`, then verified against source. Of the 293 APP rows only 14 are not Completed/Closed (APP-054, 062, 065, 102, 135, 137, 139, 141, 151, 167, 278, 282, 283, 293); none concern hierarchy, rename propagation, schema versioning, error boundaries, undo scope, virtualization, a11y or i18n of the editor. Every finding below is therefore NEW relative to the tracker unless it cites an APP id.
- Origin method: our repo is a shallow clone (`git rev-parse --is-shallow-repository` = true, 231 commits), so `a368af4` is not in our history. I used the merge-base blob from the upstream clone (`git -C <upstream> cat-file -e a368af4:<path>`, it does contain that commit) and the upstream v3.4.0 tree. "diffVsMB" below is `diff` lines (added+removed) between the merge-base blob and our file; it is a size-of-change hint, not a commit count.
- Evidence levels: E2 = source read; E3 = traced across layers; E4 = test exists. I RAN (node 22.23.5, `node --test`): `electron/project-file-recovery.test.js` (8 pass) and `src/utils/historyState.test.ts`, `appHistoryDomain.test.ts`, `workspaces/studioToolsRegistry.test.ts`, `services/projectService.test.ts`, `taskCenter.test.ts`, `appDialogs.test.ts`, `i18n/dictionaryParity.test.ts` (40 pass, 0 fail). That is E4-run for those, but no E5: I did not launch Electron.
- Counts: `src/` has 1,829 tracked files, 288 `.tsx`, 494 test files (src+electron). `src/App.tsx` 10,542 lines; `src/types.ts` 2,374; `ProjectHubWorkspace.tsx` 22,815.

## 1. Executive summary (top findings)

1. **Any unhandled promise rejection or window error blanks the whole app** (`src/index.tsx:41-46,16-39`: `renderFatalError` does `document.body.innerHTML = ''` and prints a stack). There is no React error boundary around App or any of the 40 nav workspaces; boundaries exist only in `StudioToolHost.tsx:25` and `fusion-pro/CompShell.tsx:32`. Upstream-inherited, P0/P1 (unsaved work since last autosave is lost; 60 s default min interval, `App.tsx:755-760`).
2. **Renaming a character/environment/prop silently breaks every shot that referenced it.** Shots join references by NAME (`ShotPrompt.characters: string[]`, `environment`, `products` at `types.ts:1665-1668`); the rename input (`ProjectHubWorkspace.tsx:2186`) calls `updateReferenceFields` (`:9975`) which only updates `references`. No propagation anywhere (`grep rename` in the hub = 0).
3. **Shot identity is a mutable-by-import integer** (`ShotPrompt.shot`, `types.ts:1661`), used as file name (`projectService.ts:481-531`), join key for review annotations (`types.ts:2058-2066`), and timeline linkage is a regex over a media id string (`roughCutReplace.ts:8-11`, `/^video-shot-(\d+)-/`). No Take, Scene, Sequence, Episode entity exists; scene = optional `sceneNumber` integer.
4. **No project schema versioning or migration**: `version: 2` is written (`projectService.ts:1469`) and never read; load applies no gate (`:1506-1716`). The saver whitelists top-level keys (`:1468-1494`), so an unknown key (e.g. upstream's `previs`) is dropped on the next save.
5. **No change propagation from script edits to shots/assets/timeline.** Re-import merges by shot number/name and previews counts (`projectPackage.ts:735-770`, `806-960`), but never marks generated pictures/clips stale. Scene Wall has the only identity-stable scene sync (`sceneWallTypes.ts: sourceSlugline, parked, syncReport`), and it is an optional feature.
6. **`ProjectHubWorkspace` is one ~18,000-line component** (`:4804-22815`, 177 `useState`, 156 imports) hosting 11 phases (Script, World, Concept=Casting/Character Studio, Storyboard, Director, Scene Wall, Filming, Review, Marketing, Publishing, Team). This is where most of the user's candidate list actually lives; it is also the performance and maintainability ceiling.
7. **Undo/redo covers only 4 arrays** (timeline, references, shots, media; `App.tsx:1014-1083`, `appHistoryDomain.ts:3`), in memory, limit 100 (`historyState.ts:27`). Story Bible, Scene Wall, World, Review, Node graph, Set Design edits are not undoable.
8. **Editor UI is English-only** (`useTranslation` used only by `src/landing/LandingPage.tsx`; de/en/fr dictionaries serve the marketing site), **no command palette**, only 8 shortcut actions (`types.ts:1938-1946`), **no list virtualization** (no react-window/virtuoso; `loading="lazy"` in 18 places, one IntersectionObserver card).
9. **Custom strengths to preserve**: atomic project.json + backup + read-only recovery (`electron/project-file-recovery.js`), inline-picture scan, autosave/crash-recover, Scene Wall sync, Creative DNA and Film Look override chain, package import with preview, Studio Tools registry, Task Center, app dialogs, Script Generator (separate IDB store with approvals).
10. **Upstream-new, not ported**: `PREVIS` 3D Previs workspace (468 + `src/previs/*` ~1,150 lines), clip enable/disable (`D`), Photo Copilot/Shot Matcher (12 files), 3D compositing (6 files).

## 2. Workspace inventory

Navigation is declared in `src/config/workspaceNav.ts` (6 groups, 40 base items + 3 Studio Tools) and rendered by `AppSidebar.tsx`; visibility by UI mode (`uiModes.ts`: Simple 20, Standard 38, Pro 40 ids + studio tools). The `Workspace` union (`types.ts:5-48`) has 42 base ids + 3 studio ids; `OUTFIT` and `SCENE_WALL` are in the type but not in the nav. The page switch is `App.tsx:9563-10085` (all workspaces statically imported at `App.tsx:99-154`; only Studio Tools are `React.lazy`, `StudioToolHost.tsx:10-17`).

Origin legend: MB = existed at merge-base; "diff" = diff lines vs MB blob. UPSTREAM_INHERITED means present at MB and diff < ~15% of size; SHARED_MODIFICATION means present and materially changed; CUSTOM_ADDED = absent at MB and at upstream v3.4.0.

### 2.1 Navigation workspaces

| Id (group) | Name / purpose | LOC | Data dependencies | Origin | Status | Ev |
|---|---|---|---|---|---|---|
| DASHBOARD (Project) | Overview, recent projects, phase status (`DashboardWorkspace.tsx`) | 370 | recentProjects (localStorage), shotPrompts, references, timeline count | CUSTOM_ADDED | IMPLEMENTED_UNTESTED | E3 |
| PROJECTS | Table of projects, group/subgroup, rename/delete, autonomous batch (`ProjectsTableView.tsx`) | 625 | `recent_projects_v1` localStorage (`App.tsx:2727`), `trashFolder` IPC | CUSTOM_ADDED | IMPLEMENTED_UNTESTED; no duplicate/archive | E3 |
| PROJECT ("Project work" = Project Hub) | Script to filming pipeline, 11 phases (`ProjectHubWorkspace.tsx`) | 22,815 | storyBible, references, shotPrompts, sceneWall, review (App state) | SHARED_MODIFICATION (diffVsMB 5,380) | PARTIAL (works; monolith) | E3 |
| MICRODRAMA | 9:16 series pipeline | 844 | storyBible.productionFormat | SHARED_MODIFICATION (241) | UNVERIFIED (not traced) | E2 |
| ASSET_LIBRARY (Library) | Reusable media and packs | 639 | `useLibraryAssets`, assetPacks | UPSTREAM_INHERITED (13) | UNVERIFIED | E2 |
| MOODBOARD | Categorised moodboard, 14 categories + notes (APP-022) | 1,288 | `storyBible.categorizedMoodboard` | UPSTREAM_INHERITED (45) | IMPLEMENTED_UNTESTED | E2 |
| BRAND_KIT | Channel logos stamped on video | 261 | electron `brand-kits.js` (app level, not in project) | CUSTOM_ADDED | IMPLEMENTED_UNTESTED | E3 |
| NOTEBOOKLM ("Research") | 3 tabs: internal research (Brave), knowledge graph, NotebookLM MCP | 81 + panels (626+376+KG) | `storyBible.researchReports/Sources` | UPSTREAM_INHERITED (16) | PARTIAL (NotebookLM needs external MCP, `NotebookLMPanel.tsx:52`) | E2 |
| TEAM | Presence, chat, meetings, sync; **inline in App.tsx:9605-9650** | ~45 inline | collaboration, Yjs/Supabase | SHARED_MODIFICATION | UNVERIFIED (types rich, runtime not exercised) | E2 |
| PLUGINS | Packs, LUTs, host plugins | 384 | `pluginService` | SHARED_MODIFICATION (83) | UNVERIFIED | E2 |
| GUIDE | How packages are written/imported, what is new | 237 | `guideSource.ts` | CUSTOM_ADDED | IMPLEMENTED_UNTESTED | E2 |
| LOCAL_AI | Open-weights models and LLMs on the machine | 559 | electron `local-*.js` | SHARED_MODIFICATION (72) | UNVERIFIED (other domain) | E2 |
| SCRIPT_GEN_RUNS / WIZARD / LIBRARY / SETTINGS | Script Generator: runs, 7-step wizard, library, settings | 136 / 306 / 63 / 133 (+ ~4,500 in folder) | IndexedDB `ai-video-script-generator` v3 (`idbBackend.ts:6`) | CUSTOM_ADDED | VERIFIED_COMPLETE per tracker for core (E1/E4); not re-audited here | E4 exists |
| SCRIPTFLOW | Script to scenes, prompts, clips in one pass | 641 | `scriptFlow.ts` | CUSTOM_ADDED | UNVERIFIED | E2 |
| BULK_QUEUE | Many prompts to many videos/images | 316 | `bulkQueue.ts` (343), `useBatchRun` (304), batch checkpoint | CUSTOM_ADDED | IMPLEMENTED_UNTESTED | E3 |
| IMPORT (Media) | Import browser, bins (`media-pro/`, 2,166 LOC) | 16 wrapper | mediaItems | UPSTREAM_INHERITED (0) | UNVERIFIED | E2 |
| DESIGN | Title cards, social assets canvas | 910 | `designCanvas` | SHARED_MODIFICATION (118) | UNVERIFIED | E2 |
| IMAGE_GEN (Images) | Image generation, 20+ models | 5,552 | model registry, usage ledger | SHARED_MODIFICATION (626) | UNVERIFIED here (other domain) | E2 |
| VIDEO_GEN (Video) | Video generation | 2,904 | same | SHARED_MODIFICATION (565) | UNVERIFIED here | E2 |
| NODES | Node Space graph pipelines | 4,451 | `nodeGraph` (saved), jobs | SHARED_MODIFICATION (971) | UNVERIFIED here | E2 |
| SET_DESIGN | 3D set, props, cameras (`set-pro/` 2,405 + `setdesign/` 3,550) | 3,270 | `setDesign` | SHARED_MODIFICATION (246) | UNVERIFIED | E2 |
| SCENE_MAP | 2D floor plan, blocking, camera plan; 3D view component | 867 (+479 3D) | `storyBible.sceneMap`, `shotdesigner/` 4,337 | UPSTREAM_INHERITED (6) | UNVERIFIED | E2 |
| WORLD_GEN | World Labs worlds | 570 | `worldGen` | SHARED_MODIFICATION (94) | UNVERIFIED (needs key) | E2 |
| AVATAR | Characters/presenters | 741 | `avatars` | SHARED_MODIFICATION (207) | UNVERIFIED | E2 |
| VOICE | TTS, voice studio | 1,917 | voice stores (IDB `voiceLineStoreIdb`) | CUSTOM_ADDED | UNVERIFIED (APP-054/135 partially blocked) | E2 |
| SOUND | Music/SFX; `sound-pro/` 6,033 LOC | 234 | `moduleExtras.soundMix` | UPSTREAM_INHERITED (20) | UNVERIFIED | E2 |
| EDIT ("Timeline") | Pro editor; `edit-pro/` 4,542 LOC | 2,499 | timelineClips/Tracks | SHARED_MODIFICATION (98) | UNVERIFIED | E2 |
| PHOTO | Photo editor; `photo-pro/` 3,607 LOC | 2,835 (upstream 3,233) | media | SHARED_MODIFICATION (586); upstream-new work not ported | UNVERIFIED | E2 |
| UPSCALE | `upscale-pro/` 2,920 LOC | 802 | media | SHARED_MODIFICATION (100) | UNVERIFIED | E2 |
| COMPOSITING | Fusion/Nuke/AE views; `fusion-*` 9,833 LOC total | 1,736 | `moduleExtras` compositions | SHARED_MODIFICATION (143) | UNVERIFIED | E2 |
| TRIM | `cut-pro/` 2,437 LOC | 716 | timeline | SHARED_MODIFICATION (110) | UNVERIFIED | E2 |
| POST ("Color") | `GradingWorkspace.tsx` 146 wrapper over `color-pro/` 3,118 | 146 | clip filters, LUTs | UPSTREAM_INHERITED (7) | UNVERIFIED | E2 |
| ANALYSIS | Neurocinematics, prompt tools (`analysisTools/` 1,949) | 1,089 | video files | SHARED_MODIFICATION (412) | UNVERIFIED | E2 |
| AI_ASSISTANT | Production copilot; `AIAssistant.tsx` 1,319 + Studio Agent runtime (`useStudioAgentRuntime.ts` 667) | inline `App.tsx:9907` | project state, MCP | SHARED_MODIFICATION | UNVERIFIED | E2 |
| REVIEW ("Director") | Approve/annotate; role-gated (`isDirector`) | 746 | `reviewData` | UPSTREAM_INHERITED (86) | IMPLEMENTED_UNTESTED | E3 |
| REQUESTS | Change requests (role-gated inverse) | 126 | `reviewData.changeRequests` | UPSTREAM_INHERITED (28) | IMPLEMENTED_UNTESTED | E2 |
| EXPORT | `export-pro/` 2,927; interchange (FCPXML/OTIO) | 619 | timeline, settings | SHARED_MODIFICATION (115) | UNVERIFIED (tests exist) | E4 exists |

### 2.2 Hidden, vestigial and registered tools

| Id | Finding | Evidence |
|---|---|---|
| OUTFIT | Component exists (354 LOC), `case 'OUTFIT'` at `App.tsx:9651`, reachable only via startup preference (`App.tsx:2854`); not in nav. Wardrobe lives in Hub Concept > Characters > Outfits. DUPLICATE-ish. | E3 |
| SCENE_WALL | In `Workspace` type and mode lists, but there is NO `case` in the switch; falls to `default` and shows the "Script Workspace: use the Project tab" placeholder (`App.tsx:10084`, `ScriptWorkspace.tsx`). Scene Wall is only a Hub phase (`ProjectHubWorkspace.tsx:1058`). DEPRECATED id. | E3 |
| SCRIPT (ScriptWorkspace.tsx) | 14-line placeholder; reachable only as the unknown-workspace fallback. PLACEHOLDER. | E2 |
| REEL_MAKER, PROMO_TEMPLATES, EXPLAINER_VIDEOS | Studio Tools registry (`studioToolsRegistry.ts:62-90`), lazy + boundary (`StudioToolHost.tsx`); code in `src/reel` 3,478, `promo` 1,187, `explainer` 2,150 LOC; absent upstream. CUSTOM_ADDED, E4 exists (`studioToolsRegistry.test.ts` ran: pass). Reel/Explainer partly blocked by keys (APP-167, APP-293). | E3/E4 |
| Root `/workspaces`, `/components`, `/hooks`, `/services`, `/utils`, `/constants.tsx`, `/index.tsx` | Legacy copies (8 workspace files 5,765 LOC; ~6,697 LOC in components/services/utils/hooks) not covered by `tsconfig.build.json` (`include: ["src"]`) and not imported from `src`. Also in upstream. Dead weight; confusing for contributors/agents. DUPLICATE/DEPRECATED. | E2 |

### 2.3 Hub phases (where the user's candidate list mostly lives)

`ALL_PHASES` (`ProjectHubWorkspace.tsx:1052-1064`): script, worldbuilding, concept, storyboard, director (tool), scene_wall (tool), filming, review, marketing, publishing, team (tool). Concept entity tabs: characters (base_ref, angles, outfits, ages), environments (base_ref, angles, time_of_day), props (base_ref, angles, state), branding, brand_kit (`:332-336`).

## 3. Candidate list mapping

| Candidate | Exists as | Verdict |
|---|---|---|
| Project Hub | PROJECT (Hub, 11 phases) | EXISTS (monolith) |
| Dashboard | DASHBOARD | EXISTS |
| Research | NOTEBOOKLM + Hub ProjectResearchPanel | EXISTS, PARTIAL |
| Story Bible | Hub Script/World phases editing `StoryBible` (`types.ts:1285`); `docs/BIBLE_TEMPLATE.md`; no standalone page | EXISTS inside Hub; no consolidated Bible view |
| Casting | Hub Concept > Characters; productionFormat "casting defaults" (`types.ts:1338`); Script Generator `shotCast.ts` | PARTIAL: no dedicated casting board (candidates, shortlist, approval) |
| Character Studio | Hub Concept (turnaround, expressions, poses, outfits, ages, relationships `types.ts:1358-1450`), AVATAR, OUTFIT | EXISTS (deep data model); split over 3 places |
| Storyboard | Hub phase; `shotdesigner/` PDF export | EXISTS |
| Scene Wall | Hub phase + `SceneWallWorkspace.tsx` 958 | EXISTS (optional toggle `sceneWallEnabled`, `App.tsx:1223`) |
| Moodboard | MOODBOARD | EXISTS |
| Scene Map/3D | SCENE_MAP (2D), `SceneMap3DView.tsx` 479, SET_DESIGN (3D) | EXISTS; upstream PREVIS (script to 3D animatic) MISSING |
| Set Design | SET_DESIGN | EXISTS |
| Image / Video Generation | IMAGE_GEN, VIDEO_GEN | EXISTS |
| Filming | Hub phase | EXISTS |
| Audio | SOUND, VOICE | EXISTS |
| Node Space | NODES | EXISTS |
| Prompt Studio | No dedicated workspace; prompts edited per shot/reference in Hub and in Images/Video; `PromptPreview.tsx`; analysis "Image to prompt" | MISSING (as a cross-asset prompt library/versioning page) |
| Libraries | ASSET_LIBRARY, SCRIPT_GEN_LIBRARY, Brand Kit, look library; no unified library | PARTIAL, fragmented (3 "library" concepts) |
| Media/Asset library | IMPORT (media-pro) + ASSET_LIBRARY + MediaBin | EXISTS (duplicated surfaces) |
| Bulk Queue | BULK_QUEUE | EXISTS |
| Continuity/Review | Hub review phase, REVIEW, REQUESTS, ANALYSIS; `Shot.continuityReview` | EXISTS, no per-shot approval state |
| Cut / Edit / Fusion / Color / Fairlight / Deliver | TRIM(cut-pro), EDIT(edit-pro), COMPOSITING(fusion-*), POST(color-pro), SOUND(sound-pro), EXPORT(export-pro) | EXISTS as 6 pages named after Resolve; "Fairlight" = SOUND |
| Local AI | LOCAL_AI | EXISTS |
| Assistant / Studio Agent | AI_ASSISTANT, StudioAgentStrip, `studioAgentTaskService` | EXISTS |
| Plugins | PLUGINS | EXISTS |
| Team | TEAM (inline) | EXISTS, UNVERIFIED |
| Settings / Model config | Modal-only: `ApiKeyModal` 1,009, `OptionsModal`, `ModelsPanel`; no page | PARTIAL (no Settings workspace; model routing in `smartModelRouter` + registry) |

Additional workspaces found beyond the list: Dashboard, Projects table, Microdrama, Brand Kit, Guide, ScriptFlow, Voice, Photo, Upscale, Design, Analysis, Script Generator x4, Reel Maker, Promo Templates, Explainer Videos, Outfit (hidden).

## 4. Shell, navigation and cross-cutting UI

| Area | Finding | Evidence |
|---|---|---|
| Sidebar | `AppSidebar.tsx` 122 lines, identical to upstream (diff 0); `aria-label`, `aria-current`, collapse. | `AppSidebar.tsx:40-66` |
| Command palette | None. Only 8 configurable shortcuts: pricing, settings, design system, about, project/edit/review/requests (`utils/shortcuts.ts:12-31`, mod+1..4). Editor-page keys (Ctrl+K split etc.) are hard-coded in `App.tsx:6553+`, `EditWorkspace.tsx:482`. | MISSING |
| Keyboard shortcut UI | Storage key `ui_shortcuts_v1` (`App.tsx:782`); editing UI only in settings dialogs; no cheat-sheet except Edit page. | E2 |
| i18n | `src/i18n` (en/de/fr, 228 lines each, parity test) used only by landing pages; editor strings hard-coded English. German-only strings also leak from upstream Previs. | `grep useTranslation` = `LandingPage.tsx` only |
| Themes | Two real themes (dark/light) via `document.body.dataset.theme` (`App.tsx:2830`); legacy ids `fantasy|cyberpunk|studio|cinematic` still in `Theme` type (`types.ts:1936`) and collapse (`App.tsx:817-818`). Decision to keep own design system recorded (`future-improvements/39`). | E2 |
| Accessibility | 1,457 aria/role attributes in 188 of 288 tsx files; 52 `focus-visible` rules; only 5 `prefers-reduced-motion` hits; no skip-link; dialogs use `role=alertdialog`+`aria-modal` (`AppDialogHost.tsx:107`) but I did not verify focus trap (3 "focus" mentions). Canvas editors (Timeline, Scene Map, Nodes) are pointer-first. | E2 |
| Panels | Dock/resize exists only in pro editors (`edit-pro/ProDock.tsx`, `photo-pro/panels.tsx`, `MediaBin`, `EditorPageShell`); layout persisted for edit-pro (`proLayout.ts:474`). Hub and generation pages have fixed layouts. | E2 |
| Undo/redo | 4 domains, last-domain heuristic, Ctrl+Z/Y at window level (`App.tsx:6525-6551`), `appHistoryDomain.ts` (identical to upstream). History is in memory, lost on reload; the AI agent apply has a dedicated undo (`App.tsx:6140`). | E3, E4 run |
| Notifications | `appDialogs.ts` (CUSTOM_ADDED, 150-line host): toasts max 4 (`MAX_VISIBLE_NOTICES`, `:41`), tone inferred by regex on message text (`:60-64`), dedupe, async `confirmAction` with native fallback. No notification history. | E3, E4 run |
| Activity center | `ActivityCenter.tsx` + `taskCenter.ts` (266; MB 158): running/finished tasks, progress estimate, persisted with `interrupted` state, cancel, origin label. Header badge mixes tasks, agent approval and presence (`App.tsx:10103-10125`). | E3, E4 run |
| Onboarding | `OnboardingModal.tsx` 642 (MB 495, diff 231). | E2 |
| Error handling | See finding A-001. `StudioToolHost` and `CompShell` show good "could not open / Try again" boundaries and are the pattern to reuse. | E3 |

## 5. Project data architecture

### 5.1 What a "project" is

There is no `Project` type. A project is a FOLDER containing `project.json` (+ `project.backup.json`, `media/...`). Structure is the `ProjectFile` type (`projectService.ts:136-163`): `version, name, savedAt, storyBible, collaboration, sync, references, avatars, mediaItems, timelineClips, timelineTracks, sequenceMarkers, moduleExtras, waveformCache, projectHub{shotPrompts}, reviewData, namingTemplates, usageLedger, costSettings, nodeGraph, designCanvas, setDesign, sceneMap, sceneWall, worldGen`. Shots live under `projectHub.shotPrompts`. The registry of projects is `localStorage['recent_projects_v1']` (`App.tsx:2727`), not a scan of a root folder.

Persistence path (E3, traced): React state in `App.tsx` (`useHistoryState` for 4 arrays, `useState` for the rest; 91 `useState`) -> `saveProjectAt`/`runAutoSave` (`App.tsx:3776`, `3984-4112`) -> `saveProjectToFolder` (`projectService.ts:774`) fetches each blob/file URL, writes assets to relative paths (naming templates `applyNamingTemplate`), builds `ProjectFile` (`:1468`) -> IPC `project:save` (`electron/main.js:417`) -> `writeProjectJsonAtomic` (`project-file-recovery.js:90`): tmp write via worker thread, re-parse validation, previous primary copied to `project.backup.json`, rename. Load: `project:load` (`main.js:431`) -> `loadProjectJsonWithRecovery` (`:126`) falls back to backup read-only until explicit save -> `loadProjectFromFolder` (`projectService.ts:1506`) rebuilds `file://` URLs from relative paths.

### 5.2 Persistence and safety features (status)

| Feature | Status | Origin | Evidence |
|---|---|---|---|
| Atomic write + validate + 1 backup generation | VERIFIED_COMPLETE for what it does (8 tests run, pass); only ONE backup generation | CUSTOM_ADDED (absent upstream) | `project-file-recovery.js`, E4 run |
| Autosave (debounce 3 s-180 s, min interval 15 s-15 min, default 60 s) + crash recovery prompt | IMPLEMENTED_UNTESTED (APP-035 live-checked) | SHARED_MODIFICATION | `App.tsx:751-780, 2954-3000` |
| Save-before-switch, repair damaged primary flow | IMPLEMENTED | CUSTOM_ENHANCED | `App.tsx:3363-3372, 3792-3800` |
| Inline-picture detector warns when base64 is embedded in project.json | IMPLEMENTED_UNTESTED | CUSTOM_ADDED | `projectService.ts:1497` (`projectInlineData.ts`) |
| Relative asset paths (folder is relocatable) | VERIFIED by reading `toFileUrl` (`:578`) and `buildMediaPath` | UPSTREAM_INHERITED | E3 |
| Save As | `asNew` path (`App.tsx:3776-3860`): re-writes current in-memory project to a new folder | CUSTOM_ENHANCED | E3 |
| Duplicate from project list, templates, archive, export bundle | MISSING (Projects table has rename/delete/group only; "delete" = `trashFolder`) | n/a | `ProjectsTableView.tsx` grep |
| Schema version + migration | MISSING (`version: 2` write-only) | UPSTREAM_INHERITED (upstream also v2) | `projectService.ts:1469` |
| Versioned snapshots / history of whole project | MISSING (script revisions `types.ts:1912` and Director snapshots `:2227` only) | n/a | E2 |
| Package import (script/bible/shots) with preview and merge | VERIFIED_COMPLETE per tests exist (`projectPackage.test.ts`), E4 exists not run | CUSTOM_ADDED (absent at MB) | `projectPackage.ts` 991 LOC |
| Field coverage guard for Script Generator | VERIFIED: TS `Record<keyof ShotPrompt, Entry>` fails the build on new fields | CUSTOM_ADDED | `src/scriptgen/fieldGuide.ts:32` |

### 5.3 Hierarchy support (Production > Project > Season > Episode > Chapter > Sequence > Scene > Beat > Shot > Take > Clip > Frame)

| Level | In types? | Where | Notes |
|---|---|---|---|
| Production / Franchise | No | `RecentProject.projectGroup/projectSubgroup` (`types.ts:1776-1783`; `StoryBible.projectGroup`) | 2-level label only, no entity |
| Project | Implicit (folder) | `ProjectFile` | no `Project` id/uuid, no created date |
| Season / Episode | No | Microdrama is a project format (`productionFormats.ts:71`), not a level | series = many folders |
| Chapter / Reel | Partial | `SceneWallReel` (`types.ts:2283`), package `reels` (`projectPackage.ts`) | only inside optional Scene Wall |
| Sequence | No | Timeline has tracks/clips only | |
| Scene | Partial | `ShotPrompt.sceneNumber/sceneShotNumber/sceneSlugline` (`:1663-1666`), `SceneWallSceneCard` (`:2303`), `SceneMapScene` (`:2257`), `CreativeDNASceneOverride` | scene is a number, not an entity; 3 divergent scene concepts |
| Beat | Text only | `StoryBible.plotBeats: string` (`:1291`); Script Generator `beatChecks.ts`, `beatsPanel.ts` | not linked to shots |
| Shot | Yes | `ShotPrompt` (`:1660-1773`, ~110 fields) | id = integer `shot` |
| Take | Versions, not entity | `imageVersions[]/selectedVersionIndex`, `videoVersions[]/selectedVideoIndex` (`:1678-1682, 1688-1689`) | string URL arrays; no per-take prompt, seed, model, cost, approval, notes |
| Clip | Yes | `TimelineClip` (`:442`) `mediaId`, `sourceIn/Out` | not linked to shot/take except id-string regex |
| Frame | Partial | `startFrameUrl/endFrameUrl/sketchUrl`, Burst Frame | |

Pragmatic recommendation (no over-engineering): keep the folder-as-project; add (a) stable string ids `shotId`, `sceneId` alongside the numeric `shot`/`sceneNumber` (backward compatible, generated on load if missing); (b) a light `scenes: Scene[]` table `{id, number, slugline, beatIds?, status, reelId?}` that Scene Wall, Scene Map and Creative DNA overrides key on; (c) `Take` as a small record per shot `{id, kind:'image'|'video', path, prompt, model, seed, createdAt, status:'candidate'|'selected'|'rejected', note}` migrated from the two version arrays; (d) `status` on Shot/Scene (draft, ready, approved, changes) rolled up to Dashboard; (e) optional `episode` label and `seriesId` on the project folder (Production > Project grouping stays a registry feature) instead of a Season/Episode tree. Do NOT build Sequence/Frame entities now.

### 5.4 Inheritance and overrides (global to scene to shot)

Exists, per-feature, not generic: Film Look `resolveShotFilmLook` (project -> shot `filmLookOverride`, `shotFilmLook.ts:36`); Creative DNA project -> `creativeDNASceneOverrides` -> shot `creativeDNAOverride` (`creativeDnaService.ts:173`, `types.ts:1651-1659`); `voiceSource` project -> shot (`types.ts:1301, 1727`); director persona project -> shot (`directorPersonaOverride`). Others (aspect ratio, model choice, negative prompts) are per-call UI state, not saved scopes. Status: PARTIAL, strong foundation (CUSTOM_ADDED/ENHANCED).

### 5.5 Approval, take management, references, dependencies

- Approval: `ReviewSet.status` and `ReviewDecision` exist (`types.ts:1958-2000`) but attach to `ReviewVariant.assetPath`, not to `ShotPrompt`; `ShotPrompt` has no `status/approved` field (verified by reading `:1660-1773`). Dashboard cannot answer "how many shots are approved".
- Asset references: reference <-> shot joins use NAMES (`characters: string[]`, `environment: string|null`, `products: string[]`); `findReference` matches id OR name (`projectAgentTools.ts:144`); `contextReferences` stores a COPY (`name`, image path) per shot (`projectService.ts:1400-1415`), which can go stale when a reference picture is regenerated.
- Timeline <-> shot: regex on media id `video-shot-<n>-` (`roughCutReplace.ts:8`); `TimelineClip` has no shot field. Replace-on-reexport (APP-046/048) relies on it.
- Dependency tracking: none generic. Specific mitigations: `upsertShots` resets filming refinements when motion text changes (`projectAgentTools.ts:297-305`, APP-213); Scene Wall `syncReport` (`types.ts:2323`); `summarizeProjectPackage` counts new/updated shots and `overwrites` (`projectPackage.ts:735-770`). Not present: "this prompt changed after the picture was generated" markers (no `promptHash`/`generatedFromPrompt`), reverse index (which shots use character X), impact preview for script edits.

Answer to "can a script edit identify and update only affected scenes/shots/prompts/assets/clips?": Partially for scenes (Scene Wall slugline identity) and for package re-import (merge by shot number keeps pictures), but NO for assets and clips; edited prompts leave old images/clips unmarked.

### 5.6 Virtualization, load and empty states

- No windowing library in `package.json`; storyboard/filming/review lists render all shots (scene filter `hubSceneNumber`, `ProjectHubWorkspace.tsx:4939`, is the only scaling aid). One IntersectionObserver-based lazy card (`media-pro/MediaCard.tsx:47`). 18 `loading="lazy"`.
- Whole-project JSON stringify/parse moved to a worker (`json-worker-pool.js`) for large projects (from `docs/bug-report-2026-11-13-veo-studio-session.md`), good. But each save re-serialises everything (`JSON.stringify(value, null, 2)` pretty-printed fallback `project-file-recovery.js:36`).
- Bundle: all 40 workspaces plus Hub statically imported into one app chunk (`App.tsx:99-154`); `vite.config.ts` has no `manualChunks`. Only Studio Tools are lazy.
- Empty/loading/error states: present in places (`DashboardWorkspace` empty text, Team empty text `App.tsx:9630`, `StudioToolHost` boundary), not systematic; I did not audit each page.

## 6. Defects and risks (confirmed) summary

See `data/findings_A.json` ids A-001 to A-037. Highest priority:

| Id | Title | P |
|---|---|---|
| A-001 | Global fatal overlay on unhandled rejection; no error boundaries around workspaces | P0 |
| A-002 | Reference rename does not update shots (name join) | P0 |
| A-003 | Unknown top-level project keys dropped on save; no version gate | P0 |
| A-004 | Shots keyed by integer; timeline link via media-id regex | P1 |
| A-005 | Only one backup generation, no snapshots | P1 |
| A-006 | No stale-output tracking after script/prompt edits | P1 |
| A-007 | ProjectHub 18k-line single component | P1 |

## 7. Preserve list (do not overwrite)

| Item | Origin | Path |
|---|---|---|
| Atomic save, backup, read-only recovery, worker JSON | CUSTOM_ADDED | `electron/project-file-recovery.js`, `json-worker-pool.js`, `json-validate.js`, `project-asset-writer.js` (+ tests) |
| Project save/load, inline-data guard, naming templates, asset de-dup | CUSTOM_ENHANCED (diffVsMB 440) | `src/services/projectService.ts`, `projectInlineData.ts` |
| Autosave settings, crash recovery, save-before-switch, Save As | CUSTOM_ENHANCED | `src/App.tsx:751-780, 2954-3000, 3363-3372, 3776-4112` |
| Package import with preview and merge-by-name | CUSTOM_ADDED | `src/services/projectPackage.ts`, `projectAgentTools.ts` |
| Field guide build guard | CUSTOM_ADDED | `src/scriptgen/fieldGuide.ts` |
| Script Generator (store, runs, approvals, backup) | CUSTOM_ADDED | `src/scriptgen/*`, `src/workspaces/script-generator/*` |
| Scene Wall identity sync (parked, sourceSlugline, syncReport) | CUSTOM_ENHANCED (diff 168 on types) | `src/data/sceneWallTypes.ts`, `SceneWallWorkspace.tsx` |
| Film Look override chain, Creative DNA | CUSTOM_ADDED / UPSTREAM_INHERITED | `src/services/shotFilmLook.ts`, `filmLook*.ts`, `creativeDnaService.ts` |
| Studio Tools registry and host | CUSTOM_ADDED | `src/workspaces/studioToolsRegistry.ts(+test)`, `StudioToolHost.tsx` |
| Reel, Promo, Explainer, analysis tools | CUSTOM_ADDED | `src/reel`, `src/promo`, `src/explainer`, `src/analysisTools` |
| App dialogs / notices, Task Center, Activity Center | CUSTOM_ADDED / CUSTOM_ENHANCED | `src/services/appDialogs.ts`, `taskCenter.ts`, `ActivityCenter.tsx`, `useTaskCenter.ts` |
| Dashboard, Projects table, Brand Kit, Bulk Queue, Voice Studio, ScriptFlow, Guide | CUSTOM_ADDED | `src/workspaces/{Dashboard,ProjectsTableView,BrandKit,BulkQueue,VoiceStudio,ScriptFlow,Guide}*.tsx` |
| UI modes (Simple/Standard/Pro) | CUSTOM_ENHANCED (diff 37) | `src/config/uiModes.ts`, `workspaceNav.ts` |
| Shot screen-order helpers | UPSTREAM_INHERITED/CUSTOM | `src/utils/shotOrder.ts` |
| Tracker and field-guide process | CUSTOM_ADDED | `tracker/`, `CLAUDE.md` |

## 8. Upstream items relevant to this domain (selective port candidates)

| Item | Upstream evidence | Our state | Note |
|---|---|---|---|
| PREVIS workspace + `src/previs/*` + `previs_*` MCP tools | commit `096000a`; `PrevisWorkspace.tsx` 468 | absent | Adds `previs` top-level key; port WITH A-003 fix (else dropped on save). UI strings are German-only. |
| Clip enable/disable (`D`) | `edit-pro/clipEnable.ts` | absent | small, conflict-prone with our speed-ramp/mixdown |
| Photo Copilot, Shot Matcher, selection ops, inpaint models | `photo-pro` +12 files | absent; our PhotoWorkspace 2,835 vs upstream 3,233 | other domain |
| 3D compositing + depth | `fusion-shared` +6, `fusion-pro/Depth3dStatus.tsx` | absent | other domain |

## 9. Unknowns / not inspected

- I did not launch Electron or any workspace (no E5). All "IMPLEMENTED_UNTESTED"/"UNVERIFIED" statuses are from reading code.
- I did not read the bodies of: ImageGeneration, VideoGeneration, Node, SetDesign, Photo, Compositing, Edit, Sound, Voice, Upscale, Trim, Analysis, Microdrama, World, Avatar workspaces or the `*-pro` folders beyond LOC, origin and wiring (other specialists own them). Their rows are E2 at most.
- Hub phases were inspected only by phase list, type declarations and the few handlers cited (rename, reference update, scene filter); Storyboard/Filming/Marketing/Publishing logic not traced.
- Team/collaboration (Yjs, Supabase, cloud sync, `collaborativeProjectService.ts` 511, `cloudSyncService.ts` 501) not traced beyond types.
- Did not verify focus trapping, tab order, screen-reader labelling, contrast, or reduced-motion coverage per page.
- Did not measure performance with a large project; virtualization finding is from absence of libraries/patterns (grep), confidence medium.
- Did not read `docs/` guides, `DESIGN.md`, CSS in depth; theme count from code only.
- Origin of the `*-pro` folders and `src/i18n` rests on upstream v3.4.0 plus merge-base blob existence; commit-level attribution is impossible in our shallow clone (231 commits).
- Did not run the full `npm test` suite (494 test files); only the 9 files named in section 0.
- Script Generator internals (store, wizard) are covered by the tracker and by other domains; only its storage/versioning and nav entries were checked.

## 10. Findings index (full detail in `data/findings_A.json`)

| Id | Type | Pri | Eff | Status | Ev | Action | Title |
|---|---|---|---|---|---|---|---|
| A-001 | confirmed | P0 | M | BROKEN | E3 | FIX | Unhandled rejection or window error replaces the whole app with a stack-trace overlay; no error boundary around workspaces |
| A-002 | confirmed | P0 | M | BROKEN | E3 | FIX | Renaming a character/environment/prop does not update the shots that reference it (name-based join) |
| A-003 | confirmed | P0 | M | PARTIAL | E3 | FIX | Project file has no schema version gate or migration; saver whitelists top-level keys so unknown keys are dropped |
| A-004 | confirmed | P1 | L | LIMITED | E3 | REFACTOR | Shot identity is a plain integer used as file name, join key and (by string regex) the link to timeline clips |
| A-005 | confirmed | P1 | M | LIMITED | E4 | EXTEND | Only one backup generation (project.backup.json) and no restorable project history |
| A-006 | confirmed | P1 | L | MISSING | E3 | ADD | No stale-output tracking: editing a script, prompt or reference leaves generated pictures and clips unmarked |
| A-007 | confirmed | P1 | XL | LIMITED | E2 | REFACTOR | ProjectHubWorkspace is a single ~18,000-line component (177 useState, 156 imports) hosting 11 phases |
| A-008 | opportunity | P4 | L | MISSING | E2 | ADD | No list virtualization for shots, media, references or projects |
| A-009 | confirmed | P2 | M | PARTIAL | E4 | EXTEND | Undo/redo covers only timeline, references, shots and media; no undo for Story Bible, Scene Wall, World, Review, Node, Set Design, and history is memory-only |
| A-010 | opportunity | P2 | M | MISSING | E2 | ADD | Approval state is not on shots or scenes; Review approvals attach to variants only |
| A-011 | opportunity | P2 | L | LIMITED | E3 | REDESIGN | Take management is two parallel URL arrays (imageVersions, videoVersions) with no per-take metadata |
| A-012 | opportunity | P2 | L | PARTIAL | E3 | CONSOLIDATE | Scene is only an optional integer; three divergent scene concepts (Scene Wall card, Scene Map scene, DNA override) |
| A-013 | opportunity | P2 | L | MISSING | E2 | ADD | Hierarchy above shot is missing: no Season, Episode, Sequence, Beat entities; series are many folders |
| A-014 | opportunity | P2 | M | MISSING | E2 | ADD | Project duplication from the list, templates, archive and portable export are missing |
| A-015 | opportunity | P2 | M | LIMITED | E2 | IMPROVE | Project registry and UI preferences live only in localStorage |
| A-016 | opportunity | P5 | L | LIMITED | E3 | DEFER | Editor UI is English-only; i18n dictionaries serve only the marketing pages |
| A-017 | opportunity | P2 | M | MISSING | E2 | ADD | No command palette and only 8 configurable shortcuts; editor-page shortcuts are hard-coded |
| A-018 | opportunity | P3 | L | PARTIAL | E2 | IMPROVE | Accessibility is partial: no skip link, few reduced-motion rules, unverified focus trapping, pointer-first canvases |
| A-019 | opportunity | P3 | S | LIMITED | E4 | IMPROVE | Notifications have no history and tone is guessed from message text |
| A-020 | opportunity | P3 | S | IMPLEMENTED_UNTESTED | E4 | KEEP | Activity Center and Task Center are solid but header status mixes tasks, agent approval and presence |
| A-021 | confirmed | P3 | S | PLACEHOLDER | E3 | DEPRECATE | Dead and vestigial workspace ids: SCENE_WALL shows the 'Script Workspace' placeholder, OUTFIT is hidden, SCRIPT is a placeholder |
| A-022 | confirmed | P3 | S | DUPLICATE | E2 | DEPRECATE | Legacy duplicate source tree at repo root (workspaces/, components/, hooks/, services/, utils/, index.tsx) outside the build |
| A-023 | opportunity | P3 | M | LIMITED | E2 | IMPROVE | All workspaces are statically bundled into one app chunk; only Studio Tools are lazy |
| A-024 | opportunity | P2 | M | PARTIAL | E2 | CONSOLIDATE | Settings and model configuration are modal-only; no Settings workspace |
| A-025 | opportunity | P3 | L | MISSING | E2 | ADD | Prompt Studio (cross-asset prompt library, versions, diff, A/B) is missing |
| A-026 | opportunity | P2 | M | PARTIAL | E2 | ADD | Casting has no dedicated surface (candidate shortlist, approval, voice and look lock in one board) |
| A-027 | opportunity | P3 | M | DUPLICATE | E2 | CONSOLIDATE | Character tooling is split across Hub Concept, AVATAR and a hidden OUTFIT page |
| A-028 | opportunity | P3 | L | MISSING | E2 | SELECTIVELY_PORT | Upstream 3D Previs workspace (storyboard to 3D animatic) is not present |
| A-029 | opportunity | P3 | M | MISSING | E2 | SELECTIVELY_PORT | Upstream Clip enable/disable (D), Photo Copilot/Shot Matcher and 3D compositing not ported |
| A-030 | opportunity | P3 | S | UNVERIFIED | E2 | FIX | Team workspace is rendered inline in App.tsx and its runtime is unverified |
| A-031 | confirmed | P2 | XL | LIMITED | E2 | REFACTOR | App.tsx is a 10,542-line shell holding 91 useState and all project state |
| A-032 | opportunity | P3 | M | IMPLEMENTED_UNTESTED | E4 | IMPROVE | Script Generator data lives in a separate IndexedDB with its own versioning and backup; link to project is a summary record |
| A-033 | opportunity | P3 | M | PARTIAL | E3 | EXTEND | Dashboard cannot show production progress by scene/episode or stale/approved counts |
| A-034 | opportunity | P3 | M | UNVERIFIED | E2 | IMPROVE | Empty, loading and error states are inconsistent across workspaces |
| A-035 | opportunity | P3 | S | IMPLEMENTED_UNTESTED | E3 | IMPROVE | Progressive disclosure via UI modes is good but fixed id lists drift from the nav |
| A-036 | opportunity | P2 | S | VERIFIED_COMPLETE | E4 | KEEP | Shot-to-timeline linkage and export replacement is custom, tested and should be preserved |
| A-037 | opportunity | P2 | S | VERIFIED_COMPLETE | E4 | KEEP | Field coverage guard and package importer define the project-work contract with the Script Generator |

Totals: 37 findings, 11 confirmed defects/limits, 26 opportunities/preserve items. Suggested order: A-001, A-002, A-003 (P0, independent) then A-004 (shot/take/scene ids, one migration with A-003's version gate), then A-006, A-005, A-010, A-011, A-012; A-007/A-031 refactors can proceed phase by phase in parallel.
