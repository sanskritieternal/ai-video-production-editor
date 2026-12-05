# G. Upstream divergence and adoption register

Audit date 2026-12-04. Read-only. Our repo: branch claude/gifted-edison-347a1m, package version 3.2.208, custom/main = `1b46f14`. Upstream: LudwigKienle/ai-video-production-editor main = `fbfd0d5` (v3.4.0, 2026-12-02). Everything below comes from git output in `/home/user/ludwigkienle/ai-video-production-editor` (scratch clone) or file reads; machine-readable twins are in `data/upstream_adoption_register.json`, `data/upstream_comparison.json`, `data/custom_protection_register.json`, `data/custom_vs_upstream_matrix.csv`.

Owner rules respected (docs/UPSTREAM_UPDATE_POLICY.md): our per-capability provider defaults, project/manual overrides and custom video endpoint are preserved; nothing is recommended as a whole merge; upstream items are candidates (Adopt/Adapt/Defer/Reject).

## 1. Divergence report

| Item | Value | Command |
|---|---|---|
| Merge-base | `a368af45b6cfd35e22bd3b5e101db198e1ac89a9`, 2026-10-28, PR #28 burst-frame-project-space, package 3.2.0 | `git merge-base custom/main origin/main` |
| Custom-only commits | 1404 (858 non-merge + 546 merge) | `git rev-list --count a368af4..custom/main` |
| Upstream-only commits | 31 (3 merges) | `git rev-list --count a368af4..origin/main` |
| Shortstat base->custom | 1930 files, +238,142 / -11,260 | `git diff --shortstat a368af4 custom/main` |
| Shortstat base->upstream | 143 files (70 added, 73 modified), +14,781 / -1,803 | `git diff --shortstat a368af4 origin/main` |
| Tree size | custom 2,788 files, upstream 1,398; custom-only 1,495, upstream-only 105 | `git ls-tree -r --name-only` + `comm` |
| Total history | custom 1,555 commits, upstream shallow clone 182 | `git rev-list --count` |

Divergence is lopsided: upstream moved 143 files (all 31 commits dated 2026-11-10 to 2026-12-02, merge-base 2026-10-28), custom moved 1,930 files in 1,404 commits. Custom contains none of the upstream directories `src/previs`, `src/playback`, `src/workspaces/imageGen`, `electron/playback-cache.js`, and none of the new upstream services (`byteplusService.ts`, `photoInpaintService.ts`, `falAudioService.ts`, `localAssetLibrary.ts`, `utils/characterSheet.ts`).

### 1.1 Top-level directory divergence (`git diff --dirstat=files,3 a368af4 <side>`)

| Custom (base->custom main) | Upstream (base->origin/main) |
|---|---|
| src/services 18.4%, src (root + misc) 18.0%, src/workspaces 10.0%, electron 8.4%, src/assets/styles/looks 6.9%, src/scriptgen 6.8%, future-improve 6.3%, qa-reports 4.5%, src/components 4.5%, scripts 4.4%, src/assets 3.9% | photo-pro 13.2%, mcp/modules 10.4%, src/workspaces 10.4%, services 9.7%, playback 8.3%, fusion-shared 8.3%, electron 6.2%, previs 5.5%, utils 5.5%, components 4.1%, edit-pro 4.1%, fusion-pro 4.1% |

Custom top-level paths absent upstream: `.claude`, `.mcp.json`, `AGENTS.md`, `CHANGELOG.md`, `CLAUDE.md`, `future-improve`, `future-improvements`, `mockups`, `postcss.config.cjs`, `qa-reports`, `resources`, `start-electron.bat`, `tailwind.config.cjs`, `tracker`. Custom-only `src` dirs: `analysisTools`, `captionStyles`, `explainer`, `promo`, `reel`, `scriptgen`; custom-only workspace dir: `src/workspaces/script-generator`. Custom-only files by directory (from `comm -23`): src/services 319, electron 148, src/assets/styles 135, future-improve 114, src/scriptgen 100, scripts 69, future-improvements 52, qa-reports 49, src/components 44, src/reel 36.

### 1.2 Version timeline

| Version | Commit | Date | Note |
|---|---|---|---|
| 3.2.0 | a368af4 | 2026-10-28 | merge-base |
| 3.3.0 | 5d6ae7b | 2026-12-02 | version bump only |
| 3.3.1 | 5708cc9 | 2026-12-02 | version bump only |
| 3.4.0 | fdcbd6c | 2026-12-02 | bumped inside Photo agent selection tools; upstream main fbfd0d5 |
| custom 3.2.208 | 1b46f14 | 2026-12-04 | own patch series (CHANGELOG has 206 `## [` sections), annotated tags per RELEASE_PROCESS.md |

Upstream shipped three versions in one day (2026-12-02); custom ships a patch per packaged build. Version numbers are not comparable and must never be imported (UP-025).

### 1.3 Upstream dependency delta

`git diff a368af4 origin/main -- package.json`: only (a) version 3.2.0 -> 3.4.0 and (b) added `onnxruntime-web ^1.31.1` (commit fcd4c88, Fusion depth). No removals, no upgrades. Custom added `sherpa-onnx-node 1.12.40`, `undici ^7.30.1`, ~80 script entries and its own repo URLs. `three ^0.166.1` is already on both sides, so 3D Previs needs no new package. License field `GPL-3.0-or-later` unchanged upstream.

### 1.4 Files touched by BOTH sides (conflict-risk set)

65 files changed on both sides since the merge-base (intersection of `git diff --name-only a368af4 origin/main` and `... custom/main`). The dry run below shows 33 of them conflict textually (81 hunks); the other 32 auto-merge cleanly but can still be wrong (policy rule 5: provider routing and defaults can change without a textual conflict).

| File | Upstream commits | Custom commits | Textual conflict (hunks) |
|---|---|---|---|
| `package.json` | 4 | 224 | yes (2) |
| `package-lock.json` | 4 | 174 | yes (4) |
| `src/workspaces/ProjectHubWorkspace.tsx` | 4 | 108 | yes (10) |
| `src/App.tsx` | 6 | 58 | yes (1) |
| `src/types.ts` | 3 | 57 | yes (1) |
| `src/services/projectAgentTools.ts` | 1 | 49 | yes (5) |
| `index.css` | 1 | 48 | no (auto-merge) |
| `electron/main.js` | 1 | 42 | no (auto-merge) |
| `electron/preload.js` | 1 | 36 | yes (1) |
| `src/electron.d.ts` | 1 | 34 | yes (1) |
| `src/services/projectAgentTools.test.ts` | 1 | 29 | yes (2) |
| `src/services/geminiService.ts` | 2 | 24 | yes (2) |
| `src/components/ApiKeyModal.tsx` | 1 | 19 | no (auto-merge) |
| `src/services/projectService.ts` | 1 | 15 | yes (1) |
| `electron/ffmpeg-handler.js` | 2 | 14 | no (auto-merge) |
| `src/config/workspaceNav.ts` | 1 | 13 | no (auto-merge) |
| `src/workspaces/ImageGenerationWorkspace.tsx` | 5 | 13 | yes (8) |
| `src/config/uiModes.ts` | 1 | 11 | no (auto-merge) |
| `src/workspaces/ExportWorkspace.tsx` | 1 | 9 | yes (1) |
| `src/components/PreviewPlayer.tsx` | 2 | 7 | yes (5) |
| `src/workspaces/VideoGenerationWorkspace.tsx` | 1 | 7 | no (auto-merge) |
| `src/services/elevenLabsService.ts` | 1 | 6 | no (auto-merge) |
(Top 22 by custom commit count; all 65 files with counts and hunks are in `data/upstream_comparison.json` under `conflict_risk_files.files`.)

Highest conflict weight: ProjectHubWorkspace.tsx (10 hunks; custom +3664/-1718), ImageGenerationWorkspace.tsx (8), PhotoWorkspace.tsx (8), soundMediaTools.ts (6), PreviewPlayer.tsx (5; upstream -1035 refactor), projectAgentTools.ts (5), package-lock.json (4).

