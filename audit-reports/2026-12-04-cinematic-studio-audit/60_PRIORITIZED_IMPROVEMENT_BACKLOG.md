# 60 — Prioritized improvement backlog

Source: `data/IMPROVEMENT_BACKLOG.json` (244 records, 243 after merging 1 duplicate: D-016 = F-013). Findings keep their domain-prefixed IDs (A..G). Full detail (evidence paths, acceptance criteria, dependencies) is in the JSON and the domain reports. `confirmed` = defect/gap seen in source or test output; `opportunity` = recommended improvement, not a defect.

Evidence levels: E2 source read, E3 integration traced, E4 test exists, E5 = a command was executed (build/test/audit tooling; **not** the Electron app).

## P0 — Critical blockers (3)

| ID | Type | Status | Ev | Effort | Action | Title |
|---|---|---|---|---|---|---|
| A-001 | conf | BROKEN | E3 | M | FIX | Unhandled rejection or window error replaces the whole app with a stack-trace overlay; no error boundary around workspaces |
| A-002 | conf | BROKEN | E3 | M | FIX | Renaming a character/environment/prop does not update the shots that reference it (name-based join) |
| A-003 | conf | PARTIAL | E3 | M | FIX | Project file has no schema version gate or migration; saver whitelists top-level keys so unknown keys are dropped |

## P1 — Core studio reliability (27)

| ID | Type | Status | Ev | Effort | Action | Title |
|---|---|---|---|---|---|---|
| A-004 | conf | LIMITED | E3 | L | REFACTOR | Shot identity is a plain integer used as file name, join key and (by string regex) the link to timeline clips |
| A-005 | conf | LIMITED | E4 | M | EXTEND | Only one backup generation (project.backup.json) and no restorable project history |
| A-006 | conf | MISSING | E3 | L | ADD | No stale-output tracking: editing a script, prompt or reference leaves generated pictures and clips unmarked |
| A-007 | conf | LIMITED | E2 | XL | REFACTOR | ProjectHubWorkspace is a single ~18,000-line component (177 useState, 156 imports) hosting 11 phases |
| B-012 | conf | BROKEN | E3 | S | FIX | In-app Director apply writes 'Camera: <word>' and never sets cameraMovementPreset (APP-193 closed only for the MCP path) |
| C-001 | conf | BROKEN | E2 | M | FIX | Shot drafts are keyed by scene index and drift when scenes are moved, added or removed |
| C-003 | conf | LIMITED | E2 | M | FIX | Shots are requested one whole chapter at a time with no continuation or chunking |
| C-005 | conf | PARTIAL | E2 | M | IMPROVE | Re-import keeps old pictures and clips when a shot's prompt or description changed (no stale-media marker) |
| C-019 | oppo | IMPLEMENTED_UNTESTED | E4 | M | CONSOLIDATE | Two checkers must stay in parity: Python in an external folder and the TypeScript port |
| D-004 | conf | BROKEN | E3 | S | FIX | Video workspace 'Auto' routing mostly cannot match its ranking table (id namespace mismatch) |
| D-010 | conf | PARTIAL | E2 | M | ADD | Provider failure handling is uneven: only Gemini has quota classification and backoff |
| D-012 | conf | PARTIAL | E3 | M | FIX | fal job ids are not persisted, timeouts are treated as retryable: resubmission can double-bill |
| D-013 | conf | MISSING | E2 | M | ADD | No spend cap, budget or per-run cost ceiling anywhere in the app |
| D-023 | conf | LIMITED | E2 | M | ADD | Paid-tool gate is advisory: the agent supplies confirm:true itself |
| D-029 | conf | PARTIAL | E3 | M | IMPROVE | Bulk queue is global, localStorage-based, max 1,000 rows, no estimate, no keep-awake, no retry, running rows re-run after restart |
| E-001 | conf | PARTIAL | E3 | L | FIX | HQ FFmpeg export hard-fails on chroma key, blend modes, custom .cube LUT and opacity keyframes that the preview renders |
| E-002 | conf | PARTIAL | E3 | M | FIX | Export silently drops halation and bloom, uses a fixed vignette strength, and approximates film 'LUTs' by brightness/contrast/saturation/hue deltas |
| E-006 | conf | MISSING | E2 | M | ADD | No delivery loudness target: export only applies a 0.95 peak limiter; loudness is measured by the mixdown but never enforced |
| E-007 | conf | LIMITED | E4 | L | REDESIGN | Interchange preflight blocks the entire FCPXML/OTIO export when any clip has a transition, speed change, effect, text, transform or gain |
| E-008 | conf | MISSING | E2 | L | ADD | No EDL, AAF, Premiere XML/xmeml, SRT/VTT/ASS sidecar or media-manifest export; implemented set is FCPXML 1.10, OTIO, Nuke, Natron, VFX manifest, OCIO manifest |
| E-014 | conf | LIMITED | E2 | XL | REDESIGN | No project or sequence frame rate: timeline times are float seconds, timecode is fixed 24 fps, export fps is rounded to an integer; no 23.976/29.97/drop-frame |
| E-023 | oppo | MISSING | E3 | M | ADD | Audio policy (narration-only, dialogue-only, no music, silent, model-generated audio) is not a setting; it is inferred from prompt text per shot |
| F-013 | conf | LIMITED | E3 | L | FIX | Provider API keys and cloud OAuth tokens are stored in plaintext renderer localStorage (safeStorage unused) |
| F-022 | conf | BROKEN | E1 | S | FIX | CI is switched off and, when enabled, runs tests/audit only on tags |
| F-023 | conf | BROKEN | E5 | S | FIX | check-public-release fails on the current tree (22 findings) and is a release gate |
| F-024 | conf | PARTIAL | E5 | M | FIX | Test suite fails on Linux CI: Windows-path tests, ffmpeg/electron binaries; 110 of 3,974 failed in my full run |
| F-025 | conf | BROKEN | E5 | M | FIX | npm audit reports 10 vulnerabilities: 1 critical, 3 high (Electron, tar, ws), 6 moderate |

