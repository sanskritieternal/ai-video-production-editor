# Domain E: Editing, Audio, Color/Finishing, Render/Export/Interop, Media management

Auditor: specialist E. Repo: /home/user/ai-video-production-editor, version 3.2.208, branch claude/gifted-edison-347a1m. Read-only. Findings: `data/findings_E.json` (40 findings, E-001 to E-040).

## 0. Method, evidence and caveats

- Ground truth read first: `tracker/APP.md` (301 lines), `CHANGELOG.md` (3,367 lines), `docs/CAPABILITY_MAP.md` (95 lines). The tracker is almost entirely about the Script Generator and prompt/reference pipeline; it contains no row for any Edit, Export, Color or interchange gap listed below. Rows that do touch this domain: APP-028/197/200 (transitions), APP-046/048 (export to timeline), APP-056/059/061 (post-render checks, disk-space, per-clip audio), APP-121/150/206/215/219 (film look), APP-155/208/211/262 (captions), APP-134/143/136/138/144/145 (voices, Whisper), APP-054/062 (ElevenLabs/music key-blocked), APP-283 (listed-but-unwired providers).
- Every claim below was traced UI -> state -> service -> IPC -> ffmpeg/render where a path exists; where I only read a type or a button, the finding says so.
- Tests I actually ran (node 22.23.5, `node --test`): `src/workspaces/export-pro/interchangeCompatibility.test.ts`, `preflight.test.ts`, `src/workspaces/cut-pro/editOps.test.ts`, `src/workspaces/edit-pro/editOps.test.ts`, `src/utils/historyState.test.ts`: 50 tests, 50 pass, 0 fail. `electron/export-render.test.js`: 8 tests, all SKIPPED (the `ffmpeg-static` binary is not present in `node_modules`; `/usr/bin/ffmpeg` exists but the harness looks for the packaged one). `electron/export-speed-ramp.test.js` + `electron/sound/mixdown.test.js`: 10 tests, 1 pass, 9 skipped for the same reason. So every ffmpeg-dependent claim is E3 (traced), not E4-run, and nothing here is E5.
- Test inventory: 494 test files in `src` + `electron` (find). 91 `electron/*.test.js` files of 180 `electron/*.js`-class files (89 non-test `electron/*.js`).
- No ffmpeg render was run; no paid provider was called; no secret was opened.
- Origin method. The merge-base `a368af4` is not an object in this checkout (`git cat-file -t a368af4` fails: shallow clone, 231 commits). So origin was derived by comparing blob hashes against upstream HEAD (v3.4.0, `fbfd0d5`): IDENTICAL = UPSTREAM_INHERITED; DIFFERS = SHARED_MODIFICATION (cannot separate fork changes from upstream's 31 later commits); ABSENT upstream = CUSTOM_ADDED. Where upstream HEAD has something we lack, UPSTREAM_NEW.

### Origin table for the main files (vs upstream v3.4.0)

| File | Ours (lines) | Upstream (lines) | Origin |
|---|---|---|---|
| `src/utils/autoCutLocal.ts` | identical | identical | UPSTREAM_INHERITED |
| `src/services/autoCutService.ts` | 1033 | 1016 | SHARED_MODIFICATION |
| `src/services/roughCut.ts` | 342 | absent | CUSTOM_ADDED |
| `src/workspaces/EditWorkspace.tsx` | 2499 | 2545 | SHARED_MODIFICATION (upstream adds render cache, 2.39:1, clip enable, P fullscreen) |
| `src/workspaces/TrimWorkspace.tsx` (Cut page) | 716 | 716 | SHARED_MODIFICATION (tiny) |
| `src/workspaces/ExportWorkspace.tsx` | 619 | 593 | SHARED_MODIFICATION |
| `src/workspaces/VoiceStudioWorkspace.tsx` | 1917 | absent | CUSTOM_ADDED |
| `electron/ffmpeg-handler.js` | 1955 | 1806 | SHARED_MODIFICATION (+149 lines: text, transitions, speed ramp, captions, bumpers) |
| `electron/export-settings.js` | 554 | 443 | SHARED_MODIFICATION |
| `electron/export-extras.js`, `speed-ramp.js`, `edge-tts.js`, `azure-tts.js`, `caption-fonts.js`, `batch-guard.js`, `trash-guard.js`, `project-file-recovery.js`, `project-asset-writer.js`, `nodes-finishing.js` | present | absent | CUSTOM_ADDED |
| `src/captionStyles/*` (captionStyles.ts, exportCaptions.ts, assFilter.ts, ...) | 10 files, 1,407 lines | absent | CUSTOM_ADDED |
| `electron/fx-bake.js`, `audio-mastering-runtime.js`, `audio-remaster-runtime.js` | identical | identical | UPSTREAM_INHERITED |
| `src/fx/bake.ts` | 308 | 308 | SHARED_MODIFICATION (tiny) |
| `src/workspaces/sound-pro/engine/mixEngine.ts` | identical | identical | UPSTREAM_INHERITED |
| `electron/sound/mixdown.js` | 197 | 197 | SHARED_MODIFICATION |
| `src/utils/fcpxmlExport.ts`, `openTimelineIOExport.ts`, `openTimelineIOImport.ts`, `lut.ts`, `colorGrading.ts`, `vfxHandoffManifest.ts`, `color-pro/cubeExport.ts` | identical | identical | UPSTREAM_INHERITED |
| `src/workspaces/export-pro/interchangeCompatibility.ts` | 92 | absent | CUSTOM_ADDED |
| `src/utils/historyState.ts` | 71 | 61 | SHARED_MODIFICATION (history cap) |
| `src/components/PreviewPlayer.tsx` | 1255 | 496 | SHARED_MODIFICATION (upstream moved compositing to `src/playback/compositor.ts`) |

Directory sizes (files, non-test TS/TSX LOC from `find|wc`): `src/workspaces/edit-pro` 27 files / 3,942; `cut-pro` 10 / 1,923; `media-pro` 6 / 1,987; `sound-pro` 24 / 5,583; `color-pro` 20 / 2,930; `export-pro` 17 / 2,603 (upstream 13 files); `upscale-pro` 12 / 2,634; `fusion-pro` 10 / 2,346; `fusion-shared` 18 / 1,991; `fusion-ae` 8 / 4,088; `fusion-nuke` 3 / 537; `photo-pro` 27 / 3,181; `src/fx` 153 files / 10,598 LOC (identical file count to upstream, 153). The repo-root `workspaces/` folder (EditWorkspace 400 lines, GradingWorkspace 339, etc.) is not imported by `src` (`grep` found only `./workspaces/EditWorkspace` in `src/App.tsx:102` resolving to `src/workspaces`); I treat it as a stale duplicate (see Unknowns).

## 1. Executive summary (domain E)

1. The fork's finishing pipeline is real but has a hard parity cliff: GPU FX stacks and colour-node grades are baked through the same WebGL renderer as the preview (E-003), yet four clip-level features the preview draws (chroma key, blend modes, custom `.cube` LUT, opacity keyframes) make the HQ ffmpeg export throw (E-001), and halation/bloom are silently dropped (E-002). Parity is true for the FX engine and false for the legacy clip filters.
2. Interchange is the weakest area relative to its stated purpose: six formats exist but FCPXML/OTIO are blocked by any transition, speed change, effect, text, transform or gain, and FCPXML allows one track (E-007). No EDL, AAF, Premiere XML or caption sidecar exists (E-008). Target-app import was never run (E-009). Both exporters are byte-identical to upstream.
3. There is no sequence frame rate: 24 fps is hard-wired for timecode and snapping, export rounds fps to an integer, so 23.976/29.97/drop-frame do not exist (E-014). This is the largest blocker for professional conform.
4. Audio has an unusually strong mixer engine shared by preview and export (E-024) and strong custom voice/dub/caption stacks (E-026, E-027), but no loudness target in export (E-006), no explicit audio policy (narration-only etc.) at project/scene/shot level (E-023), and two divergent audio render paths (E-005).
5. AI-native editing is mostly real: offline silence/scene/filler removal (E-020), Gemini Auto Cut (cloud, paid) and a custom rough-cut assembler (E-021). Pacing analysis and B-roll suggestions are heuristics (E-022).
6. Placeholders to be honest about: Node Studio Tracker/Stabilize/Match Move/AI Inpaint only set preview overlay flags (E-034); LUT export is MCP-only (E-031); media relink/cleanup does not exist (E-037).
7. Upstream's new Edit/playback features are missing here: clip disable (D), render cache, proxy toggle, dropped-frame meter, 3D compositing/depth, SAM Audio (E-016, E-017, E-029, E-035). 2.39:1 already exists in ours (`EditWorkspace.tsx:622`).

## 2. EDITING

### 2.1 Surface and state

- Main Edit page: `src/workspaces/EditWorkspace.tsx` (2,499 lines) + `src/components/Timeline.tsx` (1,872) + `PreviewPlayer.tsx` (1,255) + `edit-pro/*` (ModeBar, ProDock, KeyframeLane, SequenceMarkersPanel, TimecodeField, editShortcuts, linkedSelection, timelineGaps, markers, audioLevels, historyLog).
- Cut page: `src/workspaces/TrimWorkspace.tsx` (716) using `cut-pro/editOps.ts` (670), `cutState.ts`, `CutTimeline.tsx`, `CutViewer.tsx`, `MediaPoolStrip.tsx`; header says every action is a named command reachable from buttons, keyboard, live commands and MCP (`TrimWorkspace.tsx:6-8`, `src/mcp/modules/cutTools.ts`).
- Media page: `media-pro/*` (MediaImportPage, MediaCard, mediaBrowserModel, mediaStore) plus `electron/media-browse.js` read-only folder browsing.
- State: `TimelineClip` (`src/types.ts:432-520`): `id, mediaId, trackId, start, end, duration, speed, speedRamp?, sourceIn/Out, volume, blendMode, effect/effects[], filters (ClipFilters incl. customLut), fxStack, transitionOut, textConfig, subtitleSegment, transform (scale/opacity/position/rotation), keyframes, chromaKey, kenBurns`. `TimelineTrack` (`:94-102`): `type video|audio, isLocked, isMuted, isTargeted, isSolo`. No `enabled` flag, no nesting, no sequence object, no frame-rate field.
- Keyframe model (`:386-395`): properties scale, x, y, rotation, opacity, volume, effectIntensity, textBlur; easings linear, ease-in, ease-out, ease-in-out, hold. Exported by `buildAnimatedValueExpression` (`electron/ffmpeg-handler.js:186-227`) including hold; FX keyframes in `src/fx/keyframes.ts` (resolved per frame in bake).

### 2.2 Capability matrix (edit)

| Capability | Status | Evidence | Note |
|---|---|---|---|
| Ripple/roll/slip/slide trim | VERIFIED_COMPLETE (pure logic, E4 ran) | `cut-pro/editOps.ts:407-560`; `Timeline.tsx:27,589-700` | Two implementations (E-018) |
| Insert/overwrite/ripple-overwrite/close-up/place-on-top | VERIFIED_COMPLETE (pure logic) | `cut-pro/editOps.ts:264-385` | Cut page |
| Blade, ripple delete, range lift/extract, linked A/V | IMPLEMENTED | `edit-pro/editOps.ts:33-290`, `linkedSelection.ts` | tests ran |
| Snapping (clip edges, playhead, markers, in/out) | IMPLEMENTED | `Timeline.tsx:102,253-260,589-602` | SNAP_THRESHOLD 8 px; disabled in slip mode |
| Markers | PARTIAL | `edit-pro/markers.ts`, `SequenceMarkersPanel.tsx`; persisted `sequenceMarkers` (`projectService.ts:49,1480`) | Not exported to interchange (`interchangeCompatibility.ts:47`) |
| Transitions (15 values in the TransitionType enum (types.ts:582-596)) | IMPLEMENTED | `src/types.ts:582-`, `export-extras.js` (planTransitions, overlays) | APP-197/200 live-checked per tracker |
| Speed (constant) and speed ramp (linear/ease) | PARTIAL | `types.ts:448-455`, `electron/speed-ramp.js`, `export-speed-ramp.test.js` (skipped here) | ramp mutes audio |
| Time remap curve, reverse, freeze | MISSING | no hits in Timeline/Edit/cut-pro | E-015 |
| Nested/compound, multicam | MISSING | no hits | E-015 |
| Clip enable/disable (D) | MISSING (upstream has it) | upstream `types.ts:478`, `clipEnable.ts` | E-016 |
| Undo/redo | IMPLEMENTED, 100-step snapshots | `historyState.ts:21-45` | E-019 |
| Autosave/versioning | PARTIAL | `project-file-recovery.js` (primary+backup+tmp) | single backup, no named versions |
| Proxy media | PARTIAL | `main.js:649-668`, `MediaBin.tsx:125,724` | analysis-only, in userData, no toggle |
| Render cache, frame meter | MISSING | upstream `src/playback/*` | E-017 |
| 2.39:1 viewer ratio | IMPLEMENTED | `EditWorkspace.tsx:622` | already present |
| Project/sequence frame rate | MISSING | `timecode.ts:5`, `deliveryModel.ts:247,276` | E-014 |
| Tracks: lock/mute/solo/target | IMPLEMENTED | `types.ts:94-102`; export honours mute/solo via `createTrackVisibilityResolver` (`ffmpeg-handler.js:866-883`) | |

### 2.3 Frame accuracy

Clip times are float seconds. `snapToFrame(time, fps=24)` exists in `cut-pro/editOps.ts:71`; `formatTimecode` rounds `seconds*fps` with an integer `frames % fps` (`timecode.ts:9-14`). Export: `fps=Math.max(1,Number(settings.fps)||30)`, delivery `Math.round(next.fps)` and `Math.round(source.fps)` (`deliveryModel.ts:247,276`). The ffmpeg graph uses `trim` + `setpts` + `fps=` per clip (`ffmpeg-handler.js:1157-1160`), so frame selection is time-based, not frame-index-based. Result: acceptable for AI shorts, unsuitable for conform (E-014).

### 2.4 Native vs interop (recommendation)

Keep native: assembly from script/shots (rough cut), narration-aligned timing, captions, simple trims, colour for AI footage, title/lower-third, speed ramps. Interop rather than reinvent: multicam, nested/compound, advanced audio post (Pro Tools/Fairlight stems), conform to camera originals, HDR grading, deliverables for broadcast (DCP/IMF). The app's own interchange should therefore be OTIO + EDL + LUT + SRT/VTT + media manifest (E-008) and must stop blocking on common features (E-007).

### 2.5 AI-native editing: real or placeholder?

| Feature | Verdict | Evidence |
|---|---|---|
| Silence removal | REAL, offline | `AutoCutPanel.tsx:395-401` -> `detectSpeechSegments`; applied by `onSplitClipWithSegments` (`:423-440`) |
| Scene detection | REAL, offline | `detectSceneSegments` (`:402-407`) |
| Filler-word removal | REAL, needs transcription provider | `:408-418` -> `transcribeAudioWithWordTimings` -> `buildCleanSpeechSegments` |
| Gemini Auto Cut (segment scoring, script beats, Kuleshov, continuity) | REAL, cloud, paid, model `gemini-3.1-pro-preview` | `autoCutService.ts:15-16,98-135,525-1030` |
| Assemble rough cut | REAL, custom, tested | `roughCut.ts:97-300`, `roughCut.test.ts`, `mcp/modules/roughCutTools.ts` |
| Take selection | PARTIAL: LLM score + 'Unused Takes' bin | `MediaBin.tsx:449-515` |
| B-roll | HEURISTIC: duration buckets and keyword/unused ranking | `Timeline.tsx:113-115`, `MediaBin.tsx:380-395` |
| Pacing analysis | WEAK: Gemini review of a silent draft | `App.tsx:6145-6200` (E-004, E-022) |
| Agent control of the editor | REAL: 73 files in `src/mcp/modules` including timelineTools, cutTools, exportTools, soundTools, colorTools, roughCutTools, upscaleTools | `ls src/mcp/modules` |

`autoCutLocal.ts` has no test file (E-020).

## 3. AUDIO

### 3.1 Components

- Mixer (`sound-pro`, 24 files, 5,583 LOC): engine `dsp.ts` (Biquad EQ `:98-160`, Compressor `:178`, Gate `:219`, Limiter `:255`, Delay `:291`, InsertChain `:352`), `mixEngine.ts`, `bounce.ts`, `loudness.ts`, `wav.ts`; UI ChannelStrip, InsertEditor, SoundTimeline; automation; commands (`commands.ts`, including `studio.duckMusic` at `:996` and `duckingAutomation` at `:229`); services in `audioServices.ts` (Lyria, Demucs, mastering).
- Export mixdown: `electron/sound/mixdown.js` decodes only the used source range through ffmpeg to float PCM and runs the same `bounceMix` as the page ("the export sounds exactly like the preview", `:5-8`).
- Export graph path: `export-settings.js:349-390` (`buildAudioGraph`, `atempo` chain `:333-343`, `alimiter limit=0.95` `:388`).
- Voices: `VoiceStudioWorkspace.tsx` (1,917), `src/services/voice*.ts` (52 non-test files), Edge (`electron/edge-tts.js` 293 lines, token helper), Azure (89), Windows SAPI (106), local sherpa voices (`local-voice*.js`), ElevenLabs (`elevenLabsService.ts` 189 vs upstream 167), Gemini and MiniMax narrator (`types.ts:1309`), cast/characters (`voiceCast.ts`), reference voice and drift checks (`voiceReference.ts`, `voiceDrift.ts`), QC (`voiceQc.ts`), history (`voiceHistory.ts`, 300 entries/300 MB cap `:37`), dubbing (`voiceDub.ts`, `voiceTranslate.ts`, `VoiceDubBox.tsx`).
- Mastering: `audio-mastering-runtime.js` and `audio-remaster-runtime.js` (identical to upstream) call a Python worker in `.venv-matchering` / `matchering` that is created on demand (`audioMastering:setup`, `main.js:866-874`); neither directory exists in this checkout, so not runnable here.
- Captions: see section 3.3.

### 3.2 Audio policy

Not a setting. What exists:
- Prompt-level default when filming a shot (`ProjectHubWorkspace.tsx:13553-13557`): if the motion prompt has no audio word, append "No background music" for narrated shots or "Audio: quiet natural ambience only. No speech, no music" otherwise. Verified live per tracker APP-009 (2026-11-26) that clips came back without speech.
- Per-shot `audioRemoved` (`types.ts:1743`), per-clip audio switch and limiter (APP-061).
- Notes only: `musicCue`, `sfxCue`, `plannedTransition` (`types.ts:1747-1751`, "not sent to any generator").
- `narratorVoice` per project and per-character `voiceProfile` (`types.ts:1309,1424`).
- Dub ducking: `voiceDuck.ts` keyframes `dub-duck-*` (level 0.15, attack 0.15 s, release 0.35 s).
Missing: global policy with scene/shot overrides and post enforcement (E-023). Recommended modes: `narration-only | dialogue-only | ambience-only | silent | model-audio-allowed` and music `none | bed | per-shot cue`, resolved shot > scene > project, applied in the video prompt, in a post step (strip/duck model audio, SAM-Audio when ported, E-029) and in the export mix. A new saved field must get a `fieldGuide.ts` entry (CLAUDE.md rule).

### 3.3 Captions and subtitles

- 35 looks (`captionStyles.ts`, counted by `id:` entries), overrides, placement, glow, rounded boxes, stand-in fonts (`STAND_IN_FONTS` `:16`), Arabic-capable font list (`:114`), `rtlNote`/`rtlAdvisedAgainst` (`:135,144`).
- Export path: `applyExportCaptions` (`ffmpeg-handler.js:1080-1092`) builds ASS with `buildExportAss(clips, style, {bundledFonts, measureLine})`, copies fonts beside it (`prepareCaptionsDir`), and burns with `assFilter` after titles (`:1334-1340`). Word timings from `MediaItem.wordTimings` (Edge, Whisper, sound); `speechRuns` for clips without word times (`types.ts:159-164`).
- Tests: 15 `caption-*.test.js` files (arabic fonts/size, box fade/RTL, Devanagari font/lines, fontsdir, glow, measure IPC, rounded, rtl, standin) + `export-captions-*.test.js`, `promo-hindi-export.test.js`. Not run by me (they need ffmpeg-static/fonts). Tracker records live checks for APP-208, 211, 262.
- Gap: no sidecar SRT/VTT/ASS from the timeline's subtitle clips on the Export page; writers exist in `voiceTiming.ts:356-372,474-478` and are used from the Voice page and MCP (`voiceScriptFlowTools.ts:731,757`). (E-008, E-026)

### 3.4 Dubbing, lip-sync, music

- Dubbing: real (`voiceDub.ts:1-12`): transcribe with speakers, translate with time slots, voice per character, place per speaker track, fit by shorten/speed-up.
- Lip-sync: MISSING in the editor. Only Reel Maker offers a paid presenter "lip-synced to the reel's own voice" (`ReelMakerWorkspace.tsx:686`) (E-028).
- Music: generation is key-gated (tracker APP-062 Blocked); `libraryMusic.ts` is a list of style names loaded from the Script Generator library, not audio (E-029). Stems: Demucs via Replicate; upstream's SAM Audio separation and Mirelo video-to-SFX (commit `da24596`) are absent (`grep "SAM Audio"` no hits).

### 3.5 Loudness and ducking

- Export applies only a 0.95 peak limiter in the graph path; mixdown measures integrated LUFS/true peak but the caller never passes `normalize` and the result is not displayed (E-006).
- Ducking: volume-keyframe based for dubs and a Sound-page command for music; no automatic dialogue-aware duck and no sidechain input on the compressor (E-025).

## 4. COLOR / FINISHING / VFX

### 4.1 Grade path (traced)

`GradingWorkspace.tsx` renders `ColorPage` (`:13`) -> node stack in `clip.fxStack` (`color-pro/nodeStack.ts`, `registerPrimaryGrade.ts`) -> viewer via `FxRenderer` (`ColorViewer.tsx`) -> scopes on the graded frame (`scopes.ts`) -> on export `ExportWorkspace.tsx:355-374` calls `clipsNeedingBake` + `bakeFxForExport` -> per-frame GPU render -> `fx:bakeVideo*` IPC -> `electron/fx-bake.js:70-76` ffmpeg `prores_ks -profile:v 3 -pix_fmt yuv422p10le` -> baked media swapped into a project copy -> `project:exportVideo`. E3 end to end (code); E5 not performed.

Effects count: `src/fx/effects` has 8 families (deband, fakeDiagnostic, filmEmulation, lensPhysics, opticsLab, photorealizer, postPluginsCommon, primaryGrade); 10 `registerFx(` call sites (grep); 9 fx test files; golden fixtures per effect. A native OFX host sidecar (`native/ofx-host`, `electron/ofx/*`) is bridged by `fx/ofx.ts`.

### 4.2 Legacy `ClipFilters` path (Edit-page sliders, film "LUTs")

Preview: canvas filter string, `applyCubeLutToImageData` for custom LUT, glow overlays for halation/bloom (`PreviewPlayer.tsx:737-796`). Export: `buildClipBaseFilters` -> eq, hue, noise, `vignette=PI/4` only (`ffmpeg-handler.js:241-271`). Parity matrix:

| Property | Preview | Export | Result |
|---|---|---|---|
| brightness/contrast/saturation/hue | yes | `eq`, `hue` | close, different math (CSS vs eq) |
| grain | yes | `noise alls` | approximate |
| vignette | by strength | fixed `PI/4` | strength ignored |
| halation, bloom | yes | none | dropped silently |
| film LUT id | 4-number delta | same delta via eq | consistent but not a LUT |
| custom .cube | yes | throws | blocks export |
| chroma key | yes | throws | blocks export |
| blend mode | yes | throws | blocks export |
| opacity keyframes | yes | throws | blocks export |
| static opacity, scale/x/y/rotation keyframes, Ken Burns | yes | overlay/rotate/scale expressions | OK (rotation implemented, `:1220-1233`) |
| effect layers (17 named looks) | yes | `getEffectFilterChain` blend by intensity | approximate |
| fxStack | GPU | bake to ProRes | exact same renderer |

(E-001, E-002, E-040)

### 4.3 LUTs and color management

- Import `.cube`: LooksPalette (`:74-82`); parse in `utils/lut.ts` (identical to upstream).
- Output LUT in delivery: `export-settings.js:236` `lut3d=file=...`.
- Export of the grade as `.cube`: MCP only (`colorAiTools.ts:200-215`); no UI (E-031).
- Colour management: tagging only (`ffmpeg-handler.js:612-620`, `resolveSourceColorMetadata`), no zscale/colorspace/OCIO pass; OCIO is a JSON manifest and Nuke/Natron hints (`openColorIO.ts`) (E-032). Scopes: waveform, RGB parade, vectorscope, histogram (BT.709 chroma math `scopes.ts:25-30`).

### 4.4 Film look layer

`src/services/filmLook*.ts` and `filmLookData.ts`: a prompt-time layer (primary/secondary look, layers per type, intensity bands, lock with frozen text, scene adaptation) stored at `storyBible.filmLook` and per-shot `filmLookOverride`; drift hint compares luma/contrast/warmth/saturation/corner falloff across shots. Not connected to the Color page or FX stack (`grep filmLook` in color-pro and fx: no hits) (E-033).

### 4.5 Compositing, tracking, stabilisation, inpainting, interpolation

- Fusion page (`fusion-pro`, `fusion-shared`, `fusion-ae`, `fusion-nuke`): real node compositor with persistence (`compPersist.ts`) and `renderToMedia.ts`; AE and Nuke views over the same model. Missing vs upstream: 3D compositing and depth (E-035).
- Compositing page (`CompositingWorkspace.tsx` 1,736 vs 1,719 upstream): cloud tools (OpenPose, Wan Animate replace, Kling O3, Luma Ray 2 Reframe), Corridor Key keyer (`corridor-key-runtime.js`, identical to upstream), Natron panel, Art relight, Node Studio.
- Node Studio Tracker/Stabilize/Match Move/AI Inpaint: PLACEHOLDER (E-034): `compositingNodeStudio.ts:325-341` only flips overlay booleans.
- Stabilisation: no `vidstab`/`deshake`; interpolation/upscale: cloud RIFE/Topaz (E-036).
- Upscale page: `upscale-pro` (12 files) with queue, compare, settings; jobs call `replicateService`. `nodes-finishing.js` (custom) is a local ffmpeg finishing pass for Node videos.

## 5. RENDER / EXPORT / INTEROP

### 5.1 Pipeline (traced)

`ExportWorkspace.tsx` (619 lines) -> `export-pro/*` (deliveryModel, exportState/Store, ExportFields, two layouts: PremiereExportView and DavinciDeliverView) -> queue (sequential, localStorage persisted, `exportStore.ts:14-28`) -> per job: `buildRenderPayload` -> optional `bakeFxForExport` -> `window.electron.project.exportVideo` (`preload.js:51`) -> `ipcMain 'project:exportVideo'` (`main.js:743-752`) -> `renderTimeline` -> `renderDelivery` (`ffmpeg-handler.js:1621-1760`) when a `delivery` object is present -> `buildTimelineCommand` (video graph: black canvas, per-clip trim/setpts/fps/fit, rotate, scale expression, opacity, eq/hue/noise/vignette, effect blends, fades, motion blur offsets, overlay with `enable=between`) -> transition overlays -> drawtext titles -> ASS captions -> `finishDeliveryCommand` (final chain with range trim, output LUT, overlays, image overlay, brand logos, audio graph or mixdown WAV, bumpers, encoder options, metadata) -> ffmpeg -> output. Cancel: sentinel file `exports/.cancel-<jobId>` polled by `runDeliveryCommand` (`:1572-1608`, `:1581`).

Kinds: media (ffmpeg or browser MediaRecorder WebM without audio, `recordInBrowser`), still (png/exr/tiff/dpx via ffmpeg; PNG-only in browser), sequence, audio-only (WAV 24-bit etc.), interchange.

### 5.2 Codecs, presets, hardware

H.264/HEVC/ProRes (422 HQ, 4444 with alpha forcing CPU `prores_ks` on macOS `:1710-1712`); 8/10/12-bit rules (12-bit HEVC forced to libx265, 10-bit H.264 forced to libx264 CPU); VideoToolbox and NVENC with a CPU retry on failure (`:1745-1752`). 12 presets. No AMF/QSV/VAAPI, AV1, DNxHR, VP9 (E-012). Bitrate modes CBR/VBR/max, profile/level, metadata, bumpers/brand kit logos, burn-in captions, overlays are implemented.

### 5.3 Robustness

- Disk space and sleep guard: exists only for generation batches (`batch-guard.js`, `useBatchRun.ts:10`); not wired to Export (E-010).
- Post-render automatic check of the exported file: none (`inspectVideoStream` is used only on inputs) (E-011).
- Cancellation: sentinel file; cancelled partial file is deleted (`:1754-1757`).
- Recovery: intermediate `.tmp-base-*` removed in `finally`; stale running jobs after a crash not evidenced (E-013).
- Preflight: Export page `ffmpegPreflight` (`preflight.ts:11-30`) mirrors the renderer's four throws; `ffmpegNotes` explains unknown transitions exported as Cross Fade; missing media reports "source file is missing or offline" (`ffmpeg-handler.js:954,1014`) with no relink (E-037).

### 5.4 Interchange: what is actually implemented

| Format | Exists | Where | Verdict |
|---|---|---|---|
| FCPXML 1.10 | yes | `utils/fcpxmlExport.ts` (257 lines, identical to upstream) | single track, no overlaps, no transitions/speed/effects/titles, no markers; target import unverified (E-007) |
| OpenTimelineIO export | yes | `utils/openTimelineIOExport.ts` (279) | multi-track allowed but no overlaps and same feature blockers |
| OpenTimelineIO import | yes | `openTimelineIOImport.ts` (411), UI at `App.tsx:4622` | present, round-trip not tested here |
| Nuke script, Natron script | yes | `vfxScriptExport.ts`, `natronCompositorGraph.ts` | structure-tested; specialist tools only |
| VFX handoff manifest | yes | `vfxHandoffManifest.ts` | JSON |
| OCIO/ACES manifest | yes | `openColorIO.ts` | JSON text, no pixel conversion |
| EDL (CMX3600) | NO | grep: only unrelated hits | E-008 |
| AAF | NO | grep | defer |
| Premiere XML (xmeml) | NO | compatibility note says FCPXML is not for Premiere | E-008 |
| SRT/VTT/ASS (timeline) | NO on Export page | writers in `voiceTiming.ts` for Voice page | E-008 |
| LUT export | MCP only | `colorAiTools.ts:200-215` | E-031 |
| Media manifest/relink | NO | | E-037 |
| Stems/ADL | NO | mixdown WAV only | E-008 |

Recommended most practical set (in order): OTIO (canonical, fix blockers), CMX3600 EDL, SRT+VTT sidecars, `.cube` export, media manifest with relative paths + hashes + provenance, per-track audio stems. Keep FCPXML for Resolve/FCP. Skip AAF/xmeml unless a customer demands them.

## 6. MEDIA / ASSET MANAGEMENT

- Library workspace (`AssetLibraryWorkspace.tsx` 639 lines): browse the current project and recent projects' assets (`loadProjectFromFolder`), built-in and imported asset packs (HDRI, model, material, render preset, stock preset), Unsplash, search, collections, grid/list, quick look.
- Media bin (`MediaBin.tsx`): smart bins (all, b-roll, unused, generated, voice-over, music, coverage, angles, gap-match) with "in edit/unused" labels; proxy badge. No delete/relink props.
- Provenance: `MediaItem` (`types.ts:142-165`) has `source: upload|generated|unsplash`, `generatedBy`, `prompt`, version arrays, `originUrl/originProjectPath`, `wordTimings`, `speechRuns`. Usage ledger entries carry provider/model/kind/units but no media id (`usageTracker.ts:19-32`). No seed, params, cost, parent (E-038).
- Duplicates / orphans / relink: not implemented (E-037). Cleanup safety: no cleanup tool exists, so it cannot delete used media; the only destructive project action ("Delete files too") has a guard against drive roots and folders containing the app or home (`trash-guard.js:30-45`).
- Backup/archive: one `project.backup.json` per project; no archive/export package for media except Script Generator "Export as folder" and `projectPackage.ts` (not traced); no named snapshots (E-019).
- Save pipeline: `embeddedAssetLedger.ts` (data-URL images are written once per path), `imageUrlPersistence.ts`, `project-asset-writer.js`, `projectService.ts` comments on extension orphans (`:293,321-322`) (E-039).
- Proxies: `userData/media-cache/video-proxies` keyed by sha1(path, size, mtime) with no pruning code found (E-017).

## 7. Upstream equivalents check (requested)

| Upstream feature (commit) | In our fork? | Finding |
|---|---|---|
| Render cache, proxy toggle, playback/pause resolution, dropped-frame meter, render bar (c3555d9) | No (`src/playback/` absent; `electron/playback-cache.js` absent). Playback resolution context exists; proxy exists import-time only | E-017 |
| Clip enable/disable with D (cfd1503, 574ec3a) | No | E-016 |
| 2.39:1, P fullscreen, ProRes proxies with alpha, song waveforms (01832df) | 2.39:1 yes (`EditWorkspace.tsx:622`); `fullscreenShortcut.ts` absent; waveform (`useWaveforms` in cut-pro) present | partial, E-017 |
| Fusion 3D compositing + local depth (fcd4c88) | No | E-035 |
| Photo editor SAM 3 selection, 14 masked inpaint models, paint tools (4016903, fdcbd6c, 170a492) | Photo editor exists (27 files); selection/paint MCP absent (grep `photo_paint` none) | E-035 |
| SAM Audio separation, Mirelo SFX (da24596) | No | E-029 |
| 3D Previs workspace (096000a) | No (`PrevisWorkspace.tsx` absent) | outside domain, noted |

## 8. Preserve list

- GPU FX bake path and the shared FxRenderer (E-003); keep byte-identical `fx-bake.js`.
- Sound mixer engine and mixdown hook, same engine for play and export (E-024).
- Caption engine: 35 looks, ASS burn-in, RTL/Devanagari, measured lines, bundled fonts, 15+ tests (E-026) and all `caption-*` tests.
- Transition drawing in export (15 enum values, flashes/burns/whip pans; tests `export-transitions.test.js`, `export-effect-transitions.test.js`) and speed ramp export (`speed-ramp.js`).
- Export delivery pipeline: ranges, scale modes, output LUT, brand logos and bumpers, overlay image, hardware fallback to CPU, sentinel cancel.
- `roughCut.ts` + tests; Quick cut (silence/scene/filler); agent MCP tool modules (73 files).
- Voice/dub stack (`voice*.ts`, VoiceStudioWorkspace, local voices) and `voiceDuck.ts`.
- Save robustness: `project-file-recovery.js`, `embeddedAssetLedger.ts`, `imageUrlPersistence.ts`, `trash-guard.js`, `project-asset-writer.js`, history cap in `historyState.ts` (E-039, E-019).
- `interchangeCompatibility.ts` and `preflight.ts`: honest warnings; extend rather than replace.
- Film look layer and drift hint (E-033) as a prompt-side feature.

## 9. Prioritised recommendations

P1: E-001 (export parity for chroma/blend/LUT/opacity), E-002 (halation/bloom/vignette/film LUT), E-006 (loudness target), E-007 (interchange degrade-with-report), E-008 (EDL, SRT/VTT, LUT, manifest), E-014 (sequence frame rate), E-023 (audio policy).
P2: E-004, E-005, E-009, E-010, E-011, E-015, E-016, E-017, E-025, E-031, E-032, E-033, E-034, E-037, E-038.
P3/P4: remaining (E-003, E-012, E-013, E-018, E-019, E-020, E-021, E-022, E-024, E-026, E-027, E-029, E-030, E-035, E-036, E-039, E-040; E-028 P4).

Suggested order: (a) one-week fixes: E-040, E-010, E-034 relabel, E-031 button, E-016 port; (b) parity: E-001/E-002 with a shared golden-frame test (also covers E-003); (c) deliverables: E-006 + E-011 + E-008 (SRT/VTT/EDL first); (d) policy: E-023 + E-029; (e) structural: E-014 then E-007, E-015, E-032.

Per CLAUDE.md, adopting any of these requires tracker rows in `tracker/APP.md` (none exist for them today) and, for E-023, a `fieldGuide.ts` decision.

## 10. Unknowns / not inspected

- No runtime verification (E5/E6) of anything: the app was not launched, no export was rendered, no ffmpeg graph was executed. ffmpeg-dependent tests skip here because `ffmpeg-static` is not installed; they should be run on a machine with the packaged binary (`npm test`, full suite not run).
- Merge-base `a368af4` unavailable (shallow clone), so SHARED_MODIFICATION cannot say who changed what; use `git fetch --unshallow` to refine origin.
- The repo-root `workspaces/` folder (EditWorkspace 400 lines, ExportWorkspace 191, GradingWorkspace 339, TrimWorkspace 120, Photo 788, ProjectHub 3,886) is not imported by `src` and looks stale; confirm and consider removal. Also noted: `src/App.tsx:8092` comment mentions "a stale duplicate services/projectService.ts outside src/".
- Not traced in detail: Review workspace internals, `projectPackage.ts` archive/export of a project with media, relative vs absolute media paths on project move (`projectService.ts` save/load), how a job left `running` is handled after restart, `electron/ofx` host behaviour on Windows/macOS, `local-voice`/sherpa engines to audio output, ElevenLabs/MiniMax live calls (key-blocked), Matchering mastering (venv absent), per-effect GLSL correctness, `CompositingNodeStudioView` render outputs, Photo workspace beyond file counts, 3D Set Design (other domain).
- Quantities such as "35 caption looks", "12 presets", "10 registerFx calls" were counted by grep on `id:` lines and call sites and may under-count looks registered dynamically.
- Interchange outputs were never imported into Resolve, Premiere or an OTIO reader here; claims about target compatibility are limited to what the app itself states.