### 1.5 Dry run (no merge performed)

`git merge-tree --write-tree --name-only custom/main origin/main` in the scratch upstream clone (writes objects only): exit code 1, result tree `615ea193a4c4aae6c3ce812f8637fd579411c165`, 33 conflicted files:

`electron/preload.js`, `electron/studio-mcp-server.js`, `package-lock.json`, `package.json`, `src/App.tsx`, `src/components/PreviewPlayer.tsx`, `src/components/Timeline.tsx`, `src/electron.d.ts`, `src/mcp/modules/fusionTools.test.ts`, `src/mcp/modules/photoAiTools.ts`, `src/mcp/modules/soundMediaTools.ts`, `src/services/falAiService.ts`, `src/services/geminiService.ts`, `src/services/projectAgentTools.test.ts`, `src/services/projectAgentTools.ts`, `src/services/projectService.ts`, `src/types.ts`, `src/workspaces/AvatarWorkspace.tsx`, `src/workspaces/EditWorkspace.tsx`, `src/workspaces/ExportWorkspace.tsx`, `src/workspaces/ImageGenerationWorkspace.tsx`, `src/workspaces/PhotoWorkspace.tsx`, `src/workspaces/ProjectHubWorkspace.tsx`, `src/workspaces/edit-pro/editShortcuts.ts`, `src/workspaces/edit-pro/playbackResolution.ts`, `src/workspaces/fusion-pro/FusionView.tsx`, `src/workspaces/fusion-pro/ParamEditor.tsx`, `src/workspaces/fusion-pro/renderToMedia.ts`, `src/workspaces/fusion-shared/toolCatalog.ts`, `src/workspaces/photo-pro/OptionsBar.tsx`, `src/workspaces/photo-pro/photoPro.css`, `src/workspaces/photo-pro/tools.ts`, `src/workspaces/sound-pro/SoundBrowser.tsx`

Conclusion: a whole merge is not viable (33 files, 81 hunks, plus 32 silent auto-merges in provider, MCP and Fusion files). Policy rule 4 (merge only if most is wanted) does not apply: roughly a third of the upstream work is already superseded or incompatible.

### 1.6 What custom work dominates (858 non-merge custom commits, by files touched)

| Area | Commits touching area |
|---|---|
| tracker | 400 |
| src/services | 235 |
| src/workspaces (top) | 172 |
| src/components | 122 |
| electron | 99 |
| src/scriptgen | 71 |
| qa-reports | 70 |
| future-improve* | 104 |
| src/mcp/modules | 57 |
| src/workspaces/script-generator | 53 |
| src/data | 49 |
| scripts | 40 |
| docs | 36 |
| src/reel | 26 |
| src/captionStyles | 15 |
| src/explainer | 14 |
| src/promo | 11 |
| src/analysisTools | 2 |

Counts = number of the 858 custom-only non-merge commits that touch the area (git log --no-merges --name-only a368af4..custom/main). A commit can touch several areas. Tracker/CLAUDE.md alone appear in 401 commits (process discipline), Script Generator paths in 75, voice/whisper/TTS paths in 78, film look paths in 27, Electron security guards in 5.

## 2. Upstream-only commit register (31 commits -> 25 entries)

Every one of the 31 abbreviated commit ids from `git log a368af4..origin/main` is assigned (verified by script: no unassigned id). Merge commits and duplicates are grouped. Classification vocabulary as requested. Priority P1 = adopt soon, P2 = adopt after P1 or with care, P3 = later, P4 = skip/reference.

