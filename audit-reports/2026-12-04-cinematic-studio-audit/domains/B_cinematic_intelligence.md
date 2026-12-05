# Domain B: Cinematic Intelligence (libraries, AI Director, Shot model, Prompt compiler, Knowledge-to-execution)

Audit date 2026-12-04. Repo `/home/user/ai-video-production-editor` v3.2.208, branch `claude/gifted-edison-347a1m`. Upstream reference `/home/user/ludwigkienle/ai-video-production-editor` (v3.4.0). Read-only. Findings: `data/findings_B.json` (42 items, IDs B-001..B-042). Matrix: `data/knowledge_integration_matrix.csv` (33 rows).

## 0. Method and limits (read first)

- Counts were produced by bundling each data module with esbuild (`node_modules/esbuild`, assets stubbed as data URLs) and reading `array.length`; where a module uses `import.meta.glob` (styleData*) I counted `id:` entries by grep. JSON seed counts via `python3/node`.
- Integration was proven by grep of import sites (`/<module>(.ts)?['"]` over `src electron scripts server api`, tests excluded) and then reading the call sites. Note most imports use a `.ts` suffix; a naive grep misses them.
- Tests: I ran 14 cinematic test files with `node --test` (cameraRules, emotionCamera, cinematicPresets, shotPresetIds, shotSizesAndLenses, cameraLint, cameraAdvice, directorAgent, directorPlanValidation, promptStyle, filmLook, cuePlan, cinematographyRubric, smartModelRouter): **129 tests, 129 pass, 0 fail**. This is E4 for those modules only. I did not run the full suite or any UI.
- Origin: the merge-base `a368af4` is **not an object in our clone** (`git rev-parse --is-shallow-repository` = true, 231 commits, `git cat-file -t a368af4` fails). Origin below is therefore inferred from (a) presence of the path in upstream v3.4.0 HEAD, (b) `git diff --no-index --shortstat` against the upstream file. "Absent in upstream HEAD" is read as CUSTOM_ADDED (an upstream deletion after the base is unlikely but not excluded). The upstream clone's own log shows `a368af4` = "Merge PR #28" (burst-frame) with shotdesigner commits (c41245c, 73b2e65) *before* it, so shotdesigner/scene/setdesign are UPSTREAM_INHERITED.
- No E5. Nothing here was seen running.

## 1. Executive summary

1. The fork has a large, genuinely custom cinematic knowledge layer (movements 73, lighting 39, shot types 34, film looks 79, emotion table 50, cinematic presets 56, feel controls 20, 150 style looks, world chips 438) that upstream lacks (upstream data dir has 4 of the camera libraries at about half size and none of the others).
2. **Integration is mostly "prompt text only".** Every camera/lens/lighting/shot-type choice becomes a sentence in the image prompt; the video request receives movement + feel text only. The single structured effect is the lens preset's aspect-ratio override (`ProjectHubWorkspace.tsx:12409-12411`).
3. Highest-value defect: the in-app Director apply path writes `motionPrompt: "Camera: <word>"` and never sets `cameraMovementPreset` (`ProjectHubWorkspace.tsx:14418`), although tracker APP-193 is Closed as fixed. Only the MCP agent path (`buildSceneShots`, sole caller `projectAgentTools.ts:2039`) maps words to presets. (B-012, P1)
4. The deterministic cinematic logic that exists (coverage review `directorAgent.ts:192`, cameraLint, Shot Designer 180-degree maths) is not on the main human path: coverage review is MCP-only, lint shows on one Filming card, the 180-degree check lives in the Scene Map. (B-010, B-011, B-024)
5. The Director is LLM-only (Gemini hard-wired), sees 15 of 34 shot types, 7 of 39 lights, 9 movement words, and cannot choose lens or movement preset. (B-013, B-015)
6. Prompt compilation has no structured intent: two overlapping systems (`modelPromptGuides.ts` + `promptStyle.ts`) run in sequence on the standalone pages, and prompt assembly is copied in at least four places in a 22,815-line component. (B-021, B-022)
7. The Shot Designer (UPSTREAM_INHERITED) models sensor, focal length, f-stop, focus distance, camera height, derived moves and axis crossings; only a sentence reaches `ShotPrompt.cameraAngle`. (B-024)
8. A **thin typed Cinematic Knowledge Registry is justified by evidence** (duplicated lens/camera copies, three alias maps, three enum copies, six genre vocabularies, unused structured fields, one drift test that regex-scrapes a component). A vector DB is **not** justified: all lookups are by id/alias over under 1,000 curated entries. (B-040)
9. Gaps with no library at all: composition, weather/time of day, costume/prop vocabulary, SFX/ambience, cut grammar. (B-033, B-034, B-030, B-029)

## 2. Library inventory