## P2 — Professional cinematic control (93)

| ID | Type | Status | Ev | Effort | Action | Title |
|---|---|---|---|---|---|---|
| A-009 | conf | PARTIAL | E4 | M | EXTEND | Undo/redo covers only timeline, references, shots and media; no undo for Story Bible, Scene Wall, World, Review, Node, Set Design, and history is memory-only |
| A-010 | oppo | MISSING | E2 | M | ADD | Approval state is not on shots or scenes; Review approvals attach to variants only |
| A-011 | oppo | LIMITED | E3 | L | REDESIGN | Take management is two parallel URL arrays (imageVersions, videoVersions) with no per-take metadata |
| A-012 | oppo | PARTIAL | E3 | L | CONSOLIDATE | Scene is only an optional integer; three divergent scene concepts (Scene Wall card, Scene Map scene, DNA override) |
| A-013 | oppo | MISSING | E2 | L | ADD | Hierarchy above shot is missing: no Season, Episode, Sequence, Beat entities; series are many folders |
| A-014 | oppo | MISSING | E2 | M | ADD | Project duplication from the list, templates, archive and portable export are missing |
| A-015 | oppo | LIMITED | E2 | M | IMPROVE | Project registry and UI preferences live only in localStorage |
| A-017 | oppo | MISSING | E2 | M | ADD | No command palette and only 8 configurable shortcuts; editor-page shortcuts are hard-coded |
| A-024 | oppo | PARTIAL | E2 | M | CONSOLIDATE | Settings and model configuration are modal-only; no Settings workspace |
| A-026 | oppo | PARTIAL | E2 | M | ADD | Casting has no dedicated surface (candidate shortlist, approval, voice and look lock in one board) |
| A-031 | conf | LIMITED | E2 | XL | REFACTOR | App.tsx is a 10,542-line shell holding 91 useState and all project state |
| A-036 | oppo | VERIFIED_COMPLETE | E4 | S | KEEP | Shot-to-timeline linkage and export replacement is custom, tested and should be preserved |
| A-037 | oppo | VERIFIED_COMPLETE | E4 | S | KEEP | Field coverage guard and package importer define the project-work contract with the Script Generator |
| B-001 | conf | VERIFIED_COMPLETE | E4 | S | KEEP | Camera movement library: 73 ids in 9 groups with tested notes |
| B-002 | conf | LIMITED | E2 | M | REFACTOR | Shot type list (34) conflates size, angle, movement, focus and framing in one axis |
| B-003 | conf | DUPLICATE | E3 | S | CONSOLIDATE | Lens and camera-body libraries: text-only, brand-name prompts, and a duplicate copy inside ProjectHub |
| B-004 | conf | LIMITED | E2 | M | EXTEND | Lighting library: 39 single-choice presets, no direction, ratio or colour temperature |
| B-007 | conf | PARTIAL | E4 | M | INTEGRATE | Emotion-to-camera table (50 emotions) is advice-only and matched by English whole-word search |
| B-009 | conf | PARTIAL | E4 | M | INTEGRATE | Camera rules (10 lines) exist only as LLM prompt text |
| B-010 | conf | PARTIAL | E4 | M | EXTEND | cameraLint checks only opposite-movement pairs and wide-frame needs; header says 'NOT wired' but it is wired to one card |
| B-011 | conf | DISCONNECTED | E3 | S | INTEGRATE | Deterministic Director coverage review is reachable only through MCP agent tools |
| B-013 | conf | LIMITED | E3 | M | EXTEND | Director vocabulary is a small subset of the libraries and is declared in three places |
| B-014 | conf | PARTIAL | E4 | S | CONSOLIDATE | Director plan validation does not check preset ids and silently defaults them |
| B-018 | conf | MISSING | E2 | L | EXTEND | ShotPrompt lacks most professional camera/composition/lighting fields |
| B-019 | conf | LIMITED | E3 | M | IMPROVE | Control-to-request audit: shot controls reach generation only as prompt text; video request gets no lens, shot type or lighting |
| B-021 | conf | DUPLICATE | E3 | XL | REDESIGN | Prompt compiler: two competing shaping systems, double-shaped on the standalone pages |
| B-022 | conf | DUPLICATE | E2 | L | REFACTOR | Prompt assembly is duplicated across at least four paths in ProjectHub plus two workspaces |
| B-023 | oppo | PARTIAL | E2 | M | IMPROVE | Prompt length, negative prompts and provenance are weakly handled |
| B-024 | conf | IMPLEMENTED_UNTESTED | E3 | M | INTEGRATE | Shot Designer / Scene Map has a physical camera model and 180-degree checks, but only text reaches the storyboard |
| B-031 | conf | DUPLICATE | E2 | M | CONSOLIDATE | Genre/niche vocabulary is fragmented across six lists |
| B-033 | oppo | MISSING | E2 | M | ADD | Composition has no library: only inline regexes in the critique rubric |
| B-038 | conf | PARTIAL | E4 | S | INTEGRATE | Script Generator checks preset ids but not camera grammar; message text is stale |
| B-040 | oppo | PARTIAL | E3 | L | REFACTOR | Knowledge sources are duplicated and drift-guarded by source scraping; a thin registry is justified, a vector database is not |
| B-041 | conf | PARTIAL | E4 | S | ADD | Validation tests exist for camera, movement, emotion, presets and film look; none for lighting, styles, formats content |
| C-006 | oppo | LIMITED | E2 | L | EXTEND | Per-shot duration cannot be planned; one global secondsPerShot drives everything |
| C-007 | conf | DISCONNECTED | E2 | S | INTEGRATE | ProductionFormat.shotDuration is defined for 13 formats but read by no code |
| C-008 | oppo | LIMITED | E2 | S | IMPROVE | Narrations, durations and shot counts are tuned only for English and Hindi rates |
| C-009 | conf | PARTIAL | E3 | L | EXTEND | Niche rules (must/never/disclaimers/camera) are prompt text only; the checker validates only the niche name |
| C-010 | conf | DISCONNECTED | E2 | M | INTEGRATE | Niche 'checklist' and 'stopAndAsk' sections are barely used |
| C-011 | conf | PARTIAL | E2 | S | IMPROVE | Starter music styles carry no niche suggestions, so niche-based music suggestion is empty by default |
| C-012 | conf | PARTIAL | E2 | M | EXTEND | Production format rules cover only 7 of 13 formats |
| C-013 | oppo | PARTIAL | E3 | L | REDESIGN | Genre does not set lighting, colour, transition or audio defaults; camera starters and feel are click-only suggestions |
| C-014 | oppo | MISSING | E2 | M | ADD | Arch-viz, travel and wellness/devotional have no production format profile |
| C-018 | oppo | MISSING | E2 | L | ADD | No CSV, JSON, Final Draft or real Fountain import of a scene/shot breakdown |
| C-020 | conf | PARTIAL | E2 | M | INTEGRATE | Scene Wall move/reorder does not reorder storyboard shots |
| C-023 | oppo | MISSING | E2 | XL | SELECTIVELY_PORT | No equivalent of upstream 3D Previs (script to 3D scenes, mannequins, camera per shot, animatic) |
| C-024 | oppo | PARTIAL | E3 | L | EXTEND | Storyboard to 3D link is one-shot manual: 'camera from storyboard shot' and sync back; no sequence-level staging |
| C-026 | conf | MOCK | E2 | M | REDESIGN | Microdrama 'AI script draft' is a mock: three hardcoded scripts, no model call |
| C-035 | oppo | PARTIAL | E2 | M | ADD | Reusable genre/niche profiles exist for 26 content niches and 22 structures but not for cinematic genres |
| C-038 | oppo | MISSING | E2 | M | ADD | No animatic or sequence playback of storyboard stills with timing |
| D-001 | conf | PARTIAL | E3 | L | CONSOLIDATE | Registry type is unified but the data is still many lists |
| D-002 | conf | LIMITED | E2 | M | EXTEND | Registry capability vocabulary has no durations, resolutions, aspect ratios, reference limits, cost or latency |
| D-003 | conf | UNVERIFIED | E2 | L | ADD | Almost every registry entry is 'not-verified'; only VEO Studio and Codex are live-output-verified |
| D-006 | conf | DUPLICATE | E2 | M | CONSOLIDATE | Same model has different ids on each surface |
| D-007 | conf | IMPLEMENTED_UNTESTED | E2 | M | EXTEND | FAL video catalog is a good declarative pattern but small and not surfaced everywhere |
| D-011 | conf | LIMITED | E2 | M | IMPROVE | Fal, Replicate, Higgsfield, MachGen, xAI, Runway, LTX and ComfyUI generation calls have no AbortController; stop cannot abort an in-flight request |
| D-014 | conf | PARTIAL | E3 | S | INTEGRATE | Batch cost estimate uses a user-typed price per item, not the repo's own pricing data |
| D-018 | conf | PARTIAL | E3 | M | FIX | Node ports are named, not typed; UI connections are not validated |
| D-026 | oppo | PARTIAL | E2 | M | ADD | Agent writes have limited undo; destructive tool text claims editor undo |
| D-028 | conf | PARTIAL | E2 | M | IMPROVE | Batch checkpoints live in localStorage and re-queue in-flight items after a crash |
| D-032 | oppo | MISSING | E2 | M | ADD | No benchmark or load test exists for scene/asset scale |
| D-034 | conf | IMPLEMENTED_UNTESTED | E3 | M | EXTEND | Character locks, history, wardrobe, age variants and voice lock exist as structured fields |
| D-035 | conf | PARTIAL | E3 | M | EXTEND | A cross-shot continuity reviewer exists, but it scores embedding similarity, not specific defects |
| D-036 | conf | IMPLEMENTED_UNTESTED | E3 | M | IMPROVE | A generate-inspect-compare-regenerate loop already exists (max 3 passes, keeps best take, default ON) |
| D-037 | conf | PARTIAL | E3 | M | EXTEND | Vision 'Check frames' finds extra text and wrong age only; not wired into regeneration |
| D-040 | oppo | LIMITED | E2 | M | ADD | Reference selection per shot is name-match/Gemini ranking with small caps; no explicit priority or weights |
| D-041 | oppo | MISSING | E1 | L | ADD | Minimal viable continuity + QA loop with spend caps (proposal) |
| E-004 | conf | PARTIAL | E3 | S | FIX | Classic renderTimeline (no delivery block) ignores audio and FX bake; the agent Review draft uses it |
| E-005 | conf | PARTIAL | E3 | M | CONSOLIDATE | Two audio render paths: ffmpeg amix graph vs TypeScript mixer engine; which one runs depends on whether project.soundMix exists |
| E-009 | conf | UNVERIFIED | E2 | M | IMPROVE | Interchange files are produced through a browser-style download and no round-trip into Resolve/Premiere/OTIO tools was ever run |
| E-010 | conf | MISSING | E2 | S | INTEGRATE | No disk-space check or sleep guard for Export; the existing batch guard serves generation batches only |
| E-011 | conf | MISSING | E2 | M | ADD | No automatic post-render check of the exported file (duration, streams, black frames, loudness) |
| E-015 | conf | MISSING | E2 | XL | EXTEND | Timeline model has no compound/nested sequences, multicam, freeze frame, reverse, or keyframed time-remap; speed ramp is a single from/to curve and mutes the clip audio |
| E-016 | oppo | MISSING | E2 | S | SELECTIVELY_PORT | Clip enable/disable (Resolve-style D key) does not exist; upstream added it with an export/mixdown filter |
| E-017 | oppo | MISSING | E2 | L | SELECTIVELY_PORT | Upstream render cache, proxy toggle, playback resolution and dropped-frame meter have no equivalent here; our proxy is import-time, analysis-only and lives in userData |
| E-025 | oppo | PARTIAL | E4 | M | INTEGRATE | Ducking exists only as volume keyframes for dubs (voiceDuck) and as a Sound-page command; there is no dialogue-aware automatic music/ambience ducking in export |
| E-031 | oppo | BACKEND_ONLY | E3 | S | INTEGRATE | Grade-to-LUT (.cube) export exists but only as an MCP tool; the Color page has no export button |
| E-032 | conf | LIMITED | E2 | XL | REDESIGN | Colour management is metadata tagging only: no colour-space transform, ACES/OCIO application, HDR tone-map or gamut conversion in the render; OCIO exists as a text manifest |
| E-033 | oppo | PARTIAL | E3 | M | INTEGRATE | Film look layer is prompt text only (storyBible.filmLook added to image/video prompts, with a pixel-statistics drift hint); it is not connected to Color/FX grades or LUTs |
| E-034 | conf | PLACEHOLDER | E2 | S | DEPRECATE | Node Studio 'Tracker', 'Stabilize', 'Match Move' and AI Inpaint nodes are catalog entries that only switch a preview overlay flag; no tracking, stabilisation or inpainting runs |
| E-037 | oppo | MISSING | E2 | L | ADD | Media management is thin: no relink, orphan/duplicate detection, media delete or cleanup tool, so cleanup cannot remove media that is still used because it does not exist; proxies live outside the project |
| E-038 | oppo | PARTIAL | E2 | M | EXTEND | Provenance is partial: MediaItem keeps source/generatedBy/prompt, the usage ledger keeps provider/model/units but is not linked to the media it produced; no seed, params, cost or parent asset |
| F-005 | conf | LIMITED | E3 | M | FIX | project:readFile / project:*ProjectFile accept renderer-supplied absolute paths and folder roots (no main-process root registry) |
| F-006 | conf | LIMITED | E2 | S | FIX | comfyui:start spawns a renderer/project-supplied command (shell disabled, but any executable and args) |
| F-008 | conf | IMPLEMENTED_UNTESTED | E3 | M | IMPROVE | Local MCP/REST tool server: loopback-only, bearer token, Host/Origin checks, 0600 discovery file, but token stored in plaintext and no automated auth tests |
| F-014 | oppo | LIMITED | E2 | S | IMPROVE | VITE_-prefixed secrets (Hocuspocus token, Gemini/Brave keys) are compiled into the public client bundle by design |
| F-019 | conf | PARTIAL | E2 | M | EXTEND | Windows installer is unsigned and macOS signing/notarization depends on five CI secrets |
| F-020 | oppo | MISSING | E2 | L | ADD | No auto-update mechanism (electron-updater absent) although updater metadata files are uploaded |
| F-021 | conf | IMPLEMENTED_UNTESTED | E2 | S | FIX | macOS entitlements are broad and lack microphone entitlement / usage string |
| F-027 | oppo | MISSING | E2 | M | ADD | No project schema version or migration framework |
| F-032 | conf | LIMITED | E5 | M | IMPROVE | Monolithic renderer bundle: 6.7 MB App chunk, 2.6 MB ProjectHub chunk, 40 statically imported workspaces |
| F-033 | conf | LIMITED | E5 | XL | REFACTOR | Giant source files: ProjectHubWorkspace.tsx is 22,815 lines (1.6 MB) |
| F-039 | conf | PARTIAL | E1 | S | DEFER | Licensing: GPL-3.0-or-later and upstream attribution are intact, but the product name is still the upstream's reserved name |