| ID | Upstream commits | Title | Classification | Risk | Priority | Method |
|---|---|---|---|---|---|---|
| UP-001 | `81a9859`, `83e477b` | GPT Image 2.6 (Flare/Sunburst) via fal | Useful provider update | low | P2 | selective port (model constants + registry rows), not file merge |
| UP-002 | `612ded7` | Seedream 5.5 on fal + BytePlus ModelArk as second host (src/services/byteplusService.ts) | Useful provider update | med | P2 | reimplement over custom registry; port byteplusService.ts body |
| UP-003 | `612ded7` | Higgsfield Soul 2 model (soul-2-hf, higgsfield-ai/soul/v2/standard) | Useful provider update | low | P3 | selective port (single row) |
| UP-004 | `612ded7` | ElevenLabs v4 (default model id changed to eleven_v4) | Useful provider update | med | P2 | selective port (model list row), reject default flip |
| UP-005 | `a52a664` | Character sheets (three-view) in upstream utils/characterSheet.ts + CharacterSheetTabs | Superior custom implementation exists | low | P4 | skip (reference only) |
| UP-006 | `a52a664` | Creature workshop (clay -> real face -> material swatches -> makeup-test photo; CreatureWorksho | Useful feature | med | P3 | reimplement on custom Project Hub; port prompt builders |
| UP-007 | `a52a664`, `21412e9` | Acting-driven shot video prompts (src/utils/shotVideoPrompt.ts) and director-name leak guard | Requires adaptation | med | P3 | reimplement (idea), do not port files |
| UP-008 | `814d909` | Local library AI search (Ludwigs Library format): LocalLibraryPanel, localAssetLibrary, localAs | Useful feature | low | P3 | selective port |
| UP-009 | `ecef50e`, `83e477b` | Merge wrapper of PR #33 and an internal merge of feat/gpt-image-2.6 | Duplicate | low | P4 | skip |
| UP-010 | `4016903` | Photo editor: selection brush, 14 masked inpaint models, SAM 3 select, voice Copilot (photoInpa | Useful feature | high | P2 | selective port in 2-3 slices |
| UP-011 | `fdcbd6c` | Photo agent selection tools: SAM 3 points/box, polygon lasso, magic wand/colour range, grow/shr | Useful feature | med | P3 | selective port after UP-010 |
| UP-012 | `3b8db7b` | Photo Copilot live conversation: spoken replies, hands-free mode, photo_view and photo_copilot_ | Requires adaptation | med | P4 | reimplement over custom voice stack |
| UP-013 | `a29f269` | Photo Shot-Matcher: grade the active document like a reference frame (shotMatch.ts, ShotMatchPa | Useful feature | low | P3 | selective port |
| UP-014 | `622c46d` | Photo: keep open documents across page switches and hot reloads (documentStore.ts) | Useful bug fix | low | P2 | selective port |
| UP-015 | `dd35860` | Photo: clone stamp samples all layers by default, aligned mode | Useful bug fix | low | P3 | selective port (hand edit) |
| UP-016 | `da24596`, `cee20d5` | Sound: SAM Audio separation by prompt, Mirelo SFX from video (falAudioService, falAudioHelpers) | Useful feature | med | P2 | selective port |
| UP-017 | `096000a` | 3D Previs: storyboard to animated 3D scenes, camera per shot, animatic, Mixamo retargeting, Tre | Useful feature | med | P3 | selective port, new workspace |
| UP-018 | `fcd4c88` | Fusion/Nuke/AE 3D compositing (Text3D, Card, Camera3D, Renderer3D with occlusion) + local depth | Deferred | high | P3 | defer; selective port after policy decision |
| UP-019 | `c3555d9`, `4ea2521` | Edit: render cache, proxy toggle, playback/pause resolution, dropped-frame meter, render bar an | Useful architecture improvement | high | P2 | selective port on dedicated branch |
| UP-020 | `01832df` | Edit: proxies for path-imported ProRes (alpha kept), song waveforms, 2.39:1, P = fullscreen | Useful feature | med | P3 | selective port |
| UP-021 | `cfd1503`, `574ec3a`, `fbfd0d5` | Edit: clip enable/disable with D (Clip.disabled), skipped by playback, export and mixdown | Useful feature | med | P1 | selective port |
| UP-022 | `170a492`, `38f556a`, `c621ddd` | MCP: studio_screenshot (any page, several pages, UI element, region), list UI elements, photo_p | Useful feature | med | P1 | selective port |
| UP-023 | `beb6725`, `69ec115` | Images page: one-screen flow and style/shot/lighting/camera mini tiles (imageGen/ImageModelPick | Incompatible with custom architecture | high | P4 | skip |
| UP-024 | `830bc57` | Skip the burn-in delivery test when ffmpeg lacks drawtext/lut3d (Linux CI) | Useful bug fix | low | P1 | selective port |
| UP-025 | `5d6ae7b`, `5708cc9` | Release v3.3.0 and v3.3.1 version bumps (package.json/package-lock only) | Not relevant | low | P4 | skip |

### 2.1 Entry detail

#### UP-001 GPT Image 2.6 (Flare/Sunburst) via fal
- Classification: **Useful provider update**; conflict risk low; priority P2
- Custom equivalent (searched in custom/main): src/App.tsx (fal-gpt-image-25-* entries, GPT Image 2.5 only); src/services/falAiService.ts; src/services/modelProviderRegistry.ts; src/services/modelCapabilityRegistry.ts
- Expected benefit / finding: Adds 4 fal endpoints openai/gpt-image-2.6/{flare,sunburst}/{text-to-image,edit}. Custom has only 2.5 and GPT Image 2.
- Overlapping files (also changed by custom): `src/App.tsx`, `src/services/falAiService.ts`, `src/utils/modelAutoSelect.ts`, `src/workspaces/ImageGenerationWorkspace.tsx`, `src/workspaces/ProjectHubWorkspace.tsx`
- Textually conflicting in dry run: `src/App.tsx`, `src/services/falAiService.ts`, `src/workspaces/ImageGenerationWorkspace.tsx`, `src/workspaces/ProjectHubWorkspace.tsx`
- Dependency impact: No package.json change in these commits (git diff a368af4 origin/main -- package.json adds only onnxruntime-web and the version bump).
- Migration: Register the four model ids in custom modelProviderRegistry/modelCapabilityRegistry/modelReplacements; keep per-capability provider defaults untouched; do not change default model.
- Adoption: selective port (model constants + registry rows), not file merge
- Regression tests: npm test (modelCapabilityRegistry, aiProviderDefaults); npm run test:provider-defaults:ui; verify:p1-09:models; one live fal image call per variant (paid, owner-approved)

#### UP-002 Seedream 5.5 on fal + BytePlus ModelArk as second host (src/services/byteplusService.ts)
- Classification: **Useful provider update**; conflict risk med; priority P2
- Custom equivalent (searched in custom/main): src/App.tsx (Seedream v5 lite/pro only); src/services/falAiService.ts (SEEDREAM_V5_*); src/utils/modelPromptGuides.ts (mentions byteplus); src/services/modelProviderRegistry.ts; src/services/customEndpoints.ts
- Expected benefit / finding: Newer Seedream endpoints plus a second host. BytePlus has no key slot or registry row in custom.
- Overlapping files (also changed by custom): `src/App.tsx`, `src/components/ApiKeyModal.tsx`, `src/mcp/modules/soundMediaTools.ts`, `src/services/elevenLabsService.ts`, `src/services/falAiService.ts`, `src/services/higgsfieldService.ts`, `src/types.ts`, `src/utils/modelAutoSelect.ts`, `src/workspaces/AvatarWorkspace.tsx`, `src/workspaces/ImageGenerationWorkspace.tsx`, `src/workspaces/ProjectHubW ... (full list in JSON)
- Textually conflicting in dry run: `src/App.tsx`, `src/mcp/modules/soundMediaTools.ts`, `src/services/falAiService.ts`, `src/types.ts`, `src/workspaces/AvatarWorkspace.tsx`, `src/workspaces/ImageGenerationWorkspace.tsx`, `src/workspaces/ProjectHubWorkspace.tsx`, `src/workspaces/sound-pro/SoundBrowser.tsx`
- Dependency impact: No package.json change in these commits (git diff a368af4 origin/main -- package.json adds only onnxruntime-web and the version bump). New file byteplusService.ts adds a new key type (UsageProvider adds byteplus).
- Migration: Adapt: add BytePlus as a registry provider with its own key in ApiKeyModal and secure-network-proxy allow list; add fal Seedream 5.5 ids. Auto host choice must respect custom per-capability defaults and project overrides (docs/UPSTREAM_UPDATE_POLICY.md rule 2). Decide fieldGuide status for any new saved field.
- Adoption: reimplement over custom registry; port byteplusService.ts body
- Regression tests: aiProviderDefaults tests; test:provider-defaults:ui; apiKeyCheck tests (new provider); secure-network-proxy test (new host); live key check (owner key)

#### UP-003 Higgsfield Soul 2 model (soul-2-hf, higgsfield-ai/soul/v2/standard)
- Classification: **Useful provider update**; conflict risk low; priority P3
- Custom equivalent (searched in custom/main): src/services/higgsfieldService.ts (Soul standard only); docs/model-providers.md (notes Soul 2 not in public OpenAPI)
- Expected benefit / finding: One-line catalog entry; custom docs say Soul 2 is console-only, so verify the upstream path before adopting.
- Overlapping files (also changed by custom): `src/App.tsx`, `src/components/ApiKeyModal.tsx`, `src/mcp/modules/soundMediaTools.ts`, `src/services/elevenLabsService.ts`, `src/services/falAiService.ts`, `src/services/higgsfieldService.ts`, `src/types.ts`, `src/utils/modelAutoSelect.ts`, `src/workspaces/AvatarWorkspace.tsx`, `src/workspaces/ImageGenerationWorkspace.tsx`, `src/workspaces/ProjectHubW ... (full list in JSON)
- Textually conflicting in dry run: `src/App.tsx`, `src/mcp/modules/soundMediaTools.ts`, `src/services/falAiService.ts`, `src/types.ts`, `src/workspaces/AvatarWorkspace.tsx`, `src/workspaces/ImageGenerationWorkspace.tsx`, `src/workspaces/ProjectHubWorkspace.tsx`, `src/workspaces/sound-pro/SoundBrowser.tsx`
- Dependency impact: No package.json change in these commits (git diff a368af4 origin/main -- package.json adds only onnxruntime-web and the version bump).
- Migration: Verify endpoint path live or against Higgsfield docs first; add as a catalog row only.
- Adoption: selective port (single row)
- Regression tests: higgsfieldService tests; test:provider-defaults:ui

#### UP-004 ElevenLabs v4 (default model id changed to eleven_v4)
- Classification: **Useful provider update**; conflict risk med; priority P2
- Custom equivalent (searched in custom/main): src/services/elevenLabsService.ts (DEFAULT_MODEL_ID eleven_multilingual_v2); src/services/elevenLabsModels.ts; src/services/elevenLabsSettings.ts; src/services/voiceModels.ts
- Expected benefit / finding: Adds eleven_v4 but upstream also flips the default. Custom has its own ElevenLabs model list/settings and a manual model-id default per project.
- Overlapping files (also changed by custom): `src/App.tsx`, `src/components/ApiKeyModal.tsx`, `src/mcp/modules/soundMediaTools.ts`, `src/services/elevenLabsService.ts`, `src/services/falAiService.ts`, `src/services/higgsfieldService.ts`, `src/types.ts`, `src/utils/modelAutoSelect.ts`, `src/workspaces/AvatarWorkspace.tsx`, `src/workspaces/ImageGenerationWorkspace.tsx`, `src/workspaces/ProjectHubW ... (full list in JSON)
- Textually conflicting in dry run: `src/App.tsx`, `src/mcp/modules/soundMediaTools.ts`, `src/services/falAiService.ts`, `src/types.ts`, `src/workspaces/AvatarWorkspace.tsx`, `src/workspaces/ImageGenerationWorkspace.tsx`, `src/workspaces/ProjectHubWorkspace.tsx`, `src/workspaces/sound-pro/SoundBrowser.tsx`
- Dependency impact: No package.json change in these commits (git diff a368af4 origin/main -- package.json adds only onnxruntime-web and the version bump).
- Migration: Add eleven_v4 as a selectable model only. Do NOT take the default change (owner rule: keep custom defaults/overrides). Check character voice profiles that store model ids (characterVoice).
- Adoption: selective port (model list row), reject default flip
- Regression tests: elevenLabsAccount tests; characterVoice tests; voiceScriptFlowTools tests; fuzz:voice

#### UP-005 Character sheets (three-view) in upstream utils/characterSheet.ts + CharacterSheetTabs
- Classification: **Superior custom implementation exists**; conflict risk low; priority P4
- Custom equivalent (searched in custom/main): src/services/characterSheetPrompts.ts; src/services/characterSheetPrompts.test.ts; src/components/ProjectWorldbuildingPanel.tsx; src/services/characterWardrobe.ts; src/services/characterLocks.ts
- Expected benefit / finding: Custom has turnaround (front/side/back), 32 expressions, 12 poses, swatch and scale prompts since 2026-11-26 (commits 95cb600, 067cc56, b8fbdae). Upstream is a single three-view sheet.
- Overlapping files (also changed by custom): `src/services/geminiService.ts`, `src/services/projectAgentTools.test.ts`, `src/services/projectAgentTools.ts`, `src/workspaces/ProjectHubWorkspace.tsx`
- Textually conflicting in dry run: `src/services/geminiService.ts`, `src/services/projectAgentTools.test.ts`, `src/services/projectAgentTools.ts`, `src/workspaces/ProjectHubWorkspace.tsx`
- Dependency impact: None
- Migration: Skip. Optionally compare the upstream prompt wording for the hidden-face front view.
- Adoption: skip (reference only)
- Regression tests: characterSheetPrompts tests stay green

#### UP-006 Creature workshop (clay -> real face -> material swatches -> makeup-test photo; CreatureWorkshop type on ReferenceItem)
- Classification: **Useful feature**; conflict risk med; priority P3
- Custom equivalent (searched in custom/main): src/components/ProjectWorldbuildingPanel.tsx (type creature exists as a category, no workshop); src/scriptgen/fieldGuide.ts
- Expected benefit / finding: Absent in custom: no CreatureWorkshop/characterSheetUrl fields anywhere in custom/main src/types.ts.
- Overlapping files (also changed by custom): `src/services/geminiService.ts`, `src/services/projectAgentTools.test.ts`, `src/services/projectAgentTools.ts`, `src/workspaces/ProjectHubWorkspace.tsx`
- Textually conflicting in dry run: `src/services/geminiService.ts`, `src/services/projectAgentTools.test.ts`, `src/services/projectAgentTools.ts`, `src/workspaces/ProjectHubWorkspace.tsx`
- Dependency impact: None. But adds saved keys to ReferenceItem (creature, characterSheetUrl, characterSheetVersions): per CLAUDE.md a fieldGuide.ts decision is required in the same PR.
- Migration: Port src/utils/characterSheet.ts creature builders; add ReferenceItem fields; decide written/planned/skipped in src/scriptgen/fieldGuide.ts and the importer; resolve types.ts (1 hunk) and ProjectHubWorkspace (10 hunks).
- Adoption: reimplement on custom Project Hub; port prompt builders
- Regression tests: npm test (fieldGuide build check); scriptgen importer round-trip tests; projectAgentTools tests

#### UP-007 Acting-driven shot video prompts (src/utils/shotVideoPrompt.ts) and director-name leak guard
- Classification: **Requires adaptation**; conflict risk med; priority P3
- Custom equivalent (searched in custom/main): src/utils/motionPromptRequest.ts; src/services/cameraMovementPrompt.ts; src/services/cameraFeelPrompt.ts; src/services/referencePromptRules.ts; src/services/geminiService.ts
- Expected benefit / finding: Different prompt pipeline in custom (camera feel/movement/lint). Idea (acting beats to video prompt) may help; code path does not map 1:1.
- Overlapping files (also changed by custom): `src/services/geminiService.ts`, `src/services/projectAgentTools.test.ts`, `src/services/projectAgentTools.ts`, `src/workspaces/ProjectHubWorkspace.tsx`
- Textually conflicting in dry run: `src/services/geminiService.ts`, `src/services/projectAgentTools.test.ts`, `src/services/projectAgentTools.ts`, `src/workspaces/ProjectHubWorkspace.tsx`
- Dependency impact: No package.json change in these commits (git diff a368af4 origin/main -- package.json adds only onnxruntime-web and the version bump).
- Migration: Review shotVideoPrompt.ts against custom prompt builders; port only the acting-to-prompt step, keep custom brand/director filters.
- Adoption: reimplement (idea), do not port files
- Regression tests: shot prompt tests; cameraLint tests; leak-guard test

#### UP-008 Local library AI search (Ludwigs Library format): LocalLibraryPanel, localAssetLibrary, localAssetSearch
- Classification: **Useful feature**; conflict risk low; priority P3
- Custom equivalent (searched in custom/main): src/workspaces/AssetLibraryWorkspace.tsx (auto-merges); src/components/MediaBin.tsx (plain text filter only); src/services/libraryMusic.ts
- Expected benefit / finding: Absent in custom (no localAssetLibrary / Ludwigs Library match). Self-contained, optional, words-only fallback, talks to 127.0.0.1:8777 only if the user runs the service.
- Overlapping files (also changed by custom): `src/workspaces/AssetLibraryWorkspace.tsx`
- Dependency impact: None
- Migration: Port the 3 new files plus a mount in AssetLibraryWorkspace. Needs localStorage key local_asset_library_root_v1 and a network allow for 127.0.0.1:8777 in secure-network-proxy if the proxy applies to renderer fetches.
- Adoption: selective port
- Regression tests: localAssetSearch.test.ts; secure-network-proxy test; manual Library workspace check

#### UP-009 Merge wrapper of PR #33 and an internal merge of feat/gpt-image-2.6
- Classification: **Duplicate**; conflict risk low; priority P4
- Custom equivalent (searched in custom/main): none (merge wrapper)
- Expected benefit / finding: Pure merge commits. Content is covered by UP-001, UP-002..UP-008.
- Overlapping files (also changed by custom): `src/App.tsx`, `src/services/falAiService.ts`, `src/utils/modelAutoSelect.ts`, `src/workspaces/ImageGenerationWorkspace.tsx`, `src/workspaces/ProjectHubWorkspace.tsx`
- Textually conflicting in dry run: `src/App.tsx`, `src/services/falAiService.ts`, `src/workspaces/ImageGenerationWorkspace.tsx`, `src/workspaces/ProjectHubWorkspace.tsx`
- Dependency impact: None
- Migration: Never cherry-pick merge commits; port content via the linked entries.
- Adoption: skip
- Regression tests: none

#### UP-010 Photo editor: selection brush, 14 masked inpaint models, SAM 3 select, voice Copilot (photoInpaintService, inpaintModels, PhotoCopilot)
- Classification: **Useful feature**; conflict risk high; priority P2
- Custom equivalent (searched in custom/main): src/workspaces/photo-pro/ (27 custom files, no inpaintModels/selectionOps); src/mcp/modules/photoAiTools.ts; src/mcp/modules/photoTools.ts (21 photo_ tools vs upstream 31); src/workspaces/PhotoWorkspace.tsx
- Expected benefit / finding: Adds masked inpaint (14 fal models) and SAM 3 selection; custom Photo workspace has no inpaint or SAM. Paid fal calls; each model must register in the registry to respect per-capability defaults.
- Overlapping files (also changed by custom): `src/mcp/modules/photoAiTools.ts`, `src/mcp/modules/photoTools.ts`, `src/services/falAiService.ts`, `src/services/geminiService.ts`, `src/workspaces/PhotoWorkspace.tsx`, `src/workspaces/photo-pro/OptionsBar.tsx`, `src/workspaces/photo-pro/ToolsPanel.tsx`, `src/workspaces/photo-pro/canvasOps.ts`, `src/workspaces/photo-pro/photoPro.css`, `src/workspaces ... (full list in JSON)
- Textually conflicting in dry run: `src/mcp/modules/photoAiTools.ts`, `src/services/falAiService.ts`, `src/services/geminiService.ts`, `src/workspaces/PhotoWorkspace.tsx`, `src/workspaces/photo-pro/OptionsBar.tsx`, `src/workspaces/photo-pro/photoPro.css`, `src/workspaces/photo-pro/tools.ts`
- Dependency impact: None (uses fal). Several new fal model ids.
- Migration: Port new files first (inpaintModels.ts + test, photoInpaintService.ts, selection ops), then hand-merge PhotoWorkspace.tsx (8 hunks), OptionsBar, ToolsPanel, tools.ts, photoPro.css, photoAiTools.ts, falAiService.ts.
- Adoption: selective port in 2-3 slices
- Regression tests: photo-pro tests (tools, selection, brush, mcpModel); inpaintModels.test.ts; photoTools.test.ts; live Photo run with fal key (owner)

#### UP-011 Photo agent selection tools: SAM 3 points/box, polygon lasso, magic wand/colour range, grow/shrink/feather/invert (MCP + Copilot); also bumps version to 3.4.0
- Classification: **Useful feature**; conflict risk med; priority P3
- Custom equivalent (searched in custom/main): src/workspaces/photo-pro/selection.ts; src/mcp/modules/photoTools.ts
- Expected benefit / finding: Adds selectionOps.ts + MCP tools. Depends on UP-010. Version bump in this commit is not to be taken.
- Overlapping files (also changed by custom): `package-lock.json`, `package.json`, `src/mcp/modules/photoTools.ts`, `src/workspaces/PhotoWorkspace.tsx`
- Textually conflicting in dry run: `package-lock.json`, `package.json`, `src/workspaces/PhotoWorkspace.tsx`
- Dependency impact: package-lock/package.json touched (version only here).
- Migration: Port selectionOps.ts(+test), photoTools additions; drop the package.json version bump.
- Adoption: selective port after UP-010
- Regression tests: selectionOps.test.ts; photoTools.test.ts; mcpModel.test.ts

#### UP-012 Photo Copilot live conversation: spoken replies, hands-free mode, photo_view and photo_copilot_run MCP tools
- Classification: **Requires adaptation**; conflict risk med; priority P4
- Custom equivalent (searched in custom/main): src/workspaces/photo-pro/usePhotoAiLiveCommands.ts; src/services/voiceSpeak.ts; src/services/localVoice.ts; src/mcp/modules/photoTools.ts
- Expected benefit / finding: Needs UP-010 Copilot. Custom has a mature voice stack (offline voice, edge/azure TTS) that should replace the upstream speech path.
- Overlapping files (also changed by custom): `src/mcp/modules/photoTools.ts`, `src/workspaces/PhotoWorkspace.tsx`, `src/workspaces/photo-pro/photoPro.css`
- Textually conflicting in dry run: `src/workspaces/PhotoWorkspace.tsx`, `src/workspaces/photo-pro/photoPro.css`
- Dependency impact: None
- Migration: Defer until UP-010 lands; route speech through custom voiceSpeak instead of upstream audio calls.
- Adoption: reimplement over custom voice stack
- Regression tests: photoCopilot tests; voice self-test

#### UP-013 Photo Shot-Matcher: grade the active document like a reference frame (shotMatch.ts, ShotMatchPanel, shotMatch.css)
- Classification: **Useful feature**; conflict risk low; priority P3
- Custom equivalent (searched in custom/main): src/services/filmLook.ts; src/services/filmLookDrift.ts; src/mcp/modules/colorAiTools.ts; src/workspaces/photo-pro/adjustments.ts
- Expected benefit / finding: New self-contained module, partial overlap with custom film look drift checks. Absent as a Photo tool.
- Overlapping files (also changed by custom): `src/mcp/modules/photoTools.ts`, `src/workspaces/PhotoWorkspace.tsx`
- Textually conflicting in dry run: `src/workspaces/PhotoWorkspace.tsx`
- Dependency impact: None
- Migration: Port shotMatch.ts/.css/Panel + test; mount in PhotoWorkspace (conflicts: PhotoWorkspace.tsx) and photo_shot_match MCP tool.
- Adoption: selective port
- Regression tests: shotMatch.test.ts; photoTools.test.ts

#### UP-014 Photo: keep open documents across page switches and hot reloads (documentStore.ts)
- Classification: **Useful bug fix**; conflict risk low; priority P2
- Custom equivalent (searched in custom/main): src/workspaces/PhotoWorkspace.tsx; src/workspaces/photo-pro/pixelStore.ts
- Expected benefit / finding: Prevents loss of open photo documents when switching workspace. Absent in custom (no documentStore.ts).
- Overlapping files (also changed by custom): `src/workspaces/PhotoWorkspace.tsx`
- Textually conflicting in dry run: `src/workspaces/PhotoWorkspace.tsx`
- Dependency impact: None
- Migration: Port documentStore.ts+test and its few lines in PhotoWorkspace.
- Adoption: selective port
- Regression tests: documentStore.test.ts

#### UP-015 Photo: clone stamp samples all layers by default, aligned mode
- Classification: **Useful bug fix**; conflict risk low; priority P3
- Custom equivalent (searched in custom/main): src/workspaces/photo-pro/tools.ts; src/workspaces/photo-pro/OptionsBar.tsx
- Expected benefit / finding: Small behavior fix in tools.ts/OptionsBar.tsx.
- Overlapping files (also changed by custom): `src/workspaces/PhotoWorkspace.tsx`, `src/workspaces/photo-pro/OptionsBar.tsx`, `src/workspaces/photo-pro/tools.ts`
- Textually conflicting in dry run: `src/workspaces/PhotoWorkspace.tsx`, `src/workspaces/photo-pro/OptionsBar.tsx`, `src/workspaces/photo-pro/tools.ts`
- Dependency impact: None
- Migration: Hand-apply 63 lines; both files conflict textually (1 hunk each).
- Adoption: selective port (hand edit)
- Regression tests: tools.test.ts; brush.test.ts

#### UP-016 Sound: SAM Audio separation by prompt, Mirelo SFX from video (falAudioService, falAudioHelpers) + leak-guard test fix
- Classification: **Useful feature**; conflict risk med; priority P2
- Custom equivalent (searched in custom/main): src/services/modelProviderRegistry.ts (mirelo status planned, not wired); src/mcp/modules/soundMediaTools.ts; src/workspaces/sound-pro/SoundBrowser.tsx; src/workspaces/sound-pro/audioServices.ts
- Expected benefit / finding: Custom lists Mirelo as planned. Upstream implements it plus SAM Audio via fal. Paid fal calls.
- Overlapping files (also changed by custom): `src/mcp/modules/soundMediaTools.test.ts`, `src/mcp/modules/soundMediaTools.ts`, `src/services/falAiService.ts`, `src/workspaces/sound-pro/SoundBrowser.tsx`
- Textually conflicting in dry run: `src/mcp/modules/soundMediaTools.ts`, `src/services/falAiService.ts`, `src/workspaces/sound-pro/SoundBrowser.tsx`
- Dependency impact: None
- Migration: Port falAudioHelpers/falAudioService (+tests) then hand-merge soundMediaTools.ts (6 hunks) and SoundBrowser.tsx (3 hunks); flip custom registry row mirelo from planned to wired; keep soundProviderPrefs.
- Adoption: selective port
- Regression tests: falAudioHelpers.test.ts; soundMediaTools.test.ts; soundTools tests; test:provider-defaults:ui (Sound selection)

#### UP-017 3D Previs: storyboard to animated 3D scenes, camera per shot, animatic, Mixamo retargeting, Trellis props, MCP tools (src/previs, PrevisWorkspace, previsTools)
- Classification: **Useful feature**; conflict risk med; priority P3
- Custom equivalent (searched in custom/main): src/setdesign/; src/scene/setDesignAdapter.ts; src/components/SceneMap3DView.tsx; src/mcp/modules/setdesignTools.ts (Trellis-2 via fal); src/mcp/modules/sceneMapTools.ts
- Expected benefit / finding: Absent as storyboard-to-3D-animatic (no src/previs, no Mixamo). Custom has set design / scene map 3D (different purpose). Existing dependency three ^0.166.1 on both sides.
- Overlapping files (also changed by custom): `src/App.tsx`, `src/config/uiModes.ts`, `src/config/workspaceNav.ts`, `src/services/projectService.ts`, `src/types.ts`
- Textually conflicting in dry run: `src/App.tsx`, `src/services/projectService.ts`, `src/types.ts`
- Dependency impact: No package.json change (three already present).
- Migration: Port src/previs/* (8 files, mostly new) and PrevisWorkspace/previsTools; hand-wire App.tsx, workspaceNav.ts, uiModes.ts, types.ts, projectService.ts. New saved project data needs a fieldGuide.ts decision. Check overlap with custom setdesign to avoid two 3D stacks.
- Adoption: selective port, new workspace
- Regression tests: retarget.test.ts; staging.test.ts; workspaceTools tests (nav); projectService round-trip; fieldGuide build check

#### UP-018 Fusion/Nuke/AE 3D compositing (Text3D, Card, Camera3D, Renderer3D with occlusion) + local depth estimation (Depth Anything V2 small via onnxruntime-web); MCP fusion_3d_title, fusion_depth_estimate
- Classification: **Deferred**; conflict risk high; priority P3
- Custom equivalent (searched in custom/main): src/workspaces/fusion-shared/ (18 custom files); src/workspaces/fusion-pro/; electron/surface-map-runtime.js (Depth Anything V2 via local python checkout, different path)
- Expected benefit / finding: Large (25 files, +1966). New runtime dependency onnxruntime-web ^1.31.1 and a ~99 MB model fetched from huggingface.co at first use (local-first and network policy decision; CSP/proxy allow-list). Overlaps custom Fusion files edited by custom commits.
- Overlapping files (also changed by custom): `package-lock.json`, `package.json`, `src/mcp/modules/fusionTools.test.ts`, `src/mcp/modules/fusionTools.ts`, `src/workspaces/fusion-ae/AeViewer.tsx`, `src/workspaces/fusion-nuke/NukeView.tsx`, `src/workspaces/fusion-pro/CompShell.tsx`, `src/workspaces/fusion-pro/CompViewer.tsx`, `src/workspaces/fusion-pro/FusionView.tsx`, `src/workspaces/fusion-pro/P ... (full list in JSON)
- Textually conflicting in dry run: `package-lock.json`, `package.json`, `src/mcp/modules/fusionTools.test.ts`, `src/workspaces/fusion-pro/FusionView.tsx`, `src/workspaces/fusion-pro/ParamEditor.tsx`, `src/workspaces/fusion-pro/renderToMedia.ts`, `src/workspaces/fusion-shared/toolCatalog.ts`
- Dependency impact: package.json + package-lock.json: adds onnxruntime-web ^1.31.1 (the only dependency delta upstream). Both lock files conflict textually.
- Migration: Decide first on model download policy (ship vs fetch). Then port scene3d/render3d/depthEstimator in a branch; hand-merge FusionView, ParamEditor, renderToMedia, toolCatalog, fusionTools.test.ts.
- Adoption: defer; selective port after policy decision
- Regression tests: scene3d.test.ts; fusionTools.test.ts; compModel tests; packaged-build check for wasm asset

#### UP-019 Edit: render cache, proxy toggle, playback/pause resolution, dropped-frame meter, render bar and playback MCP tools (src/playback, electron/playback-cache.js); PreviewPlayer refactor -1035 lines
- Classification: **Useful architecture improvement**; conflict risk high; priority P2
- Custom equivalent (searched in custom/main): src/components/PreviewPlayer.tsx; src/workspaces/edit-pro/playbackResolution.ts; src/workspaces/edit-pro/PlaybackResolutionContext.ts; src/mcp/modules/timelineTools.ts (timeline_set_playback_resolution); electron/ipc-sender-guard.js
- Expected benefit / finding: Largest quality-of-life item for editing performance, but rewrites PreviewPlayer, which custom also edited (PreviewPlayer 5 conflict hunks). New IPC channels playback:* must pass custom ipc-sender-guard.
- Overlapping files (also changed by custom): `electron/main.js`, `electron/preload.js`, `src/App.tsx`, `src/components/PreviewPlayer.tsx`, `src/components/Timeline.tsx`, `src/electron.d.ts`, `src/mcp/modules/timelineTools.ts`, `src/workspaces/EditWorkspace.tsx`, `src/workspaces/edit-pro/playbackResolution.ts`
- Textually conflicting in dry run: `electron/preload.js`, `src/App.tsx`, `src/components/PreviewPlayer.tsx`, `src/components/Timeline.tsx`, `src/electron.d.ts`, `src/workspaces/EditWorkspace.tsx`, `src/workspaces/edit-pro/playbackResolution.ts`
- Dependency impact: None
- Migration: Do on a dedicated branch: port src/playback/* and electron/playback-cache.js(+test), register ipc via guard, then hand-merge PreviewPlayer/Timeline/EditWorkspace/preload/electron.d.ts/main.js. Keep custom playbackResolution as source of truth for resolution ids.
- Adoption: selective port on dedicated branch
- Regression tests: playback-cache.test.js; playbackStore.test.ts; renderSegments.test.ts; frameMeter.test.ts; playbackTools.test.ts; timelineTools.test.ts; export-render.test.js; live Edit playback check

#### UP-020 Edit: proxies for path-imported ProRes (alpha kept), song waveforms, 2.39:1, P = fullscreen
- Classification: **Useful feature**; conflict risk med; priority P3
- Custom equivalent (searched in custom/main): src/workspaces/edit-pro/proLayout.ts; src/data/cameraData.ts (2.39 hint only); electron/ffmpeg-handler.js; src/services/videoIngestService.ts
- Expected benefit / finding: Custom has no 2.39:1 project/preview option (matches only a prompt hint), no ProRes alpha proxy path. Adds fullscreenShortcut.ts.
- Overlapping files (also changed by custom): `electron/ffmpeg-handler.js`, `src/App.tsx`, `src/components/PreviewPlayer.tsx`, `src/utils/helpers.ts`, `src/workspaces/EditWorkspace.tsx`
- Textually conflicting in dry run: `src/App.tsx`, `src/components/PreviewPlayer.tsx`, `src/workspaces/EditWorkspace.tsx`
- Dependency impact: None
- Migration: Port per feature: fullscreenShortcut (new files), ProRes proxy in ffmpeg-handler.js, 2.39 in EditWorkspace/PreviewPlayer after UP-019 decision.
- Adoption: selective port
- Regression tests: fullscreenShortcut.test.ts; export-render.test.js; video ingest tests

#### UP-021 Edit: clip enable/disable with D (Clip.disabled), skipped by playback, export and mixdown
- Classification: **Useful feature**; conflict risk med; priority P1
- Custom equivalent (searched in custom/main): src/workspaces/edit-pro/editShortcuts.ts; src/components/Timeline.tsx; electron/sound/mixdown.js; electron/speed-ramp.js (custom); src/types.ts
- Expected benefit / finding: Absent in custom: no Clip disabled field. Small (16 files, +252). Upstream already filtered at mixdown entry specifically to avoid conflicts with custom-only speed ramp (574ec3a).
- Overlapping files (also changed by custom): `electron/ffmpeg-handler.js`, `electron/sound/mixdown.js`, `index.css`, `src/components/Timeline.tsx`, `src/mcp/modules/exportAiTools.ts`, `src/mcp/modules/timelineTools.test.ts`, `src/mcp/modules/timelineTools.ts`, `src/types.ts`, `src/workspaces/ExportWorkspace.tsx`, `src/workspaces/edit-pro/editShortcuts.ts`
- Textually conflicting in dry run: `src/components/Timeline.tsx`, `src/types.ts`, `src/workspaces/ExportWorkspace.tsx`, `src/workspaces/edit-pro/editShortcuts.ts`
- Dependency impact: None. New saved key Clip.disabled: needs a fieldGuide.ts decision (project work field).
- Migration: Port clipEnable.ts + tests, ffmpeg-handler.js and mixdown.js filters, Timeline styling (index.css); hand-merge editShortcuts.ts, Timeline.tsx, types.ts, ExportWorkspace.tsx, exportAiTools.ts, timelineTools.ts. Verify with speed-ramp.
- Adoption: selective port
- Regression tests: clipEnable.test.ts; clip-enable-render.test.js; renderSegments.test.ts; timelineTools.test.ts; export-render.test.js; speed-ramp tests; live: press D, play, export

#### UP-022 MCP: studio_screenshot (any page, several pages, UI element, region), list UI elements, photo_paint/photo_fill, window routing to the registering window
- Classification: **Useful feature**; conflict risk med; priority P1
- Custom equivalent (searched in custom/main): electron/studio-mcp-server.js (no screenshot tool in custom); src/mcp/modules/photoTools.ts
- Expected benefit / finding: Gives evidence capture for QA (our qa-reports workflow). Custom has no studio_screenshot.
- Overlapping files (also changed by custom): `electron/studio-mcp-server.js`, `src/mcp/modules/photoTools.ts`, `src/workspaces/PhotoWorkspace.tsx`, `src/workspaces/cut-pro/cutPage.css`
- Textually conflicting in dry run: `electron/studio-mcp-server.js`, `src/workspaces/PhotoWorkspace.tsx`
- Dependency impact: None
- Migration: Port the tools in studio-mcp-server.js (2 hunks conflict, custom edited +25/-11); review that screenshots cannot leak paths or secrets (custom redactSecrets); take photo_paint/fill with UP-010.
- Adoption: selective port
- Regression tests: studio-mcp tests; mcp-coverage doc update; manual screenshot of two pages

#### UP-023 Images page: one-screen flow and style/shot/lighting/camera mini tiles (imageGen/ImageModelPicker, ReferenceTray, PresetMiniTiles)
- Classification: **Incompatible with custom architecture**; conflict risk high; priority P4
- Custom equivalent (searched in custom/main): src/workspaces/ImageGenerationWorkspace.tsx; src/components/ModelPicker.tsx; src/components/ModelsPanel.tsx; src/services/modelProviderRegistry.ts; src/services/userStyle*
- Expected benefit / finding: Custom rebuilt this page around a shared ModelPicker, model registry phase 2 (APP-277), film look switch, My lenses and Script Generator style groups. Upstream rewrote the same file (+481/-497) with its own picker.
- Overlapping files (also changed by custom): `src/mcp/modules/imageGenTools.ts`, `src/workspaces/ImageGenerationWorkspace.tsx`
- Textually conflicting in dry run: `src/workspaces/ImageGenerationWorkspace.tsx`
- Dependency impact: None
- Migration: Do not port. Optionally borrow the mini-tile idea and ReferenceTray later as a separate custom design task.
- Adoption: skip
- Regression tests: n/a

#### UP-024 Skip the burn-in delivery test when ffmpeg lacks drawtext/lut3d (Linux CI)
- Classification: **Useful bug fix**; conflict risk low; priority P1
- Custom equivalent (searched in custom/main): electron/export-render.test.js (burn-in test currently skip: !hasFfmpeg only)
- Expected benefit / finding: Prevents false failures on ffmpeg builds without drawtext/lut3d. Custom test at line 65 lacks the guard.
- Overlapping files (also changed by custom): `electron/export-render.test.js`
- Dependency impact: None
- Migration: Cherry-pick-style hand port of 8 lines (file auto-merges).
- Adoption: selective port
- Regression tests: node --test electron/export-render.test.js

#### UP-025 Release v3.3.0 and v3.3.1 version bumps (package.json/package-lock only)
- Classification: **Not relevant**; conflict risk low; priority P4
- Custom equivalent (searched in custom/main): package.json version 3.2.208
- Expected benefit / finding: Version numbers are ours (3.2.x). Taking them would corrupt tags and CHANGELOG sections.
- Overlapping files (also changed by custom): `package-lock.json`, `package.json`
- Textually conflicting in dry run: `package-lock.json`, `package.json`
- Dependency impact: package.json conflict (version line).
- Migration: Never take; our versions follow RELEASE_PROCESS.md.
- Adoption: skip
- Regression tests: none

### 2.2 Notes

Security: no commit in the range is a security fix. The two "leak guard" commits (`21412e9` director names out of the brand filter, `cee20d5` home-folder paths in a sound test) are test/filter hygiene. Custom already has stronger guards (ipc-sender-guard, navigation-guard, redactSecrets, secure-network-proxy). New upstream IPC (`playback:*`) and the screenshot MCP tool must be routed through those guards.

Dependency/licence notes for the register: onnxruntime-web is MIT-licensed (upstream default), and the Depth Anything V2 Small model is fetched from huggingface.co at runtime (`depthEstimator.ts`, ~99 MB, cached in the Cache API as `avpe-models-v1`); its licence terms should be confirmed from the model card before shipping (not verifiable offline here). Mixamo FBX files are user-downloaded (retarget.ts comment), so no Adobe asset is bundled. SAM 3, SAM Audio, Mirelo, Trellis and inpaint models are called through fal and are paid per call: no AI calls were made in this audit.

### 2.3 Suggested adoption order (selective ports, one branch per bundle, never a whole merge)

1. P1 quick wins (small, low conflict): UP-024 test guard, UP-021 clip enable (D), UP-022 MCP screenshots (gives live-evidence capture for QA).
2. P2 provider updates through the custom registry: UP-001 GPT Image 2.6, UP-002 Seedream 5.5/BytePlus, UP-004 ElevenLabs v4 (model row only), UP-016 Sound (SAM Audio, Mirelo).
3. P2 larger: UP-010 Photo inpaint + SAM 3 and UP-014 documentStore, then UP-019 render cache/proxy on a dedicated branch.
4. P3: UP-017 Previs, UP-020 edit extras, UP-013 Shot-Matcher, UP-008 local library search, UP-006 creature workshop, UP-011, UP-015, UP-003, UP-007.
5. Deferred/skip: UP-018 (dependency and model-download policy first), UP-012 (after UP-010, via custom voice stack), UP-005/UP-023/UP-009/UP-025 skip.

Each ported item needs: tracker row (APP-xxx) plus `python tracker/build_master.py`; fieldGuide.ts decision for any new saved field (UP-006, UP-017, UP-021); `npm test`, `npx tsc -p tsconfig.build.json --noEmit`, `npm run build`, `npm run test:provider-defaults:ui` for provider items; and a live check noted separately from unit tests.

## 3. Where custom is better than upstream (verified absent upstream)

| Capability | Custom path (count) | Upstream |
|---|---|---|
| Script Generator (importer, checker, seed, workspace) | yes (132 files under src/scriptgen) | no |
| Tracker + MASTER build | yes (tracker/, 612 commits) | no |
| CLAUDE.md / AGENTS.md agent rules | yes | no |
| Bulk queue + batch guard | yes (bulkQueue*.ts, BulkQueueWorkspace) | no |
| Film look layer + look library | yes (filmLook*.ts, src/assets/styles/looks) | no |
| Caption styles + OFL fonts | yes (src/captionStyles, resources/fonts) | no |
| Offline voice (sherpa-onnx, Kokoro, Whisper, OCR, speaker tools) | yes (electron/local-*.js, voice*.ts) | no |
| Reel maker / Promo / Explainer | yes (src/reel, src/promo, src/explainer) | no |
| Analysis tools | yes (src/analysisTools) | no |
| Per-capability provider defaults + custom video endpoint | yes (aiProviderDefaults.ts, customVideoEndpoint.ts) | no |
| Model registry (provider, capability, replacements, Models page) | yes | no |
| Electron security guards (ipc sender, navigation, redact, network proxy) | yes | no |
| Character sheet turnaround/expressions/poses | yes (characterSheetPrompts.ts, 6 commits) | three-view sheet only (utils/characterSheet.ts) |
| Character wardrobe, locks, voice, relationships | yes | no |
| Speed ramp | yes (electron/speed-ramp.js) | no |
| Voice Studio workspace | yes | no |
| i18n catalogue | yes (11 extra files) | partial |
| Verification suites (p1-xx scripts, provider-defaults UI test) | yes (69 custom-only scripts) | partial |
| Images page one-screen flow | shared ModelPicker + film look switch + style groups | own picker + mini tiles |

Reading: upstream leads on editor performance (render cache), Photo AI, 3D and Sound AI; custom leads on pipeline, process, voice, branding output, safety and provider-governance. The two do not compete on the same code except at the shared hubs listed in 1.4.

Not found in custom (upstream leads): see matrix rows marked Upstream only: Previs, render cache, clip D, 2.39:1, Photo inpaint/SAM, studio screenshots, Fusion 3D, SAM Audio/Mirelo, newer provider models, creature workshop, local library search.

## 4. Licensing and attribution

- LICENSE: identical in both trees (`git diff --stat origin/main custom/main -- LICENSE` empty). GPL-3.0-or-later both sides, package.json license unchanged.
- NOTICE: custom adds 61 lines: edge-tts (LGPL-3.0, port in electron/edge-tts-token.js), sherpa-onnx (Apache-2.0), Kokoro, pyannote (MIT), WeSpeaker (CC-BY-4.0, credit to VoxCeleb), Whisper (MIT), tesseract.js (Apache-2.0), caption and promo fonts (OFL-1.1). It also corrects the spelling Maximillian -> Maximilian in the copyright line.
- AUTHORS.md: present both sides; only spelling fix (`Ludwig Maximillian Kienle` -> `Ludwig Maximilian Kienle`), original author and official repo link preserved.
- TRADEMARK.md: present both sides; same spelling-only diff; the "Based on AI Video Production Editor by ..." fork attribution is kept. No AUTHORS/TRADEMARK files without .md exist.
- package.json: custom `author` is "Eternal", repository/bugs/homepage point at sanskritieternal; upstream author is "Ludwig Kienle". Original attribution lives in NOTICE and AUTHORS.md; keep both when distributing (policy rule 5).
- Upstream-adoption licence items: add NOTICE entries when adopting onnxruntime-web and the depth model (UP-018), and confirm the terms of any fal-hosted model used (SAM 3, SAM Audio, Mirelo, Trellis). Ludwigs Library is an external user tool (UP-008) and is not bundled.

## 5. Preserve register (custom-only areas to protect from any upstream sync)

Commit counts are `git log --format=%h custom/main -- <paths> | wc -l` (path-limited, so merge commits that touch the path can be counted); first commit = oldest commit touching the path set.

| ID | Area | Commits | First | Action | Rule |
|---|---|---|---|---|---|
| CP-001 | Script Generator (importer, checker, seed, workspace, MCP tools, mockups) | 129 | 2026-11-26 | KEEP+EXTEND | Any upstream type change (ShotPrompt, ReferenceItem, StoryBible, world types) must get a fieldGuide.ts decision in the same PR; build fails  |
| CP-002 | Tracker and agent rules (tracker/, CLAUDE.md, AGENTS.md) | 615 | 2026-11-26 | KEEP | Never overwrite; every adopted upstream item gets a tracker row (APP-/SG- id) and build_master.py is rerun. |
| CP-003 | QA reports and planning docs | 214 | 2026-11-12 | KEEP | Write-only archive; upstream sync must not delete or relocate. |
| CP-004 | Caption styles and open fonts | 20 | 2026-11-29 | KEEP | NOTICE entries for the fonts must stay with the fonts. |
| CP-005 | Reel maker | 28 | 2026-11-29 | KEEP | No upstream path collides; protect from file-level merges of electron/preload.js and electron.d.ts (reel/promo IPC lives there). |
| CP-006 | Promo templates | 16 | 2026-12-02 | KEEP | Same preload/electron.d.ts rule. |
| CP-007 | Explainer builder | 14 | 2026-12-02 | KEEP | Same preload/electron.d.ts rule. |
| CP-008 | Analysis tools | 6 | 2026-11-19 | KEEP | No upstream counterpart. |
| CP-009 | Film look layer and style library | 19 | 2026-06-16 | KEEP+EXTEND | Make Image/Video film-look switch lives in ImageGenerationWorkspace/VideoGenerationWorkspace: protect from upstream Images page rewrite (UP- |
| CP-010 | Offline and cloud voice stack | 58 | 2026-11-21 | KEEP | ElevenLabs default stays eleven_multilingual_v2 unless owner decides (UP-004). |
| CP-011 | Per-capability provider defaults and custom video endpoint | 21 | 2026-09-22 | KEEP | Every upstream provider/model must be registered here; never take upstream modelAutoSelect/falAiService wholesale. Run test:provider-default |
| CP-012 | Bulk queue, batch guard, autonomous queue, task center | 7 | 2026-09-03 | KEEP | Not in upstream; any adopted fal/BytePlus call should be queueable through these. |
| CP-013 | Electron security guards | 7 | 2026-11-12 | KEEP | New upstream IPC (playback:*) and MCP screenshot output must go through these (UP-019, UP-022). |
| CP-014 | Brand kits and publishing | 4 | 2026-11-19 | KEEP | None upstream. |
| CP-015 | Speed ramp, rough cut, linked selection | 7 | 2026-11-14 | KEEP | Verify speed ramp when porting UP-021/UP-019. |
| CP-016 | Agent/assistant backends (Claude, Codex, Gemini text; project agent tools) | 69 | 2026-10-23 | KEEP | projectAgentTools.ts and its test are textual conflicts; resolve by hand, never take upstream side. |
| CP-017 | Project Hub / worldbuilding / character wardrobe | 165 | 2026-06-16 | KEEP | Hand-merge only; highest conflict file in the dry run. |
| CP-018 | Internationalisation and landing pages | 16 | 2026-06-16 | KEEP | None upstream. |
| CP-019 | Verification scripts and guides | 50 | 2026-06-16 | KEEP+EXTEND | Add verification for each adopted upstream item. |
| CP-020 | Licensing and attribution (NOTICE third-party sections, AUTHORS fix) | 8 | 2026-05-03 | KEEP | Keep upstream copyright lines; append notices for any new upstream dependency (onnxruntime-web, models). |
| CP-021 | Release/versioning identity | 468 | 2026-05-04 | KEEP | Never take upstream version numbers; package.json repository URLs point to custom repo. |

General protection rules for any sync branch: (1) work on `sync/upstream-YYYY-MM-DD` from latest main, never on main; (2) resolve the 33 conflict files by hand, never `--ours/--theirs` on a whole file; (3) after every port rerun provider-defaults UI test and the full `npm test`; (4) keep our package.json version, repository URLs, scripts and the sherpa-onnx/undici dependencies; (5) rebuild tracker MASTER.md; (6) do not push or tag without the owner.

## 6. Limits of this audit

- Upstream clone is shallow (182 commits) but the 31-commit range and merge-base resolve fully; custom history was fetched at depth 3000 (1,555 commits), complete.
- Path-limited `git log` counts follow default history simplification; merge commits can inflate counts slightly.
- Equivalence was judged by tree greps in custom/main (feature names, file existence) and by reading key files; no code was executed and no live app run (the ai-video-studio MCP server was not running).
- merge-tree shows textual conflicts only. Semantic checks (provider routing, defaults, custom video endpoint) are listed as required tests per entry, not performed.
- Depth Anything V2 model licence and fal model terms were not verified offline.