Integration classes: 1 doc-only, 2 structured-but-unused, 3 UI-accessible preset, 4 prompt-integrated, 5 AI-Director-integrated, 6 validation-integrated, 7 fully operational (library to UI to prompt to validation to measurement/test). "ID scheme" is what I saw in the data.

| # | Library | Path | Count (method) | ID scheme | Taxonomy | Tests | Class | Origin |
|---|---|---|---|---|---|---|---|---|
| 1 | Camera movements | `src/data/shotPresetIds.ts:44` | 73 (esbuild); 31 with note, 3 caveat | kebab (`dolly-in`) | 9 display groups | `shotPresetIds.test.ts` | 7 for Filming; 5 partial for Director (4 of 9 words map) | CUSTOM_ENHANCED (file absent upstream) |
| 2 | Shot types | `src/data/shotTypeData.ts:47` | 34 (esbuild); upstream about 22 id lines | snake (`medium_closeup`) | flat; mixes size/angle/move/focus | id parity only (`shotPresetIds.test.ts:23`) | 4 | CUSTOM_ENHANCED (+92 lines, no deletions) |
| 3 | Lens | `src/data/cameraData.ts:60` and Hub copy `ProjectHubWorkspace.tsx:1396` | 19 (both identical, compared) | kebab/`24mm` | Spherical/Anamorphic/Specialty | `shotSizesAndLenses.test.ts` | 4 | CUSTOM_ENHANCED, DUPLICATE |
| 4 | Camera bodies | `src/data/cameraData.ts:50`, Hub `:1384` | 9 | kebab | flat | parity test regex-scrapes Hub | 4 | CUSTOM_ENHANCED, DUPLICATE |
| 5 | Lighting | `src/data/lightingData.ts` | 39 (esbuild); upstream about 20 | single words (`golden`, `blue_hour`) | 3 groups (12/13/14) | none on content | 4 | CUSTOM_ENHANCED (+187 lines) |
| 6 | Camera feel | `src/data/cameraFeel.ts` | 20 options (focus 7, stability 6, pace 7) + 13 genre families | kebab | 3 axes | `cameraFeelPrompt.test.ts` | 4 | CUSTOM_ADDED |
| 7 | Emotion to camera | `src/data/emotionCamera.ts:38` | 50 | kebab | flat + aliases | `emotionCamera.test.ts` | 3 (advice card) | CUSTOM_ADDED |
| 8 | Cinematic presets + genre starters | `src/data/cinematicPresets.ts:26,90` | 29 (7 groups) + 27 (9 genres x 3) | kebab | group / genreId | `cinematicPresets.test.ts` | 3 | CUSTOM_ADDED |
| 9 | Camera rules | `src/data/cameraRules.ts:6` | 10 lines | none | flat | `cameraRules.test.ts` | 4 | CUSTOM_ADDED |
| 10 | Film looks | `src/data/filmLookData.ts:41` | 79 (30 complete, 12 palette, 6 atmosphere, 18 film, 5 tonal, 8 optical); 12 clash pairs | kebab | 6 typed layers | `filmLook*.test.ts`, checker tests | **7** | CUSTOM_ADDED |
| 11 | Style looks | `src/data/styleData.ts:341`, `styleDataExtra.ts` | 150 = 51 + 99; `userStylePresets.json` = 0 | kebab | 12 groups | `styleDataExtra.test.ts` | 3-4 | CUSTOM_ENHANCED (base 51 upstream) |
| 12 | Production formats | `src/data/productionFormats.ts:14` | 13 | kebab | flat | none | 3-4; 5 fields unused | CUSTOM_ENHANCED (+97 lines) |
| 13 | Commercial subjects | `src/data/commercialSubjects.ts` | 6 | kebab | flat | `commercialSubjects.test.ts` | 5 (Director rules) | CUSTOM_ADDED |
| 14 | Director personas | `ProjectHubWorkspace.tsx:656` | 6 + custom | kebab | flat | id-list drift test | 4 | CUSTOM_ENHANCED |
| 15 | Creative DNA | `src/services/creativeDnaService.ts:31` | 7 modes x 6 axes | enum strings | modes + axes | `creativeDna*` | 4 (LLM guidance only) | UPSTREAM_INHERITED (diff empty) |
| 16 | World chips | `src/data/worldChipLists.ts` | genre 150, tone 61, era 60, archetype 62, tech 40, magic 45, blend 20 | label strings | 7 lists, grouped | `worldChipLists.test.ts` | 4 | CUSTOM_ENHANCED |
| 17 | World presets | `worldbuildingPresets.ts`, `worldPresetsExtra.ts`, `worldTemplatesExtra.ts` | env 68+50, faction 62+47, region 78+60, template 42+31, glossary 10+4 | kebab | by group / category | `worldPresets.test.ts` | 3-4 | CUSTOM_ENHANCED |
| 18 | Character sheet | `src/services/characterSheetPrompts.ts:14-69` | 32 expressions (18 + 14), 12 poses, 3 turnaround views | label strings | core/more | `characterSheetPrompts.test.ts` | 4 | CUSTOM_ADDED |
| 19 | Transitions | `src/types.ts:582`, `cuePlan.ts:6` | 14 | enum | flat | `cuePlan.test.ts` | 4 (regex word map) | UPSTREAM base, CUSTOM extended |
| 20 | Caption styles | `src/captionStyles/captionStyles.ts` | 35 | kebab | groups | `captionStyles.test.ts` | 3 | CUSTOM_ADDED (dir absent upstream) |
| 21 | Script Generator library | `src/scriptgen/seed/librarySeed.json` | niches 26, structures 22, styles 100 (7 groups), variations 20, frame rules 3 | kebab | niche to structure | many `src/scriptgen/*.test.ts` | 4-6 | CUSTOM_ADDED (132 files, none upstream) |
| 22 | Music styles | `src/scriptgen/music.ts:9` | 8 starters | kebab | 4 groups | `music.test.ts` | 4 | CUSTOM_ADDED |
| 23 | Shot Designer stage model | `src/scene/stageModel.ts` | sensors 6, shot sizes 8, moves 8 | enums | n/a | `blocking.test.ts`, `render.test.ts` | 3 (own workspace) | UPSTREAM_INHERITED |
| 24 | Asset packs (3D) | `src/data/assetPacks.ts` | 15 id lines | kebab | by type | `assetPacks.test.ts` | 3 (Set Design) | UPSTREAM_INHERITED |
| 25 | Film Look Bible doc | `docs/FILM_LOOK_BIBLE.md` (151 lines) | generated from #10 by `scripts/write-film-look-bible.mjs` | n/a | n/a | `filmLookBible.test.ts` | 1 (doc, but generated and tested) | CUSTOM_ADDED |
| 26 | Plans | `future-improvements/40, 41, 49` | 1,090-entry library and 240-recipe library were *analysed*, not imported | n/a | n/a | n/a | 1 | CUSTOM_ADDED |