## P3 — Advanced AI intelligence (94)

| ID | Type | Status | Ev | Effort | Action | Title |
|---|---|---|---|---|---|---|
| A-018 | oppo | PARTIAL | E2 | L | IMPROVE | Accessibility is partial: no skip link, few reduced-motion rules, unverified focus trapping, pointer-first canvases |
| A-019 | oppo | LIMITED | E4 | S | IMPROVE | Notifications have no history and tone is guessed from message text |
| A-020 | oppo | IMPLEMENTED_UNTESTED | E4 | S | KEEP | Activity Center and Task Center are solid but header status mixes tasks, agent approval and presence |
| A-021 | conf | PLACEHOLDER | E3 | S | DEPRECATE | Dead and vestigial workspace ids: SCENE_WALL shows the 'Script Workspace' placeholder, OUTFIT is hidden, SCRIPT is a placeholder |
| A-022 | conf | DUPLICATE | E2 | S | DEPRECATE | Legacy duplicate source tree at repo root (workspaces/, components/, hooks/, services/, utils/, index.tsx) outside the build |
| A-023 | oppo | LIMITED | E2 | M | IMPROVE | All workspaces are statically bundled into one app chunk; only Studio Tools are lazy |
| A-025 | oppo | MISSING | E2 | L | ADD | Prompt Studio (cross-asset prompt library, versions, diff, A/B) is missing |
| A-027 | oppo | DUPLICATE | E2 | M | CONSOLIDATE | Character tooling is split across Hub Concept, AVATAR and a hidden OUTFIT page |
| A-028 | oppo | MISSING | E2 | L | SELECTIVELY_PORT | Upstream 3D Previs workspace (storyboard to 3D animatic) is not present |
| A-029 | oppo | MISSING | E2 | M | SELECTIVELY_PORT | Upstream Clip enable/disable (D), Photo Copilot/Shot Matcher and 3D compositing not ported |
| A-030 | oppo | UNVERIFIED | E2 | S | FIX | Team workspace is rendered inline in App.tsx and its runtime is unverified |
| A-032 | oppo | IMPLEMENTED_UNTESTED | E4 | M | IMPROVE | Script Generator data lives in a separate IndexedDB with its own versioning and backup; link to project is a summary record |
| A-033 | oppo | PARTIAL | E3 | M | EXTEND | Dashboard cannot show production progress by scene/episode or stale/approved counts |
| A-034 | oppo | UNVERIFIED | E2 | M | IMPROVE | Empty, loading and error states are inconsistent across workspaces |
| A-035 | oppo | IMPLEMENTED_UNTESTED | E3 | S | IMPROVE | Progressive disclosure via UI modes is good but fixed id lists drift from the nav |
| B-005 | conf | VERIFIED_COMPLETE | E4 | S | KEEP | Film look library (79 entries, typed layers, clash rules) is the best-integrated library |
| B-006 | conf | DUPLICATE | E2 | M | CONSOLIDATE | Style looks: 150 app looks plus 100 Script Generator styles overlap |
| B-008 | conf | VERIFIED_COMPLETE | E4 | S | KEEP | Cinematic presets (29) and genre starters (27) apply shot type, movement and lens in one click |
| B-015 | oppo | LIMITED | E3 | L | ADD | AI Director is LLM prompting only, bound to Gemini; no deterministic coverage planner |
| B-016 | oppo | PARTIAL | E3 | M | EXTEND | Director personas are seven strings; Creative DNA (7 modes x 6 axes) is advisory and not in the Director pass |
| B-017 | oppo | DISCONNECTED | E2 | M | INTEGRATE | Creative DNA cameraBehavior/pacing/editRhythm are not connected to camera presets or the editor |
| B-020 | oppo | MISSING | E2 | M | ADD | Video providers: no provider-native camera parameters and no camera-capability flags in the model registry |
| B-026 | oppo | MISSING | E2 | M | SELECTIVELY_PORT | Upstream acting-driven per-shot video prompt guide and linter (shotVideoPrompt.ts) not ported |
| B-027 | oppo | PARTIAL | E4 | M | ADD | Quality inspection has no cinematic conformance check; cinematography critique is manual and LLM-only |
| B-028 | oppo | PARTIAL | E3 | M | INTEGRATE | Continuity: LLM-vision checks exist (neighbour movement/lens, Gemini review, autoCut 30/180/eyeline) but are separate from the storyboard rules |
| B-029 | oppo | LIMITED | E2 | M | EXTEND | AI Editor and edit rhythm: narration-driven rough cut with cross fades; no cut grammar |
| B-030 | oppo | LIMITED | E3 | M | ADD | Sound and music knowledge: 8 starter music styles, free-text cues, no SFX/ambience library |
| B-032 | conf | PLACEHOLDER | E2 | S | INTEGRATE | Production formats carry five fields nothing reads |
| B-034 | oppo | MISSING | E2 | M | ADD | Costume/props/set and weather: no preset libraries (worldbuilding presets are lore, not production design) |
| B-036 | conf | DISCONNECTED | E2 | M | INTEGRATE | Node Space and the standalone Video page do not expose cinematic controls |
| B-037 | oppo | LIMITED | E3 | M | INTEGRATE | Model router ignores cinematic requirements and relies on keyword categories |
| B-039 | conf | VERIFIED_COMPLETE | E4 | S | KEEP | Camera-feel controls (focus 7, stability 6, pace 7) and custom movements/lenses are preserved assets |
| B-042 | conf | DEPRECATED | E2 | S | FIX | Stale and misleading comments about integration state |
| C-002 | oppo | LIMITED | E3 | XL | REDESIGN | No dependency graph: editing an upstream step marks nothing stale downstream |
| C-015 | oppo | PARTIAL | E2 | L | EXTEND | Cultural-accuracy support for devotional work is advisory; no iconography or verse verification |
| C-016 | oppo | LIMITED | E1 | M | IMPROVE | Source links are usually missing because the model cannot browse; the step blocks on manual ticking |
| C-017 | oppo | LIMITED | E2 | L | REFACTOR | Script format in the project is flat text; scenes found by regex and structure/beats are lost on import |
| C-025 | oppo | IMPLEMENTED_UNTESTED | E4 | S | KEEP | Set Design / Scene Map are upstream code with a large English localisation pass; keep ours when merging |
| C-027 | conf | UI_ONLY | E2 | M | INTEGRATE | Microdrama audio and checklist panels do not drive any sound or QA chain |
| C-028 | oppo | IMPLEMENTED_UNTESTED | E4 | L | INTEGRATE | Reel Maker, Explainer and Promo are standalone and do not read the Story Bible, shots or references |
| C-033 | oppo | LIMITED | E2 | M | EXTEND | Dialogue and multi-speaker scenes are limited to one speaker per shot |
| C-034 | oppo | UNVERIFIED | E2 | S | IMPROVE | Production format influences aspect and look only; character suffix and colour preset consumption unverified |
| C-036 | oppo | PARTIAL | E2 | M | IMPROVE | Story bible lore terms are intentionally not sent to prompts; no check that narration terms are in the glossary |
| C-037 | oppo | UNVERIFIED | E2 | M | DEFER | Storyboard shot ordering drag-and-drop, start/end frames and filming animatic behaviour not verified in this audit |
| D-005 | oppo | PARTIAL | E2 | L | EXTEND | Model routing is keyword + static-list based, not capability-aware |
| D-008 | conf | UNVERIFIED | E1 | S | FIX | Hosted text model ids were written from memory and never run with a real key |
| D-009 | oppo | MISSING | E2 | M | SELECTIVELY_PORT | 19 of 49 provider records are 'planned' (not wired); BytePlus ModelArk and fal audio exist upstream |
| D-015 | oppo | UNVERIFIED | E1 | S | CONSOLIDATE | Pricing data lives in five places that can drift |
| D-017 | conf | PARTIAL | E3 | L | EXTEND | Node Space has 19 node kinds; 8 run locally, 11 call providers, 'Sampler' is a pass-through |
| D-019 | conf | PARTIAL | E3 | L | IMPROVE | Node execution is sequential with per-run cache, job-level retry, no resume, 50-job history |
| D-021 | oppo | DISCONNECTED | E2 | L | INTEGRATE | Node graph is not linked to shots; models stored as label strings; no graph import/export |
| D-024 | oppo | IMPLEMENTED_UNTESTED | E3 | M | EXTEND | Project-state grounding is tool-based (project_get_overview etc.), not chat-memory-based; in-app chat capped at 200 messages |
| D-025 | conf | PARTIAL | E3 | M | EXTEND | Studio Agent task builder is a fixed 6-step plan; no review, assembly or export step |
| D-030 | oppo | LIMITED | E2 | M | IMPROVE | Filming runs one clip at a time; repo default is 216 s per video item |
| D-033 | conf | IMPLEMENTED_UNTESTED | E4 | S | KEEP | Autonomous multi-project queue: sequential, parks failures, pauses on fatal errors, locks the page |
| D-038 | conf | IMPLEMENTED_UNTESTED | E4 | S | KEEP | Film-look drift detection is deterministic, free and a hint only |
| E-003 | conf | IMPLEMENTED_UNTESTED | E3 | M | KEEP | GPU FX stack (color-pro grade nodes, Lens and Film FX) is baked frame by frame to ProRes before export so preview and export share one renderer |
| E-012 | conf | LIMITED | E2 | M | EXTEND | Delivery presets and codecs are narrow: 12 presets, H.264/HEVC/ProRes only, hardware encode only VideoToolbox and NVENC |
| E-013 | conf | PARTIAL | E2 | M | IMPROVE | Render queue is sequential and persisted in localStorage; cancellation uses a sentinel file; partial-file recovery after a crash is not evidenced |
| E-018 | conf | VERIFIED_COMPLETE | E4 | M | KEEP | Trim maths (ripple, roll, slip, slide, ripple-delete, blade, insert/overwrite/close-up, J/K/L) is real and unit-tested; main Timeline and Cut page implement it twice |
| E-019 | oppo | PARTIAL | E4 | M | EXTEND | Undo/redo and autosave: snapshot history (limit 100) for timelineClips, mediaItems, references and shotPrompts; one rolling project.backup.json, no named versions |
| E-020 | conf | IMPLEMENTED_UNTESTED | E3 | M | IMPROVE | Local 'Quick cut' (silence removal, scene detection, filler-word removal) is a real offline pipeline wired from the Auto Cut panel to timeline splitting |
| E-021 | conf | IMPLEMENTED_UNTESTED | E3 | M | KEEP | Gemini Auto Cut (segment scoring, script-beat matching, Kuleshov and continuity checks) and Assemble Rough Cut (scenes to timeline with narration timing, subtitles, music bed) are real; the first is cloud-only and paid |
| E-022 | oppo | PARTIAL | E2 | M | ADD | Pacing analysis, B-roll and coverage suggestions are heuristics (duration buckets, unused-media ranking) plus a Gemini review of a draft; no measured pacing metrics |
| E-024 | conf | IMPLEMENTED_UNTESTED | E3 | M | KEEP | Sound mixer (sound-pro) is a real DSP engine shared by live playback and export mixdown: EQ, compressor, gate, limiter, delay, busses, sends, automation, loudness |
| E-026 | conf | VERIFIED_COMPLETE | E4 | S | KEEP | Caption engine: 35 caption looks burned in through ASS/libass, bundled fonts, Arabic/Urdu/Hebrew RTL ordering and Devanagari handling, with 15 caption test files |
| E-027 | conf | IMPLEMENTED_UNTESTED | E2 | S | KEEP | Voice stack is large and custom: Edge, Azure, Windows, local sherpa voices, ElevenLabs, Gemini/MiniMax narration, cloning, QC, drift, dubbing with translation and fit; the ElevenLabs path is key-blocked in the tracker |
| E-029 | oppo | PARTIAL | E2 | M | SELECTIVELY_PORT | Music and stem tools depend on paid cloud services; library music is only a list of style names and SAM-Audio separation from upstream is absent |
| E-030 | conf | IMPLEMENTED_UNTESTED | E3 | S | KEEP | Color page is a node-based primary-grade workstation with scopes and a 3D-LUT importer; grades live in clip.fxStack so preview, export bake and MCP tools share one engine |
| E-035 | oppo | PARTIAL | E3 | L | SELECTIVELY_PORT | Fusion compositor (node graph, After-Effects and Nuke views) is real and renders to media, but lacks upstream's 3D compositing and depth estimation; Photo editor lacks upstream's SAM-3 selection tools |
| E-036 | conf | LIMITED | E2 | M | IMPROVE | Upscaling, interpolation and other finishing are cloud calls (Replicate Topaz, RIFE, Wan, Kling) with no local fallback and no cost gate in the queue |
| E-039 | conf | VERIFIED_COMPLETE | E4 | S | KEEP | Save robustness is strong and custom: atomic primary/backup/tmp project files in a worker, embedded-image ledger, URL persistence, project-asset writer, and a delete guard |
| E-040 | conf | BROKEN | E3 | S | FIX | Stale or inconsistent user-facing export notes: clipExportWarnings says rotation is not applied (export does apply it); German text remains in export notes |
| F-002 | oppo | IMPLEMENTED_UNTESTED | E2 | S | IMPROVE | Set sandbox:true explicitly on the main BrowserWindow |
| F-004 | oppo | PARTIAL | E3 | L | IMPROVE | IPC surface is large (171+ channels) with no central payload schema validation |
| F-007 | conf | LIMITED | E2 | S | FIX | project:openFolder and local-ai openPath hand arbitrary paths to shell.openPath |
| F-010 | oppo | IMPLEMENTED_UNTESTED | E2 | M | IMPROVE | External CLI agents (Claude Code, Codex, Gemini) spawned with permission policy 'ask' by default |
| F-011 | oppo | LIMITED | E4 | S | IMPROVE | Custom voice server proxy sends to any http/https URL (loopback, LAN, link-local) without private-range approval |
| F-015 | oppo | LIMITED | E2 | S | IMPROVE | CSP is meta-tag only and permissive on https img/media/frame, any localhost port, no wss for realtime |
| F-016 | oppo | PARTIAL | E3 | M | IMPROVE | ffmpeg is always invoked with argument arrays (no shell) but untrusted media/playlists are not protocol-restricted |
| F-017 | conf | LIMITED | E2 | S | IMPROVE | mcp-client launches 'uv tool run --from notebooklm-mcp-server' (unpinned PyPI package executed at runtime) |
| F-018 | oppo | IMPLEMENTED_UNTESTED | E3 | S | IMPROVE | Plugins workspace is an asset catalog (LUT/DCTL/OFX/installers from GitHub), not an in-app code plugin system |
| F-028 | oppo | PARTIAL | E3 | M | IMPROVE | Large pictures can still end up inline as base64/data URLs; the saver only warns |
| F-029 | oppo | LIMITED | E2 | M | EXTEND | Single backup generation, no snapshot history or restore UI verified |
| F-030 | oppo | UNVERIFIED | E2 | M | FIX | Cloud sync means the user's own Dropbox/Google Drive; Supabase RLS policies are docs-only and likely self-recursive |
| F-034 | oppo | PARTIAL | E2 | M | IMPROVE | Heavy work mostly offloaded to main/child processes; renderer has 2 Web Workers and no virtualization library |
| F-035 | conf | DUPLICATE | E3 | S | DEPRECATE | Duplicate legacy root-level components/, workspaces/, services/, hooks/, utils/, index.tsx, constants.tsx (12,462+ LOC) are unreachable from the build |
| F-036 | conf | DUPLICATE | E3 | S | CONSOLIDATE | future-improve/ tracks 211 MB (five ~42 MB review HTML files) beside future-improvements/ (52 small plans) |
| F-037 | oppo | PARTIAL | E5 | L | IMPROVE | Type safety is partial: tsconfig has no 'strict', 537 'any' tokens across 79 of 998 src files |
| F-038 | oppo | PARTIAL | E5 | L | EXTEND | Test coverage shape: 497 test files, strong on services/electron/scriptgen, none for components, hooks, portal, sdk, contexts, lib, api/ and server/ |
| F-040 | conf | PARTIAL | E2 | S | IMPROVE | Third-party notices are incomplete (FFmpeg, OpenFX, npm dependency licences) |
| F-042 | oppo | IMPLEMENTED_UNTESTED | E5 | S | INTEGRATE | Quality gates: fieldGuide Record<keyof ...> build gate and tracker discipline work locally but are not enforced remotely |
| F-043 | oppo | UNVERIFIED | E2 | S | IMPROVE | Packaged-app details unverified: ffmpeg-static binary unpack, diagnostics.log growth, deep-link/protocol handlers |
| F-044 | oppo | DUPLICATE | E2 | S | SELECTIVELY_PORT | Upstream v3.4.0 lacks this fork's hardening; selective porting only |

## P4 — Large-scale production (22)

| ID | Type | Status | Ev | Effort | Action | Title |
|---|---|---|---|---|---|---|
| A-008 | oppo | MISSING | E2 | L | ADD | No list virtualization for shots, media, references or projects |
| B-025 | oppo | MISSING | E2 | L | SELECTIVELY_PORT | Upstream 3D Previs (src/previs) is not in our fork |
| B-035 | conf | VERIFIED_COMPLETE | E4 | S | KEEP | Worldbuilding libraries are large, tested and prompt-integrated |
| C-004 | oppo | UNVERIFIED | E1 | M | ADD | No performance or load evidence above ~75 shots |
| C-022 | oppo | LIMITED | E2 | M | IMPROVE | Scene Wall caps scenes at 2000 and renders all cards without windowing |
| C-029 | oppo | IMPLEMENTED_UNTESTED | E1 | S | KEEP | Reel Maker presenter and ad paths wait on two paid checks |
| C-030 | oppo | IMPLEMENTED_UNTESTED | E2 | S | KEEP | Avatar workspace is wired to real providers but not audited live |
| C-031 | oppo | PARTIAL | E1 | S | DEFER | Generator tracker rows GEN-006 and GEN-010 deferred (narrator voice id, narrator as cast member) |
| D-020 | oppo | IMPLEMENTED_UNTESTED | E4 | S | KEEP | Node safety modes (draft/review/locked, local-only) are a good approval pattern |
| D-022 | conf | IMPLEMENTED_UNTESTED | E3 | S | KEEP | Local MCP + REST server is well-scoped: loopback, bearer token, origin check, tool flags |
| D-027 | conf | IMPLEMENTED_UNTESTED | E4 | S | KEEP | Batch engine for Concept/Storyboard/Filming is strong: modes, pause/stop, retries, pause-after-failures, checkpoint, disk check, keep-awake |
| D-031 | oppo | LIMITED | E3 | XL | REDESIGN | Project storage is one project.json plus asset files; every save serialises the whole project; shots live in one React component state |
| D-039 | conf | IMPLEMENTED_UNTESTED | E4 | S | KEEP | Voice drift check uses offline speaker embeddings with measured bands |
| E-028 | oppo | MISSING | E2 | L | DEFER | Lip-sync is not part of the editor; the only lip-synced output is the paid Creatify presenter in Reel Maker, and dubbed audio is not re-synced to faces |
| F-001 | conf | VERIFIED_COMPLETE | E4 | S | KEEP | Renderer hardening baseline is solid (contextIsolation, no nodeIntegration, webSecurity, nav/window-open guards, permission handler) |
| F-003 | conf | VERIFIED_COMPLETE | E4 | S | KEEP | Global IPC sender guard on every handler (main frame of the studio window only) |
| F-009 | conf | VERIFIED_COMPLETE | E4 | S | KEEP | One-click agent connection edits other apps' config via fixed-arg execFile and a 0700 bridge script |
| F-012 | conf | VERIFIED_COMPLETE | E4 | S | KEEP | Provider network bridge: allowlist + native approval + DNS-pinned public addresses + redirect re-validation |
| F-026 | conf | VERIFIED_COMPLETE | E4 | S | KEEP | Local-first project storage: folder on disk, atomic writes, validated JSON, one rolling backup, load-time recovery |
| F-031 | oppo | PARTIAL | E3 | S | REFACTOR | Offline operation is partly real: local voice/OCR/Whisper models, but marketing pages ride in the desktop package |
| F-041 | conf | VERIFIED_COMPLETE | E3 | S | KEEP | Models and binaries: nothing heavy tracked; offline models download on demand with pinned SHA-256 |
| F-045 | oppo | LIMITED | E2 | M | DEFER | Single studio window with single-instance lock; multi-window and multi-process editing of one project is not supported |

## P5 — Next-generation innovation (4)

| ID | Type | Status | Ev | Effort | Action | Title |
|---|---|---|---|---|---|---|
| A-016 | oppo | LIMITED | E3 | L | DEFER | Editor UI is English-only; i18n dictionaries serve only the marketing pages |
| C-021 | oppo | IMPLEMENTED_UNTESTED | E4 | S | KEEP | Scene Wall sync keeps card identity by slugline and parks missing scenes (good model, wall only) |
| C-032 | oppo | VERIFIED_COMPLETE | E4 | S | KEEP | fieldGuide contract: 0 planned fields, every saved field decided; strong quality control |
| D-042 | oppo | UNVERIFIED | E1 | S | KEEP | Several custom data-model fields feed Script Generator via fieldGuide; verify new registry/QA fields follow the rule |