Duplicates/conflicts found: 19 lens prompts identical in two files (B-003); 51 base looks vs 100 Script Generator styles (B-006); six genre vocabularies (B-031); shot types containing movement and focus concepts (B-002); `DIRECTOR_SHOT_TYPES` includes `portrait` which is not a shot type id (it resolves only through the Hub's `SHOT_TYPE_ALIASES`, `ProjectHubWorkspace.tsx:871`).

### 2.1 Importers (proof of integration)

| Library | Importers (non-test) |
|---|---|
| cameraData | `components/LensSelection.tsx`, `workspaces/ImageGenerationWorkspace.tsx` (Hub uses its own copy) |
| shotTypeData / lightingData | `components/ShotTypeSelection.tsx`, `LightingSelection.tsx`, Image page, Project Hub |
| shotPresetIds | 12+ files: cameraLint, cameraAdvice, cameraMovementPrompt, projectAgentTools, projectPackage, guidePresets, cinematicPresetApply, script-generator tabs, `scriptgen/shots.ts`, checker |
| filmLookData | `components/FilmLookPanel.tsx`, `services/filmLook.ts`, `filmLookBible.ts`, `scriptgen/bible.ts` |
| emotionCamera | **only** `services/cameraAdvice.ts` |
| cameraRules | `scriptgen/shots.ts`, `utils/directorAgent.ts`, `utils/motionPromptRequest.ts` |
| cinematicPresets | `components/CinematicPresetPicker.tsx`, `services/cinematicPresetApply.ts` |
| cameraFeel | `CameraFeelControls.tsx`, `cameraFeelPrompt.ts`, `projectPackage.ts`, `scriptgen/shotIds.ts` |
| productionFormats | Image, Video, Project Hub, `types.ts` |
| worldTemplatesExtra | `worldbuildingPresets.ts` only (indirect) |
| directorPersonaIds | `projectPackage.ts`, `scriptgen/shotIds.ts` |
| NodeWorkspace.tsx | imports **none** of the camera/lens/shot-type/lighting/movement libraries |
| VideoGenerationWorkspace.tsx | imports none of them either (movement presets only in Project Hub) |

## 3. Coverage against the requested taxonomy

| Area | What exists (cite) | Verdict |
|---|---|---|
| Shot sizes | 34 shot types incl. ECU, CU, MCU, medium, cowboy, medium long, full body, wide, extreme wide (`shotTypeData.ts`); Shot Designer has 8 derived sizes (`stageModel.ts:83`) | Covered, but one flat axis (B-002) |
| Angles | low/high/overhead/dutch/worm's eye/knee/waist as shot types; free-text `cameraAngle`; numeric yaw/pitch (`types.ts:1660`) | Partial; no horizontal-angle/profile field besides yaw |
| Movements | 73 presets, 9 groups, second movement, pace and stability controls | Strong |
| Lens/focal | 19 lenses + camera bodies (text); Scene Map has numeric focal and sensors | Library OK, numerics absent from `ShotPrompt` (B-018) |
| Composition | 3 shot types + regexes in the critique rubric (`cinematographyRubric.ts:20`) | **Missing** (B-033) |
| Lighting | 39 presets | Covered as single choice (B-004) |
| Colour | 79 film looks (palette 12, tonal 5, film 18), 150 style looks | Strong; per-shot grade only via film-look override |
| Genres/niches | 150 genre chips, 9 starter genres, 13 feel families, 26 niches, 13 formats | Rich but fragmented (B-031) |
| Emotions/body language | 50 emotion recipes; 32 face expressions + 12 poses on character sheets; character notes reach prompts (APP-205) | Emotion to camera advice-only (B-007); body language is per-character prompt text |
| Costume/props/set | Per-character outfits, per-project props, 118 environment presets | No costume/prop catalogue (B-034) |
| Weather/atmosphere | Atmospheric lights (fog, mist, overcast, volumetric), 6 film-look atmosphere layers | No weather/time/season control (B-034) |
| Editing/transitions | 14 transitions, speed ramp types, cue-word mapping (`cuePlan.ts:6`) | Transition list only; no cut grammar (B-029) |
| Sound/music | 8 music styles, per-shot music/SFX notes, Cue Plan generation | Thin (B-030) |

## 4. AI Director and cinematic reasoning

### 4.1 What is deterministic, what is LLM

| Component | Kind | Evidence | Notes |
|---|---|---|---|
| Scene split, shot count (`targetShotCount` = length/350 clamped 3-14) | Deterministic | `utils/directorScenes.ts:100` | Also microdrama 1 shot / 6 s (`directorAgent.ts:112`) |
| Cast/location/prop matching per scene | Deterministic | `directorAgent.ts:60-110` | Word matching, tested |
| Shot-list writing (type, light, angle, move, prompt, rationale) | LLM (Gemini, JSON schema) | `geminiService.ts:4225-4262`, `4403-4560` | `getAiClient()` hard-wired; rules are prose |
| Coverage rules | Prompt text **and** deterministic review | `DIRECTOR_COVERAGE_RULE` `directorAgent.ts:16`; `reviewScene` `:192` | Review is MCP-only (B-011) |
| 180 line, screen direction | Prose in `CAMERA_RULES` | `cameraRules.ts:7-8` | No deterministic check (B-009, B-010) |
| Opposite-movement warnings | Deterministic | `cameraLint.ts:34-44,59-90` | Filming card only |
| Eyelines, shot-reverse-shot, 30-degree | Nothing pre-render; LLM-vision post-render only | `autoCutService.ts:796-799` (Edit workspace) | See B-028 |
| Pacing | Format rules text (microdrama only is numeric) | `directorAgent.ts:27-44` | |
| Emotion to camera | Deterministic lookup, display only | `cameraAdvice.ts:40` | Not given to Director (B-007) |
| Persona / Creative DNA | Style words / guidance text | `ProjectHubWorkspace.tsx:656`, `creativeDnaService.ts:222` | No structural bias (B-016, B-017) |
| Director plan validation | Deterministic | `directorPlanValidation.ts:25-80` | Does not check preset ids; defaults silently (B-014) |

### 4.2 What should be deterministic vs LLM (recommendation)

- Deterministic: beat/scene to coverage skeleton, shot-size progression, axis/side bookkeeping, 30-degree and size-jump rules, opposite-move and speed-effect conflicts, id validation and alias resolution, transitions from cut type, QA conformance of size vs request.
- LLM: reading subtext, choosing which beat deserves an insert/reveal, writing the shot prompt in the film's voice, rationale text, creative camera ideas inside a constrained id vocabulary, post-render visual verification.
- Pattern: deterministic skeleton, LLM enrichment, deterministic validator, LLM verifier (matches the film-look module's own architecture).

### 4.3 Confirmed Director defects

- **B-012** in-app apply loses the movement preset (`ProjectHubWorkspace.tsx:14418`).
- **B-013** vocabulary subset and three copies (`directorAgent.ts:11-13`, inline lists in `generateViMaxStoryboard` `geminiService.ts:4562+`, schema). The older chunk Director does not carry `DIRECTOR_CAMERA_RULES` (only `:4436`, scene-by-scene).
- **B-014** `validateDirectorTreatment` defaults `shotTypePresetId='medium'`, `lightingPresetId='natural'`, `cameraAngle='eye-level'` (`directorPlanValidation.ts:55-57`) without checking ids; `normalizeShotPresetFields` (`shotPresetIds.ts:216`) only covers camera, lens and movement.

## 5. Universal shot model vs the professional field list

Source: `ShotPrompt` at `src/types.ts:1660`.

| Professional field | In `ShotPrompt`? | Reaches the request? |
|---|---|---|
| Shot identity (number, scene, label, slugline) | yes | n/a |
| Shot size / type | `shotTypePresetId` | image prompt text only |
| Vertical/horizontal angle | `cameraAngle` (text), `cameraYaw/Pitch` | image prompt text (`formatCameraAngleHintFromAngles`); yaw also selects reference views (`:7321`, `:12357`) |
| Camera body | `cameraPresetId` | image prompt text (stripped under style lock) |
| Lens | `lensPresetId` | text + **aspect-ratio override** (the only structured effect) |
| Focal length number, sensor, aperture, DOF | none (Scene Map has them: `stageModel.ts:27-36`) | no |
| Focus behaviour | `focusStyle` (7 options) | video motion prompt text |
| Movement preset, second movement | `cameraMovementPreset(2)` | video motion prompt text |
| Movement path/speed/curve | `cameraPace` only (text) | text |
| Stability | `cameraStability` | text |
| Composition | none | no |
| Character direction (blocking, eyeline, screen side) | none; character notes/motion lines via `characterPromptNotes` | video prompt text |
| Environment | `environment`, context references | reference images + text |
| Lighting | `lightingPresetId` | image prompt text only; not in video prompt |
| Colour/film look | `filmLookOverride` | text (project level + override) |
| Generation constraints | `leaveOut`, never-show list via `worldLook.never`; `motionControl*`, `openPose*`, `sketchUrl` | negatives per family; sketch/pose as image inputs (structured) |

Control-to-request trace (image): `ProjectHubWorkspace.tsx:12408-12464` builds `[style, core, shotType, lighting, cameraAngle, camera+lens, aspect, yaw/pitch hint, triggers, context bits].join('. ')` then `adaptPromptForModel` at `:12474`. Video: `:13490-13560` builds motion prompt = writer output + `applyCameraMovementsToPrompt` + `applyCameraFeelToPrompt` + persona + aspect + continuity sentence + audio line, then `adaptPromptForModel`. Shot type, lens, camera and lighting are **not** included (grep of lines 13480-13700). Findings B-018, B-019.

Shot Designer to shot: `syncStoryboard` (`storyboardLink.ts:33-83`) sets `cameraAngle` (a sentence with size, mm, height, angle label), a "Camera plan:" analysis note, composition sketch (`sketchUrl`). It does not set `lensPresetId` or `shotTypePresetId`. `fStop`/`focusDistanceM` leave the stage model only toward the Set Design properties panel and the FX optics lab (grep), never toward generation (B-024).

## 6. Prompt compiler

| Question | Answer (evidence) |
|---|---|
| Is there a model-independent structured intent? | **No.** Prompts are strings joined from fields (`ProjectHubWorkspace.tsx:12454`). |
| Provider-specific compile step? | Yes, but string-to-string: `adaptPromptForModel` (`promptStyle.ts:324`, 17 recipes) classifies sentences by regex into slots (`text, subject, camera, lighting, style, aspect, audio, reference, continuity, negative`) and reorders per family. Second system `structurePromptForModel` (`modelPromptGuides.ts:267`, 13 guides) used only on Image/Video pages. |
| Conflicts/duplication | Standalone pages apply both in sequence (`ImageGenerationWorkspace.tsx:1117` then `:2480`; `VideoGenerationWorkspace.tsx:1247` then `:1268`). Assembly copied: Hub storyboard `:12454`, angle re-render `:12904-12930`, inspector preview `:15718`, filming aspect `:7507`, Image page `:1107`, Video page `:1243`. |
| Length limits | `maxWords` yields a note only (`modelPromptGuides.ts:345`); no truncation or provider char limit in `promptStyle.ts` (grep for truncate/slice found none). |
| Negative prompts | Per family: `--no` parameter, `Avoid:` sentence, or dropped; picture-term filter protects against rule text becoming drawn objects (APP-105). `leaveOut` field per shot. |
| Provenance | `MediaItem.prompt` plain text (`types.ts:150`); no intent snapshot, no per-library attribution. |
| Per-model knowledge | `RECIPES` and `PROMPT_GUIDES` encode ordering, negatives, camera brackets (Hailuo), audio cues; plus movement `note`s from live tests (31). |

Upstream reference: `src/utils/shotVideoPrompt.ts` (186 lines, UPSTREAM_NEW) defines an 11-block video prompt guide, FOV steps, complexity budget and `lintShotVideoPrompt`; absent here (B-026).

## 7. Knowledge-to-execution matrix

Status vocabulary requested: Fully integrated / Partially / Hardcoded / Manual / Documentation only / Disconnected / Missing / Unverified. Full CSV: `data/knowledge_integration_matrix.csv`.

| Consumer | Status | Evidence | What it uses / misses |
|---|---|---|---|
| AI Script Writer | **Partially integrated** | `scriptgen/shots.ts:376-383`, `checker/core.ts:293` | Gets camera rules and every preset id; ids validated; camera grammar not checked; no emotion table |
| AI Director | **Partially (LLM, subset)** | `geminiService.ts:4429-4436`, `directorAgent.ts:11-13` | 15/34 types, 7/39 lights, 9 words; no lens, no emotion, no DNA bias |
| Scene Breakdown | **Fully integrated (deterministic)** | `directorScenes.ts:100`, `directorAgent.ts:150` | Heuristic count only |
| Shot Designer | **Partially** | `shotGeometry.ts:232`, `storyboardLink.ts:24` | Real maths, one-way text export |
| Camera Director (Filming card) | **Fully integrated within Filming** | `CinematicPresetPicker`, `CameraAdviceNotes`, `CameraFeelControls` | Text-only effect; advice not propagated upstream |
| Character Studio | **Partially** | `characterSheetPrompts.ts`, `characterPromptNotes.ts` | 32 expressions, 12 poses to prompts; no link to emotion/camera |
| Storyboard | **Partially** | `ProjectHubWorkspace.tsx:12454` | All pickers reach text; no validation gate |
| Prompt Compiler | **Hardcoded / duplicated** | `promptStyle.ts:324`, `modelPromptGuides.ts:267` | No structured intent |
| Model Router | **Hardcoded** | `modelAutoSelect.ts:138,188` | Keyword categories; format-preferred models unused |
| Node Space | **Disconnected** | no imports | No camera/lens/lighting nodes |
| Image Gen | **Fully (text)** | `ImageGenerationWorkspace.tsx:1107` | Mini-tile pickers, double shaping |
| Video Gen | **Partially** | `VideoGenerationWorkspace.tsx:1243`; Hub `:13490` | Standalone page lacks movement/lens; Hub is text-only |
| Continuity | **Partially (LLM-vision)** | `autoCutService.ts:796`, `visualContinuity.ts:35` | Post-render, paid; no pre-render axis data |
| AI Editor | **Partially / limited** | `roughCut.ts:1`, `cuePlan.ts:6` | Narration-driven; no shot-size cut logic |
| Sound | **Partially** | `music.ts:9`, `CuePlanPanel.tsx:77` | 8 styles + free text; generation spends credit |
| Quality Inspector | **Partially** | `shotChecks.ts:18-68`, `cinematographyRubric.ts:46` | Audio/text/age; no framing conformance |

## 8. Cinematic Knowledge Engine: is it needed?

Evidence that a registry is needed (each from source above): lens/camera copy in the Hub (B-003); three alias mechanisms (B-014); three enum copies (B-013); six genre vocabularies (B-031); structured fields no one reads (B-032); emotion table unreachable from the Director (B-007); a drift test that regex-scrapes a 22.8k-line component (`shotPresetIds.test.ts:19`); stale comments (B-042).

Recommendation (B-040, P2/L): **Cinematic Knowledge Registry**, plain TypeScript data, no database.
- Typed entries `{id, aliases, axis/taxonomy, promptPhrases per model family, conflictsWith, requires, modelNotes, tests}`; resolver `resolve(field, value)` used by hub, Director, importer, checker and agent tools.
- Generated docs and a coverage report (consumers per library) following the Film Look Bible pattern.
- Compatibility/conflict tables (movement pairs, clash pairs) as data so cameraLint reads them.
- Retrieval is deterministic id/alias lookup over under 1,000 entries; **no vector DB, no embeddings** needed. If semantic search over user libraries is ever wanted, the existing Gemini embedding service could be reused, but nothing in this domain demands it.

## 9. Upstream comparison

| Item | Upstream v3.4.0 | Ours | Action |
|---|---|---|---|
| shotdesigner, scene, setdesign | present (21/3/18 files) | present (22/3/18); small diffs (shotGeometry 24/24, storyboardLink 9+/6-, stageModel 3/3) | KEEP; integrate output (B-024) |
| `src/previs` (3D previs, 1,164 lines) | present (commit 096000a) | absent | Evaluate `staging.ts` only (B-025) |
| `src/utils/shotVideoPrompt.ts` | present (commit a52a664) | absent | Port lint/budget (B-026) |
| lighting/camera/shotType/style/format data | smaller subsets | supersets (+187, +17, +92 lines etc.) | KEEP ours |
| `smartModelRouter.ts`, `modelPromptGuides.ts`, `creativeDnaService.ts`, `shotContextComposer.ts` | identical to ours (empty diff) | same | no change |
| `directorAgent.ts` | 285 lines | 308 (+26/-3) | ours adds format/coverage logic; preserve |
| `promptStyle.ts` | 365 | 450 (+91/-6) | ours adds style lock/banners; preserve |
| `src/playback`, 3D compositing, photo editor | present upstream | absent | outside Domain B |
| 31 upstream-only commits: previs, playback/render cache, Photo editor, Fusion 3D, Higgsfield skills, character sheets and acting prompts, sound separation | n/a | n/a | not audited beyond cinematic files |

## 10. Preserve list (do not overwrite during merges or refactors)

| Asset | Origin | Path |
|---|---|---|
| Camera movement library (73, tested notes) | CUSTOM_ENHANCED | `src/data/shotPresetIds.ts`, `src/services/cameraMovementPrompt.ts`, `customMovements.ts` |
| Film look system (79 looks, clash table, drift check, Bible generator) | CUSTOM_ADDED | `src/data/filmLookData.ts`, `src/services/filmLook*.ts`, `shotFilmLook.ts`, `docs/FILM_LOOK_BIBLE.md`, `scripts/write-film-look-bible.mjs` |
| Emotion to camera table (50) | CUSTOM_ADDED | `src/data/emotionCamera.ts` |
| Cinematic presets and genre starters (56) | CUSTOM_ADDED | `src/data/cinematicPresets.ts`, `src/services/cinematicPresetApply.ts` |
| Camera rules, lint and advice | CUSTOM_ADDED | `src/data/cameraRules.ts`, `src/services/cameraLint.ts`, `cameraAdvice.ts` |
| Camera feel (focus/stability/pace) | CUSTOM_ADDED | `src/data/cameraFeel.ts`, `src/services/cameraFeelPrompt.ts` |
| Lighting 39, shot types 34, lenses 19, 150 looks, formats 13 | CUSTOM_ENHANCED | `src/data/lightingData.ts`, `shotTypeData.ts`, `cameraData.ts`, `styleData*.ts`, `productionFormats.ts` |
| Director coverage review, plan validation, format rules | CUSTOM_ENHANCED/ADDED | `src/utils/directorAgent.ts`, `directorPlanValidation.ts`, `commercialSubjects.ts` |
| Prompt shaping extensions (style lock, banner words, picture-term filter) | CUSTOM_ENHANCED | `src/services/promptStyle.ts`, `styleLock.ts` |
| Cinematography rubric (composition-aware critique) | CUSTOM_ADDED | `src/utils/cinematographyRubric.ts` |
| Quality checks (audio peaks, card text, age) | CUSTOM_ADDED | `src/services/shotChecks.ts` |
| Cue plan and timeline placement | CUSTOM_ADDED | `src/services/cuePlan.ts`, `cueTimeline.ts` |
| Script Generator library, checker, music styles | CUSTOM_ADDED | `src/scriptgen/**` (132 files), `seed/librarySeed.json` |
| World chip lists and presets | CUSTOM_ENHANCED | `src/data/worldChipLists.ts`, `worldbuildingPresets.ts`, `worldPresetsExtra.ts`, `worldTemplatesExtra.ts` |
| Character sheet prompts (32 expressions, poses) | CUSTOM_ADDED | `src/services/characterSheetPrompts.ts` |
| My movements / My lenses | CUSTOM_ADDED | `src/services/customMovements.ts`, `customLenses.ts`, `projectCustomCamera.ts` |
| Caption styles (35) | CUSTOM_ADDED | `src/captionStyles/` |
| Shot Designer + Scene Map | UPSTREAM_INHERITED | `src/shotdesigner/`, `src/scene/` (merge carefully) |

## 11. Recommended sequence (priority order)

1. P1: B-012 fix in-app Director movement mapping; add test on the apply path; reopen APP-193 (tracker rule).
2. P2 quick wins (S): B-011 show `reviewStoryboard` in the Director panel; B-014 unified resolver and unknown-id warnings; B-038 run cameraLint in the generator checker; B-041 library-integrity tests; B-003 de-duplicate lens/camera.
3. P2 structural (M-L): B-018 CameraIntent on `ShotPrompt` (remember `fieldGuide.ts` per CLAUDE.md), B-024 Shot Designer to ShotPrompt, B-013 registry-generated Director enums, B-022 extract prompt assembly, B-040 registry.
4. P2/XL: B-021 intent-to-compile redesign with golden tests.
5. P3: B-015 deterministic coverage planner, B-016/B-017 persona and DNA to structured defaults, B-020/B-037 capability flags and routing, B-026 port lint, B-027 shot-size conformance check, B-029/B-030 cut grammar and sound taxonomy, B-033/B-034 composition and weather/costume lists.
6. P4: B-025 evaluate previs staging.

## 12. Findings index (data/findings_B.json)

| ID | Title (short) | Status | Prio | Type |
|---|---|---|---|---|
| B-001 | Movement library 73 | VERIFIED_COMPLETE | P2 | confirmed |
| B-002 | Shot type conflation | LIMITED | P2 | confirmed |
| B-003 | Lens/camera duplicate in Hub | DUPLICATE | P2 | confirmed |
| B-004 | Lighting single-choice | LIMITED | P2 | confirmed |
| B-005 | Film look best integrated | VERIFIED_COMPLETE | P3 | confirmed |
| B-006 | 150 looks vs 100 styles | DUPLICATE | P3 | confirmed |
| B-007 | Emotion table advice-only | PARTIAL | P2 | confirmed |
| B-008 | Cinematic presets | VERIFIED_COMPLETE | P3 | confirmed |
| B-009 | Camera rules prompt-only | PARTIAL | P2 | confirmed |
| B-010 | cameraLint narrow | PARTIAL | P2 | confirmed |
| B-011 | Coverage review MCP-only | DISCONNECTED | P2 | confirmed |
| B-012 | In-app Director drops movement preset | BROKEN | P1 | confirmed |
| B-013 | Director vocabulary subset | LIMITED | P2 | confirmed |
| B-014 | Validation ignores preset ids | PARTIAL | P2 | confirmed |
| B-015 | Director LLM-only | LIMITED | P3 | opportunity |
| B-016 | Personas/DNA advisory | PARTIAL | P3 | opportunity |
| B-017 | DNA not wired to camera/edit | DISCONNECTED | P3 | opportunity |
| B-018 | ShotPrompt field gaps | MISSING | P2 | confirmed |
| B-019 | Controls text-only; video gets none | LIMITED | P2 | confirmed |
| B-020 | No native camera params/capabilities | MISSING | P3 | opportunity |
| B-021 | Two competing compilers | DUPLICATE | P2 | confirmed |
| B-022 | Assembly duplicated | DUPLICATE | P2 | confirmed |
| B-023 | Length/negatives/provenance | PARTIAL | P2 | opportunity |
| B-024 | Shot Designer dead-end | IMPLEMENTED_UNTESTED | P2 | confirmed |
| B-025 | Upstream previs | MISSING | P4 | opportunity |
| B-026 | Upstream shotVideoPrompt | MISSING | P3 | opportunity |
| B-027 | QA lacks cinematic conformance | PARTIAL | P3 | opportunity |
| B-028 | Continuity after render only | PARTIAL | P3 | opportunity |
| B-029 | Editor lacks cut grammar | LIMITED | P3 | opportunity |
| B-030 | Sound taxonomy thin | LIMITED | P3 | opportunity |
| B-031 | Six genre vocabularies | DUPLICATE | P2 | confirmed |
| B-032 | Five unused format fields | PLACEHOLDER | P3 | confirmed |
| B-033 | No composition library | MISSING | P2 | opportunity |
| B-034 | No weather/costume/prop lists | MISSING | P3 | opportunity |
| B-035 | Worldbuilding libraries | VERIFIED_COMPLETE | P4 | confirmed |
| B-036 | Node Space/Video page lack controls | DISCONNECTED | P3 | confirmed |
| B-037 | Router ignores cinematic needs | LIMITED | P3 | opportunity |
| B-038 | Generator checker lacks grammar | PARTIAL | P2 | confirmed |
| B-039 | Feel controls and custom libs | VERIFIED_COMPLETE | P3 | confirmed |
| B-040 | Knowledge Registry | PARTIAL | P2 | opportunity |
| B-041 | Library tests gap | PARTIAL | P2 | confirmed |
| B-042 | Stale comments | DEPRECATED | P3 | confirmed |

Tracker cross-check (per CLAUDE.md): rows to add or reopen if the owner accepts these findings: APP-193 (reopen, in-app path), new rows for B-011, B-018, B-021, B-040. I did not edit the tracker (read-only audit).

## 13. Unknowns / not inspected

- Not run: full `npm test`, typecheck, build, Electron. Only 14 test files executed (129 pass). `blocking.test.ts`, `storyboardLink.test.ts`, `render.test.ts`, `characterSheetPrompts.test.ts`, `worldPresets.test.ts` exist but I did not run them.
- Not read in depth: `ProjectHubWorkspace.tsx` beyond the cited ranges (22,815 lines); `geminiService.ts` outside the Director, motion-prompt and critique regions; `projectAgentTools.ts` beyond director/shot tools; `electron/` main-process provider code; per-provider request bodies in `falAiService.ts`, `replicateService.ts`, `xaiService.ts` (I only grepped for camera parameters); `modelCapabilityRegistry.ts` (grepped, not read); `NodeWorkspace.tsx` internals (grep only); sound-pro, edit-pro and color-pro workspaces; `previs` and upstream `shotVideoPrompt.ts` (headers only); caption styles internals; `scriptgen` beyond shots/music/niche/checker files.
- Origin determination relies on upstream HEAD comparison because the merge-base object is missing from this shallow clone; items labelled UPSTREAM_INHERITED may have been modified by custom commits I cannot enumerate (e.g. `shotGeometry.ts` has a 24-line difference whose cause I did not inspect).
- Visual/quality claims (e.g. whether a movement works in a given video model) rely on tracker notes (APP-196, plan 40) not on my observation.
- The Gemini embedding based continuity memory and reference ranking were not traced.
- No cost, latency or model-quality measurements were made; nothing was run against a provider.
