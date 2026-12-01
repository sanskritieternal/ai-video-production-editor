# Camera library zip against the app: file by file

Read-only comparison, written 2026-12-01. Library: "AI Camera Shots & Movements Complete Library" (71 files). App: `F:\ai-video-look-pictures`, main at c1b0897 (newest changelog section 3.2.145). Nothing in the repo was changed or run; nothing was run against a video model.

Status codes used below:
- **C Covered**: the app has a preset, option or control with this name or exactly this meaning.
- **Covered under another name**, three kinds: **S** same thing, app name differs (Push-In = Dolly In); **K** close, or built by combining app controls (Slow Pan Left = Pan Left + Camera pace Slow; Orbit with Push-In = Orbit, then Dolly In as two moves one after the other); **J** the camera part is a generic app movement and the subject comes from the shot text (Interior Crane-Up = Crane Up).
- **D Not covered by decision**: a plan or tracker row says so (reason key given).
- **N Not covered, no reason recorded**: nothing in plans 29, 40, 41, the tracker or the changelog says why.

Method: a script looked each of the 1,090 names up in hand-written tables of app items (from `shotPresetIds.ts`, `cameraData.ts`, `shotTypeData.ts`, `cameraFeel.ts`, `emotionCamera.ts`, `cinematicPresets.ts`, the transitions in `constants.tsx`, `filmLookData.ts`, the lens effect plug-ins and the keyframe easings); every record had to be matched, every table row had to be used. The unmatched and doubtful ones were then checked by hand for synonyms. S, K and J are my judgement and are listed in Appendix A so you can overrule them. The 50 emotion rows were matched by script against the ids and labels in `src/data/emotionCamera.ts`: all 50 matched.

## 1. Source

Two copies exist: `F:\AI video improvement\AI_CAMERA_SHOTS_MOVEMENTS_COMPLETE_LIBRARY\AI_CAMERA_SHOTS_MOVEMENTS_COMPLETE` and the same folder under `C:\Users\Eternal\Downloads\AI_CAMERA_SHOTS_MOVEMENTS_COMPLETE_LIBRARY`. All 71 files have the same SHA-256 in both places. `MANIFEST.json` lists 70 files (all but itself). The library says it was transcribed from one chat export (`AI camera coverage(1).txt`, camera part to line 7880); the descriptions, prompts, guardrails and the 30 "EX" presets are editorial additions, and technical specs are "proposals, not verified support".

### 1.1 The 71 files

| # | File (under AI_CAMERA_SHOTS_MOVEMENTS_COMPLETE) | Bytes | What it is | Entries | App coverage |
|---|---|---|---|---|---|
| 1 | `00_MASTER_INDEX.md` | 8,479 | Index: inventory, provenance rules, links to all chapters and catalogs | - | Not used; navigation only. |
| 2 | `CATALOG/AC_ACCELERATION_AND_DYNAMICS.md` | 33,550 | Catalog: Acceleration and dynamics (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 30 | C 0, other name 8, D 0, N 22. No acceleration words. Editor side only: keyframe easings (Linear, Ease In, Ease Out, Ease In/Out, Hold) and the per-clip speed ramp with Linear, Ease In, Ease Out shape (APP-190). |
| 3 | `CATALOG/AE_AERIAL_DRONE_FPV.md` | 56,854 | Catalog: Aerial drone FPV (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 50 | C 3, other name 33, D 2, N 12. Aerial Rise and Descent, Drone Top-Down Tracking, Drone Flyover, FPV Drone, FPV Dive, FPV Gap Pass, FPV Close Pass, presets Aerial rise reveal, Aerial orbit, Drone fly-through. |
| 4 | `CATALOG/AN_CAMERA_ANGLES.md` | 30,769 | Catalog: Camera angles (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 30 | C 11, other name 16, D 2, N 1. Angle chips Front, Side, Back, Top, Above Eye, Below Eye, Top-Down 90, yaw (-180..180) and pitch (-45..45) sliders, shot types Low, High, Overhead, Dutch, Worm's Eye, Knee-Level, Waist-Level. Chest and shoulder heights left out on purpose (APP-185). |
| 5 | `CATALOG/AR_ARCHITECTURE_INTERIORS.md` | 45,700 | Catalog: Architecture interiors (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 40 | C 0, other name 23, D 0, N 17. Presets Symmetrical push, Corridor retreat, Ground to sky, Aerial orbit; generic Crane, Pedestal, Tilt, Orbit; genre chips Architecture film and Property showcase; Commercial subject 'Real estate and interiors' camera line (APP-191). No interior-move presets. |
| 6 | `CATALOG/CM_COMPOUND_MOVEMENTS.md` | 53,658 | Catalog: Compound movements (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 50 | C 0, other name 40, D 10, N 0. Second movement ('Then...') with a conflict-note table: one move after the other, never at the same time; Dolly Zoom shot type; Focus control for the focus pairs; roll pairs and three-part moves not adopted (APP-190). |
| 7 | `CATALOG/CP_CINEMATIC_PRESETS_V1.md` | 107,164 | Catalog: Cinematic presets V1 (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 100 | C 8, other name 37, D 55, N 0. 29 cinematic presets in 7 groups and 27 genre starters in 9 groups, built only from ids the app has (APP-188). The rest of the 100 were not adopted. |
| 8 | `CATALOG/CT_CAMERA_TRANSITIONS.md` | 55,761 | Catalog: Camera transitions (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 50 | C 2, other name 10, D 1, N 37. Transitions Whip Pan, Whip Pan Left/Right, Push Up/Down, Swipe Left, Zoom In, Lightning Flash, Fade to Black/White, Dip to White, Glitch Cut, Film Burn, Cross Fade, drawn in the export (APP-190, APP-197). Continuity checks for direction and neighbours (APP-186, APP-194). |
| 9 | `CATALOG/EM_EMOTIONAL_CAMERA_LANGUAGE.md` | 52,596 | Catalog: Emotional camera language (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 50 | C 50, other name 0, D 0, N 0. All 50 emotions are in the emotion-to-camera table (`src/data/emotionCamera.ts`, recipes made of our own ids), shown as a hint with a Use movement button on the Filming page (APP-186, APP-194). |
| 10 | `CATALOG/EX_EXPANDED_CINEMATIC_PRESETS.md` | 34,337 | Catalog: Expanded cinematic presets (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 30 | C 0, other name 8, D 22, N 0. Not adopted (30 author-made presets, not even source-derived); 8 of them equal a built preset or starter. |
| 11 | `CATALOG/FC_FOCUS_DEPTH.md` | 38,498 | Catalog: Focus depth (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 35 | C 4, other name 19, D 1, N 11. Focus control with 7 options (Auto, Shallow, Deep, Soft, Rack focus to the subject, Focus pull between two subjects, Focus held) and the Rack Focus shot type (APP-187). |
| 12 | `CATALOG/LE_LENS_OPTICAL_ZOOM.md` | 43,872 | Catalog: Lens optical zoom (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 40 | C 6, other name 27, D 0, N 7. 19 lenses (14 to 200 mm, 100 mm Macro, 40 mm Anamorphic, 45 mm Tilt-Shift, 24 mm Probe, 58 mm Vintage, 8 mm Fisheye) plus My lenses; Zoom In/Out, Crash, Snap, Whip Zoom, Dolly Zoom; flare, bloom, halation, vignette, light leak in the Film look Optical layer; distortion, chromatic aberration, focus breathing in the Lens Physics and Optics Lab effects. |
| 13 | `CATALOG/LM_LINEAR_MOVEMENT.md` | 32,081 | Catalog: Linear movement (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 30 | C 4, other name 20, D 0, N 6. Dolly In/Out, Truck Left/Right, Forward/Backward/Side Tracking, Lead and Follow Shot, Pull Back Reveal, Camera pace for slow, drift and glide. |
| 14 | `CATALOG/MC_MOTION_CURVES.md` | 22,081 | Catalog: Motion curves (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 20 | C 0, other name 5, D 0, N 15. Keyframe easing in the Timeline (4 curves). No other curves. |
| 15 | `CATALOG/NB_NATURE_BOTANICAL.md` | 57,154 | Catalog: Nature botanical (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 50 | C 0, other name 25, D 0, N 25. Presets Botanical slide, Macro slow push, Detail parallax, River journey, Aerial rise reveal, Pull-back reveal; starters Follow from a distance, Patient detail, Habitat reveal; Macro shot type and 100mm Macro lens; Time-lapse movement; genre chips Botanical macro, Wildlife, Landscape. |
| 16 | `CATALOG/OR_ORBIT_AND_ARC.md` | 37,048 | Catalog: Orbit and arc (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 35 | C 3, other name 22, D 4, N 6. Orbit, Arc Left/Right, Orbit Reveal, Orbit Clockwise and Counter-Clockwise, Quarter and Half circle, Spiral Up and In, Parallax (APP-118, APP-187). Full circle left out on purpose. |
| 17 | `CATALOG/PO_CAMERA_POSITIONS.md` | 27,820 | Catalog: Camera positions (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 25 | C 0, other name 13, D 0, N 12. No positions picker. Only the yaw slider, Over The Shoulder and Frame Within Frame touch it; the rest are placement words. |
| 18 | `CATALOG/PV_POV_SUBJECTIVE.md` | 49,412 | Catalog: POV subjective (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 45 | C 0, other name 14, D 10, N 21. 12 POV movements (hands, walking, driving, visor, swimming, handlebars, peephole, binoculars, night vision, thermal, bodycam, dashcam) and the Point of View shot type. Ten persona POVs not adopted. |
| 19 | `CATALOG/PX_CINEMATIC_PRESETS_MASTER_COVERAGE.md` | 107,656 | Catalog: Cinematic presets Master Coverage (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 100 | C 7, other name 74, D 3, N 16. Most entries are single techniques that equal an app movement (see Appendix A). Recipes beyond the 29 presets are not adopted. |
| 20 | `CATALOG/RT_ROTATION_PAN_TILT_ROLL.md` | 28,158 | Catalog: Rotation pan tilt roll (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 25 | C 4, other name 10, D 7, N 4. Pan and Tilt, Pan Reveal, Tilt Reveal, Camera pace for slow and fast, second movement for pan-then-tilt. Roll family not adopted. |
| 21 | `CATALOG/RV_REVEAL_AND_DISCOVERY.md` | 56,806 | Catalog: Reveal and discovery (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 50 | C 0, other name 20, D 0, N 30. Four reveal movements (Pull Back, Pan, Tilt, Orbit Reveal), presets Epic landscape reveal, Pull-back reveal, Ground to sky, and the reveal rule in the camera rules block. The 30-odd 'reveal from/through/around X' entries have no preset. |
| 22 | `CATALOG/SD_SPIRITUAL_DEVOTIONAL.md` | 57,060 | Catalog: Spiritual devotional (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 50 | C 0, other name 20, D 11, N 19. Orbit Clockwise (Pradakshina), Dolly In (Sacredness and Devotion rows), Tilt Up, Pull Back Reveal, Stillness (No Movement + Locked-off), River journey. By plan not added: idol, deity, yantra and mandala orbits, scripture push-in, high or aerial views of sacred places. |
| 23 | `CATALOG/SH_SHOT_SIZES_AND_SHOT_TYPES.md` | 41,753 | Catalog: Shot sizes and shot types (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 40 | C 21, other name 16, D 0, N 3. Shot types: 33 in the picker (13 added 3.2.135, pictures 3.2.141). Left: Split Frame, Reflection, Action Shot (not camera settings). |
| 24 | `CATALOG/SP_CAMERA_SPEED.md` | 21,973 | Catalog: Camera speed (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 20 | C 6, other name 12, D 0, N 2. Camera pace control with 6 steps (Very slow, Slow, Steady, Brisk, Fast, Very fast) plus Auto (APP-190). |
| 25 | `CATALOG/ST_STABILIZATION_AND_TEXTURE.md` | 44,420 | Catalog: Stabilization and texture (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 40 | C 3, other name 23, D 0, N 14. Camera stability control (Locked-off tripod, Smooth gimbal, Subtle handheld, Strong handheld, Found-footage shake), movements Handheld, Camera Shake, Shoulder Follow, Snorricam, Bodycam (APP-187). |
| 26 | `CATALOG/TR_TRACKING_AND_FOLLOWING.md` | 37,838 | Catalog: Tracking and following (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 35 | C 1, other name 21, D 0, N 13. Follow Shot, Lead Shot, Side/Backward/Forward Tracking, 360 Tracking, Shoulder Follow, presets Suspense follow and Action chase. Software-tracking words are not camera moves. |
| 27 | `CATALOG/VM_VERTICAL_MOVEMENT.md` | 22,872 | Catalog: Vertical movement (md copy of the JSON records; each entry has the same template prompt, negative and QA lines) | 20 | C 6, other name 10, D 0, N 4. Pedestal, Crane and Jib Up/Down, Low-Angle Rise, Aerial Rise and Descent (APP-118). |
| 28 | `CHAPTERS/01_FOUNDATIONS.md` | 5,356 | Chapter: System overview and the 32-category taxonomy | - | Not needed: the app already splits camera, lens, movement, shot type and lighting per shot. |
| 29 | `CHAPTERS/02_SHOTS.md` | 3,546 | Chapter: Shot size library (text of the SH catalog) | - | Used: shot types (APP-185). See SH. |
| 30 | `CHAPTERS/03_ANGLES_POSITIONS.md` | 2,930 | Chapter: Angle and position library | - | Used for angles (APP-185); positions not built. See AN, PO. |
| 31 | `CHAPTERS/04_COMPOSITION.md` | 2,605 | Chapter: Composition styles: thirds, centre, symmetry, leading lines and more (no catalog) | - | No picker built. Only the composition check was changed so a centred or symmetric shot that was asked for is not marked down (APP-186). No reason recorded for a picker. |
| 32 | `CHAPTERS/05_STATIC.md` | 1,513 | Chapter: Static camera movements | - | Covered: No Movement, Locked-off tripod, Locked atmosphere preset. |
| 33 | `CHAPTERS/06_LINEAR.md` | 3,138 | Chapter: Dolly, truck and track text | - | Covered. See LM. |
| 34 | `CHAPTERS/07_ROTATION.md` | 1,490 | Chapter: Pan, tilt and roll text | - | Covered except rolls (roll family not adopted, plan 40). See RT. |
| 35 | `CHAPTERS/08_ORBIT_ARC.md` | 2,786 | Chapter: Orbit and arc text | - | Covered except full circle and fine extents (APP-187). See OR. |
| 36 | `CHAPTERS/09_VERTICAL.md` | 1,781 | Chapter: Crane, boom and pedestal text | - | Covered. See VM. |
| 37 | `CHAPTERS/10_TRACKING.md` | 1,878 | Chapter: Follow, lead and track text | - | Covered. See TR. |
| 38 | `CHAPTERS/11_AERIAL.md` | 1,753 | Chapter: Drone and aerial text | - | Mostly covered. See AE. |
| 39 | `CHAPTERS/12_REVEAL.md` | 3,626 | Chapter: Reveal and discovery text, with reveal rules | - | Rule used in the camera rules block (a reveal ends on the revealed subject); the reveal entries are mostly not built. See RV. |
| 40 | `CHAPTERS/13_FOCUS.md` | 2,599 | Chapter: Focus and depth-of-field text | - | Used: Focus control (APP-187). See FC. |
| 41 | `CHAPTERS/14_LENS_ZOOM.md` | 4,755 | Chapter: Lens and zoom text | - | Used: lenses (APP-192), zooms (APP-118), fisheye (APP-187). See LE. |
| 42 | `CHAPTERS/15_STABILIZATION.md` | 2,151 | Chapter: Handheld and stabilization text | - | Used: Camera stability control (APP-187). See ST. |
| 43 | `CHAPTERS/16_COMPOUND.md` | 2,772 | Chapter: Compound and multi-axis moves text | - | Used: second movement and conflict notes (APP-190). See CM. |
| 44 | `CHAPTERS/17_POV.md` | 1,875 | Chapter: POV library text | - | Used: 12 POV movements (APP-187); persona POVs not adopted. See PV. |
| 45 | `CHAPTERS/18_MOTION_DYNAMICS.md` | 5,773 | Chapter: Speed, acceleration, motion curves, distance and radius, movement intensity system | - | Used: 6-step Camera pace and per-genre pace and stability suggestions (APP-190). Curves, acceleration, distance and radius not built. |
| 46 | `CHAPTERS/19_GENRES.md` | 5,746 | Chapter: Camera language by genre and by subject | - | Used: genre camera starters (APP-188), per-genre pace and stability suggestions, Commercial subject camera lines (APP-191). The library text itself was not copied. |
| 47 | `CHAPTERS/20_CONTINUITY.md` | 2,938 | Chapter: Continuity rules for movement and cuts | - | Used: camera rules block, neighbouring shots in the continuity review, opposite-direction warning (APP-186, APP-194). |
| 48 | `CHAPTERS/21_PRESETS.md` | 8,013 | Chapter: The 100 V1 presets (text of the CP catalog) | - | Partly used: 29 presets and 27 starters from our own ids (APP-188). The rest not adopted (plan 40). |
| 49 | `CHAPTERS/22_AI_DIRECTOR.md` | 12,431 | Chapter: AI Director framework, scene-to-camera decision flow, scoring model, recommendation modes, examples | - | Not used. The app has its own Director (`src/utils/directorAgent.ts`). Scoring is "numeric quality scores and weights": not adopted (plan 40). The emotion table came from the EM catalog, not from here. |
| 50 | `CHAPTERS/23_PROMPT_COMPILER.md` | 8,087 | Chapter: Prompt construction system, time segmentation, master prompt builder | - | Not used: our own hand-written prompts and live tests are better (plan 40). |
| 51 | `CHAPTERS/24_PATH_GEOMETRY.md` | 2,994 | Chapter: Camera path geometry and visualization | - | Not used. No reason recorded. |
| 52 | `CHAPTERS/25_COMPATIBILITY.md` | 1,464 | Chapter: Movement combination matrix (12 rows: compatible and risky pairs) | - | Idea used: the second movement and `movementPairWarnings` in `src/services/cameraLint.ts` (APP-190). The matrix itself was not imported as a table. |
| 53 | `CHAPTERS/26_NEGATIVE_CONSTRAINTS.md` | 1,769 | Chapter: Universal negative camera prompt (13 lines) | - | Not adopted: the generic negative block contradicts rack focus, snap and whip entries (plan 40). |
| 54 | `CHAPTERS/27_DATA_SCHEMA.md` | 5,420 | Chapter: Structured data model and relationships | - | Not used: the app has its own shot fields. |
| 55 | `CHAPTERS/28_MODEL_ADAPTERS.md` | 2,938 | Chapter: Model adapter responsibilities | - | Not used; the library's own adapter file is empty (plan 40). |
| 56 | `CHAPTERS/29_CMS.md` | 7,874 | Chapter: Admin CMS architecture, search, filters, UX | - | Not adopted (CMS, plan 40). |
| 57 | `CHAPTERS/30_QA.md` | 7,364 | Chapter: QA and validation system, quality score, failure prevention, checklist | - | Not adopted as scores (plan 40, "numeric quality scores"); no other use recorded. |
| 58 | `CHAPTERS/31_GOVERNANCE.md` | 6,240 | Chapter: Content templates, governance and versioning, analytics | - | Not adopted (governance and versioning, plan 40). |
| 59 | `CHAPTERS/32_SHOT_PLANNING.md` | 5,850 | Chapter: Shot planning workflow, example production workflows, shot sequence library | - | Not used. No reason recorded; the app has its own storyboard and Director. |
| 60 | `CHAPTERS/33_PROMPT_EXAMPLES.md` | 4,062 | Chapter: Production-ready prompt examples | - | Not used: our own prompts and tests are better (plan 40). |
| 61 | `CHAPTERS/34_ROADMAP.md` | 6,850 | Chapter: Implementation roadmap, final coverage checklist, architecture recommendation | - | Not applicable to the app. |
| 62 | `DATA/normalized_records.csv` | 129,914 | CSV copy of the same 1,090 entries (id, name, category, type, provenance, source refs) | 1,090 | Same data as the JSON; not used. |
| 63 | `DATA/normalized_records.json` | 642,958 | JSON copy of all 1,090 entries (id, name, category, source values, source line, type) | 1,090 | Used as the counting source for this report. Not imported into the app. |
| 64 | `DATA/original_to_normalized_crosswalk.csv` | 104,226 | Crosswalk of 1,060 source rows (the 30 EX expansions have none) to the new CAM- ids | 1,060 | Not used (plan 41 says the same of the genre pack crosswalk). |
| 65 | `DATA/taxonomy_32_source.json` | 4,436 | The source chat's 32-part taxonomy (CAM01 to CAM32, one coverage line each) | 32 | Not used. |
| 66 | `MANIFEST.json` | 12,363 | File list with sizes and SHA-256, record counts | - | Not used. |
| 67 | `MASTER/AI_CAMERA_SHOTS_MOVEMENTS_MASTER.md` | 1,348,206 | Master file: header plus all 34 chapters plus all 26 catalogs concatenated (99.1% of its non-blank lines also appear in other files) | - | Not used (plan 40: master file not adopted). Only 124 lines (0.86%) are not found in the other files. |
| 68 | `TECHNICAL/IMPLEMENTATION_GUIDE.md` | 4,530 | Proposed architecture: director flow, prompt compiler contract, adapter framework, continuity invariants, validation, CMS | - | Not used (CMS, scoring and adapters not adopted). |
| 69 | `TECHNICAL/camera-technique.schema.json` | 1,370 | JSON schema of one entry (CameraTechnique) | - | Not used. |
| 70 | `TECHNICAL/model-adapter.example.json` | 503 | Empty model adapter: every capability "unknown", provider_profiles empty, note says nothing is asserted | - | Not used: empty, no model support asserted. |
| 71 | `TECHNICAL/shot-plan.example.json` | 713 | Example shot plan for a macro leaf shot (illustrative, "model support not asserted") | - | Not used. |

Kinds: 1 index + 26 catalogs + 34 chapters + 4 data files + 1 manifest + 1 master + 4 technical files = 71.

### 1.2 Entries per catalog (JSON copy counted by script; equal to the md catalogs and the CSV)

| Code | Catalog | Entries | Source system |
|---|---|---|---|
| SH | Shot sizes and shot types | 40 | v1 id catalog |
| AN | Camera angles | 30 | v1 id catalog |
| PO | Camera positions | 25 | v1 id catalog |
| LM | Linear movement | 30 | v1 id catalog |
| VM | Vertical movement | 20 | v1 id catalog |
| RT | Rotation pan tilt roll | 25 | v1 id catalog |
| OR | Orbit and arc | 35 | v1 id catalog |
| TR | Tracking and following | 35 | v1 id catalog |
| AE | Aerial drone FPV | 50 | v1 id catalog |
| RV | Reveal and discovery | 50 | v1 id catalog |
| FC | Focus depth | 35 | v1 id catalog |
| LE | Lens optical zoom | 40 | v1 id catalog |
| ST | Stabilization and texture | 40 | v1 id catalog |
| CM | Compound movements | 50 | v1 id catalog |
| PV | POV subjective | 45 | v1 id catalog |
| AC | Acceleration and dynamics | 30 | v1 id catalog |
| SP | Camera speed | 20 | v1 id catalog |
| MC | Motion curves | 20 | v1 id catalog |
| CT | Camera transitions | 50 | v1 id catalog |
| AR | Architecture interiors | 40 | v1 id catalog |
| NB | Nature botanical | 50 | v1 id catalog |
| SD | Spiritual devotional | 50 | v1 id catalog |
| EM | Emotional camera language | 50 | v1 id catalog |
| CP | Cinematic presets V1 | 100 | v1 id catalog |
| PX | Cinematic presets Master Coverage | 100 | master coverage preset catalog |
| EX | Expanded cinematic presets | 30 | new expansion |
| | **Total** | **1090** | 960 V1 id catalog, 100 master-coverage presets (PX), 30 new expansions (EX) |

## 2. Summary numbers

| Status | Entries | Share |
|---|---|---|
| Covered (C) | 139 | 12.8% |
| Covered under another name (S 132 + K 350 + J 44) | 526 | 48.3% |
| Not covered by decision (D) | 128 | 11.7% |
| Not covered, no reason recorded (N) | 297 | 27.2% |
| **Total** | **1090** | 100% |

So 665 of 1090 entries (61%) have an app equivalent: 139 by the same name, 132 by a plain synonym, 350 only by a combination or a close match, 44 only as a generic movement with the subject in the text. Counting only C and S (the firm matches) gives 271 (25%). The two biggest soft spots in K are the 39 compound moves (CM), which the app can only do one after the other, and the 37 CP presets matched to one of our 29 presets or 27 starters.

### 2.1 Per catalog

| Code | Catalog | Entries | C | S | K | J | Other name total | D | N | C + other name |
|---|---|---|---|---|---|---|---|---|---|---|
| SH | Shot sizes and shot types | 40 | 21 | 6 | 10 | 0 | 16 | 0 | 3 | 37 (92%) |
| AN | Camera angles | 30 | 11 | 7 | 9 | 0 | 16 | 2 | 1 | 27 (90%) |
| PO | Camera positions | 25 | 0 | 4 | 9 | 0 | 13 | 0 | 12 | 13 (52%) |
| LM | Linear movement | 30 | 4 | 12 | 8 | 0 | 20 | 0 | 6 | 24 (80%) |
| VM | Vertical movement | 20 | 6 | 6 | 4 | 0 | 10 | 0 | 4 | 16 (80%) |
| RT | Rotation pan tilt roll | 25 | 4 | 0 | 10 | 0 | 10 | 7 | 4 | 14 (56%) |
| OR | Orbit and arc | 35 | 3 | 6 | 16 | 0 | 22 | 4 | 6 | 25 (71%) |
| TR | Tracking and following | 35 | 1 | 5 | 12 | 4 | 21 | 0 | 13 | 22 (63%) |
| AE | Aerial drone FPV | 50 | 3 | 7 | 23 | 3 | 33 | 2 | 12 | 36 (72%) |
| RV | Reveal and discovery | 50 | 0 | 2 | 14 | 4 | 20 | 0 | 30 | 20 (40%) |
| FC | Focus depth | 35 | 4 | 3 | 16 | 0 | 19 | 1 | 11 | 23 (66%) |
| LE | Lens optical zoom | 40 | 6 | 15 | 12 | 0 | 27 | 0 | 7 | 33 (82%) |
| ST | Stabilization and texture | 40 | 3 | 4 | 19 | 0 | 23 | 0 | 14 | 26 (65%) |
| CM | Compound movements | 50 | 0 | 1 | 39 | 0 | 40 | 10 | 0 | 40 (80%) |
| PV | POV subjective | 45 | 0 | 9 | 5 | 0 | 14 | 10 | 21 | 14 (31%) |
| AC | Acceleration and dynamics | 30 | 0 | 0 | 8 | 0 | 8 | 0 | 22 | 8 (27%) |
| SP | Camera speed | 20 | 6 | 1 | 11 | 0 | 12 | 0 | 2 | 18 (90%) |
| MC | Motion curves | 20 | 0 | 0 | 5 | 0 | 5 | 0 | 15 | 5 (25%) |
| CT | Camera transitions | 50 | 2 | 2 | 8 | 0 | 10 | 1 | 37 | 12 (24%) |
| AR | Architecture interiors | 40 | 0 | 0 | 8 | 15 | 23 | 0 | 17 | 23 (57%) |
| NB | Nature botanical | 50 | 0 | 2 | 14 | 9 | 25 | 0 | 25 | 25 (50%) |
| SD | Spiritual devotional | 50 | 0 | 4 | 7 | 9 | 20 | 11 | 19 | 20 (40%) |
| EM | Emotional camera language | 50 | 50 | 0 | 0 | 0 | 0 | 0 | 0 | 50 (100%) |
| CP | Cinematic presets V1 | 100 | 8 | 0 | 37 | 0 | 37 | 55 | 0 | 45 (45%) |
| PX | Cinematic presets Master Coverage | 100 | 7 | 35 | 39 | 0 | 74 | 3 | 16 | 81 (81%) |
| EX | Expanded cinematic presets | 30 | 0 | 1 | 7 | 0 | 8 | 22 | 0 | 8 (27%) |
| | **Total** | **1090** | **139** | **132** | **350** | **44** | **526** | **128** | **297** | **665** (61%) |

### 2.2 Not covered by decision, by reason

| Key | Reason (source) | Entries |
|---|---|---|
| D1 | Roll family not adopted (plan 40 "Do not adopt") | 16 |
| D2 | Persona POVs not adopted (plan 40) | 12 |
| D3 | The library's 100 untested presets not adopted; only about 28 recipes from our own ids built (plan 40, APP-188) | 71 |
| D4 | Full-circle and fine-extent orbits left out: the model does not control how far the camera turns (APP-187) | 5 |
| D5 | Idol and deity orbits: the model invents the back of the idol (plan 40 niche packs) | 4 |
| D6 | Scripture push-in: garbled Sanskrit (plan 40 niche packs) | 2 |
| D7 | Flat-object orbits, yantra and mandala (plan 40 niche packs) | 2 |
| D8 | At most two movements per shot (camera rules, plan 40 item 12, APP-186, APP-190) | 7 |
| D9 | High or aerial views of sacred places: the Sanatan niche rules are stricter (plan 41; these entries are not named there) | 5 |
| D10 | Split diopter: a lens or effect setting, kept out of the movement list (plan 29) | 1 |
| D11 | Chest and shoulder heights not distinguishable from eye level (APP-185) | 2 |
| D12 | Director and trademark names not adopted (plan 40) | 1 |
| | **Total** | **128** |

Counts add up: C 139 + other name 526 + D 128 + N 297 = 1090.

## 3. Not-covered lists by catalog

One line per reason group. D lines carry the reason key from table 2.2. N lines carry a short note on what was looked for (the note is mine, not a recorded reason). Any N or D movement could still be added by the user as a "My movement" (APP-189) with their own text; that is not counted as coverage.

### SH Shot sizes and shot types (40 entries, not covered 3: D 0, N 3)

- **N** (split screen is a layout, no camera preset): Split Frame.
- **N** (no preset; subject matter): Reflection Shot.
- **N** (a kind of content, not a camera setting): Action Shot.

### AN Camera angles (30 entries, not covered 3: D 2, N 1)

- **D11** (Chest and shoulder heights not distinguishable from eye level (APP-185)): Chest-Level, Shoulder-Level.
- **N** (no preset): Axial Angle.

### PO Camera positions (25 entries, not covered 12: D 0, N 12)

- **N** (composition word): Center Position, Off-Center Position, Foreground Position, Background Position.
- **N** (no preset): Between-Subjects Position, Side-by-Side Position, Corner Position, Under-Object Position, Inside-Environment Position, Outside-Environment Position, Concealed Position.
- **N** (descriptive word, the angle slider is subject-relative): Subject-Relative Position.

### LM Linear movement (30 entries, not covered 6: D 0, N 6)

- **N** (no preset (can be a My movement)): Diagonal Track.
- **N** (no preset): Diagonal Drift, Offset Track, Reveal Track, Advancing Reveal, Passing Track.

### VM Vertical movement (20 entries, not covered 4: D 0, N 4)

- **N** (no preset): Floor-to-Ceiling Rise, Ceiling-to-Floor Descent, Ascending Track, Descending Track.

### RT Rotation pan tilt roll (25 entries, not covered 11: D 7, N 4)

- **D1** (Roll family not adopted (plan 40 "Do not adopt")): Roll Left, Roll Right, Dutch Roll, Barrel Roll, Half Roll, Full Roll, Horizon Rotation.
- **N** (no preset): Counter-Rotation, Diagonal Rotation, Circular Rotation, Axis Rotation.

### OR Orbit and arc (35 entries, not covered 10: D 4, N 6)

- **D4** (Full-circle and fine-extent orbits left out: the model does not control how far the camera turns (APP-187)): 360° Orbit, 45° Orbit, Full-Circle Arc.
- **N** (no preset): Arc-Out, Arc-Down, Spiral-Out, Helix-Down, Eccentric Orbit, Environment-Centered Orbit.
- **D1** (Roll family not adopted (plan 40 "Do not adopt")): Orbit with Roll.

### TR Tracking and following (35 entries, not covered 13: D 0, N 13)

- **N** (no preset): Three-Quarter Follow, Reactive Tracking, Adaptive Tracking, Lock-On Tracking, Tight Tracking, Track-and-Reveal, Track-and-Pass, Track-and-Stop.
- **N** (tracking by software, not a camera move): Face Tracking, Eye Tracking, Head Tracking, Motion Tracking.
- **N** (no match noted in plan 41): Predictive Tracking.

### AE Aerial drone FPV (50 entries, not covered 14: D 2, N 12)

- **N** (no aerial dolly preset): Drone Push-In, Drone Pull-Out.
- **D4** (Full-circle and fine-extent orbits left out: the model does not control how far the camera turns (APP-187)): Drone 360 Orbit.
- **N** (no preset): Drone Tracking, Drone Follow, Drone Leading Shot, Aerial Cross, Aerial Diagonal, Aerial Lateral Move, Low Aerial Tracking, High Aerial Tracking, FPV Rise, Aerial Zoom Reveal.
- **D1** (Roll family not adopted (plan 40 "Do not adopt")): FPV Roll.

### RV Reveal and discovery (50 entries, not covered 30: D 0, N 30)

- **N** (content reveal, no preset): Foreground Reveal, Background Reveal, Side Reveal, Front Reveal, Rear Reveal, Hidden Subject Reveal, Reveal from Darkness, Reveal from Light, Reveal from Shadow, Reveal from Smoke, Reveal from Dust, Reveal from Rain, Reveal through Water, Reveal through Reflection, Reveal through Glass, Reveal around Wall, Reveal around Corner, Reveal around Pillar, Reveal around Tree, Reveal behind Curtain, Reveal behind Veil, Reveal behind Fabric, Face Reveal, Eye Reveal, Silhouette Reveal, Statue Reveal.
- **N** (content reveal, no preset (Film look Mist and Haze exist for the look)): Reveal from Fog.
- **N** (no preset): Reveal from High Position, Movement Reveal.
- **N** (plan 40 calls temple reveals usable; no preset built): Temple Reveal.

### FC Focus depth (35 entries, not covered 12: D 1, N 11)

- **N** (no preset): Push Focus, Sharp-to-Soft Transition, Focus Drift, Focus Hunting Effect, Macro Focus Shift, Near Focus, Far Focus, Bokeh Focus Transition, Focus Pulse, Focus Sweep, Focus Snap.
- **D10** (Split diopter: a lens or effect setting, kept out of the movement list (plan 29)): Split Diopter Focus.

### LE Lens optical zoom (40 entries, not covered 7: D 0, N 7)

- **N** (no preset): Crash Zoom-Out, Punch-Out, Reverse Dolly Zoom, Bokeh Compression, Optical Refraction, Prism Effect, Lens Reflection.

### ST Stabilization and texture (40 entries, not covered 14: D 0, N 14)

- **N** (no preset): Fluid Head, Head-Mounted, Dolly Stabilized, Crane Stabilized, Jib Stabilized, Micro Drift, Camera Breathing, Running Bob, Mechanical Vibration, Wind-Induced Shake, Pendulum Sway, Gentle Rocking, Rolling Movement, Suspension Movement.

### CM Compound movements (50 entries, not covered 10: D 10, N 0)

- **D1** (Roll family not adopted (plan 40 "Do not adopt")): Orbit + Roll, Roll + Push, Roll + Pull, Roll + Orbit, Pan + Roll, Tilt + Roll.
- **D8** (At most two movements per shot (camera rules, plan 40 item 12, APP-186, APP-190)): Push + Focus + Orbit, Tracking + Reveal + Crane, Dolly + Arc + Focus, Multi-Axis Cinematic Move.

### PV POV subjective (45 entries, not covered 31: D 10, N 21)

- **N** (no preset): Running POV, Head-Turn POV, Looking-Up POV, Looking-Down POV, Side-Look POV, Interaction POV, Touch POV, Picking-Up POV, Opening POV, Reading POV, Writing POV, Passenger POV, Falling POV, Diving POV, Climbing POV, Crawling POV, Floating POV, Weightless POV, Microscope POV, Memory POV, Dream POV.
- **D2** (Persona POVs not adopted (plan 40)): Meditation POV, Prayer POV, Devotee POV, Pilgrim POV, Warrior POV, Explorer POV, Child POV, Animal POV, Bird POV, Insect POV.

### AC Acceleration and dynamics (30 entries, not covered 22: D 0, N 22)

- **N** (no camera-pace preset): Linear Acceleration, Linear Deceleration, Smooth Acceleration, Smooth Deceleration, Sudden Acceleration, Sudden Deceleration, Instant Start, Instant Stop, Gradual Start, Gradual Stop, Momentum Continuation, Momentum Release, Overshoot, Overshoot and Settle, Bounce, Rebound, Elastic Motion, Pendulum Motion, Pulse Motion, Wave Motion, Cyclic Motion.
- **N** (the speed ramp has one start and one end speed): Speed Ramp-Up and Down.

### SP Camera speed (20 entries, not covered 2: D 0, N 2)

- **N** (no camera-pace preset): Sudden, Accelerating.

### MC Motion curves (20 entries, not covered 15: D 0, N 15)

- **N** (no curve beyond four keyframe easings): Smoothstep, Smootherstep, Cubic Ease, Quintic Ease, Exponential Ease, Circular Ease, Elastic, Back, Bounce, Spring, Damped Spring, Overshoot, Anticipation, Follow-Through, Custom Curve.

### CT Camera transitions (50 entries, not covered 38: D 1, N 37)

- **N** (no transition): Spin Transition, Pull Transition, Zoom-Out Transition, Focus Transition, Defocus Transition, Lens-Flare Transition, Shadow Transition, Smoke Transition, Fog Transition, Dust Transition, Rain Transition, Water Transition, Reflection Transition, Continuous-Movement Transition.
- **D1** (Roll family not adopted (plan 40 "Do not adopt")): Roll Transition.
- **N** (in-camera transition, no preset): Dolly-Through Transition, Fly-Through Transition, Push-Through Transition, Pull-Through Transition, Object-Pass Transition, Foreground-Wipe Transition, Occlusion Transition, Doorway Transition, Window Transition, Wall Transition, Archway Transition.
- **N** (planned in plan 40 item 11 (blur transitions), not built): Blur Transition, Motion-Blur Transition.
- **N** (no check): Match-Speed Transition, Match-Composition Transition, Match-Shape Transition, Match-Scale Transition, Match-Action Transition, Match-Zoom Transition, Camera-Path Continuity, Camera-Position Match, Camera-Angle Match, Motion-Rhythm Match.

### AR Architecture interiors (40 entries, not covered 17: D 0, N 17)

- **N** (no preset): Interior Glide, Room Reveal, Room-to-Room Tracking, Doorway Entry, Doorway Exit, Archway Passage, Pillar Reveal, Column Tracking, Staircase Ascend, Staircase Descend, Window Reveal, Window Light Reveal, Exterior-to-Interior Move, Interior-to-Exterior Move, Balcony Reveal, Heritage Walkthrough, Urban Canyon Tracking.

### NB Nature botanical (50 entries, not covered 25: D 0, N 25)

- **N** (content reveal, no preset): Flower Center Reveal, Bud Reveal, Seed Macro Reveal, Underground Root Reveal, Sunlight Through Leaves Reveal.
- **N** (no preset): Pollination Macro, Pollen Tracking, Seed Dispersal Tracking, Root Tracking, Soil Surface Tracking, Soil-to-Root Transition, Stem Tracking, Bark Texture Tracking, Branch-Level Drift, Canopy Tracking, Forest Glide, Dew Drop Macro, Water Droplet Tracking, Rain-on-Leaf Tracking, Water Surface Glide, Bird Flight Tracking, Wind-in-Foliage Tracking, Grass-Level Drift, Botanical Environment Orbit.
- **N** (no preset (Film look Mist exists for the look)): Foggy Forest Tracking.

### SD Spiritual devotional (50 entries, not covered 30: D 11, N 19)

- **N** (content reveal, no preset): Divine Reveal, Diya Light Reveal, Bell-to-Temple Reveal, Lotus Reveal, Kalash Reveal.
- **D5** (Idol and deity orbits: the model invents the back of the idol (plan 40 niche packs)): Idol Orbit, Deity Three-Quarter Orbit, Deity 360° Orbit.
- **D9** (High or aerial views of sacred places: the Sanatan niche rules are stricter (plan 41; these entries are not named there)): Temple Crane-Up, Temple Crane-Down, Sunrise Crane, Temple Sunrise Aerial.
- **N** (plan 40 calls temple reveals usable; no preset built): Temple Exterior Reveal, Temple Interior Reveal.
- **N** (no preset): Pillar Reveal, Mandapa Reveal, Mala Tracking, Chakra Rotation, Incense Drift, Smoke Spiral Follow, Flower Offering Tracking, Water Blessing Tracking, Aura Orbit, Meditation Micro Drift, Contemplative Drift, Sacred Silhouette Reveal.
- **D2** (Persona POVs not adopted (plan 40)): Devotee POV.
- **D6** (Scripture push-in: garbled Sanskrit (plan 40 niche packs)): Scripture Push-In.
- **D7** (Flat-object orbits, yantra and mandala (plan 40 niche packs)): Yantra Orbit, Mandala Orbit.

### EM Emotional camera language (50 entries, not covered 0: D 0, N 0)

Nothing missing.

### CP Cinematic presets V1 (100 entries, not covered 55: D 55, N 0)

- **D5** (Idol and deity orbits: the model invents the back of the idol (plan 40 niche packs)): Divine Orbit.
- **D3** (The library's 100 untested presets not adopted; only about 28 recipes from our own ids built (plan 40, APP-188)): Forest Journey, Temple Reveal, Sunrise Reveal, Sunset Pullback, Grand Hall Reveal, Floating Dream, Memory Sequence, Light Beam Journey, Mountain Ascension, Ocean Horizon, Bird Flight, Rain Reflection, Flame Focus, Incense Meditation, Flower Bloom, Seed of Life, Root Discovery, Pilgrimage Journey, Celestial Moon, Universe Perspective, Haunted Reveal, Fight Perspective, Reunion Reveal, Dance Follow, Musical Performance, Stage Reveal, Documentary Discovery, Scientific Exploration, Medical Examination, Educational Explanation, Ayurveda Healing, Herb Discovery, Wellness Calm, Breath Meditation, Chakra Visualization, Energy Flow, Anime Hero Reveal, Animated Orbit, Dreamscape Journey, Underwater Journey, Waterfall Reveal, Desert Journey, Snow Landscape, City Establishing, Urban Tracking, Neon Night, Product Hero, Commercial Reveal, Luxury Cinematic.
- **D6** (Scripture push-in: garbled Sanskrit (plan 40 niche packs)): Ancient Scripture.
- **D2** (Persona POVs not adopted (plan 40)): Devotee Perspective.
- **D9** (High or aerial views of sacred places: the Sanatan niche rules are stricter (plan 41; these entries are not named there)): Temple Aerial.
- **D12** (Director and trademark names not adopted (plan 40)): Ghibli Nature Journey.
- **D8** (At most two movements per shot (camera rules, plan 40 item 12, APP-186, APP-190)): Ultimate Cinematic Finale.

### PX Cinematic presets Master Coverage (100 entries, not covered 19: D 3, N 16)

- **N** (no preset): Micro Drift, Breathing Frame, Foreground Sweep, Side-to-Reveal, Descending Orbit, Orbit Pull, Vertical Follow, Subject Center Lock, Tracking-to-Reveal, Valley Follow, Ridge Reveal, Detail-to-Context, S-Curve Journey.
- **N** (no hold step (second movement cannot be a stop)): Push-In with Hold.
- **D4** (Full-circle and fine-extent orbits left out: the model does not control how far the camera turns (APP-187)): Full 360° Orbit.
- **N** (no hold step): Lift and Hold.
- **N** (no aerial dolly preset): Aerial Push-In.
- **D8** (At most two movements per shot (camera rules, plan 40 item 12, APP-186, APP-190)): Push-Orbit-Crane, Cinematic Hero Finale.

### EX Expanded cinematic presets (30 entries, not covered 22: D 22, N 0)

- **D3** (The library's 100 untested presets not adopted; only about 28 recipes from our own ids built (plan 40, APP-188)): Match-Action Walkthrough, Botanical Pollinator Reveal, Temple Courtyard Parallax, Quiet Grief Two-Shot, Slow Orbit with Foreground Occlusion, Museum Artifact Inspection, River-to-Watershed Reveal, Surgical Observational Detail, Classroom Demonstration Coverage, Architectural Reflection Reveal, Pilgrim Arrival Settle, Object Scale Surprise, Sunrise Ridge Discovery, Ritual Hands Detail, Animated Character Entrance, Underwater Floating Exploration, Mountain Trail Reveal, Doorway Perspective Shift, Calm Meditation Loop, Product Material Study, Action Readability Master, POV Reading Discovery.

## 4. Gaps worth a decision (10)

1. **Two moves at the same time (CM: 39 entries counted only as one-after-the-other).** The library's Push + Tilt Up, Orbit + Rise and the like are one simultaneous move. The app's second movement field writes "X, then Y". Recommendation: test one prompt of the form "dolly in while tilting up" with VEO Studio; if the model follows it, add a "while" join to the second movement; if not, record CM as "one after the other only" and stop.
2. **Interior and architecture moves (AR: 17 of 40 not covered, 15 only as a generic move).** Doorway Entry and Exit, Staircase Ascend and Descend, Room Reveal, Window Reveal, Interior-to-Exterior and the like. The app already has the Architecture film and Property showcase chips and a Real estate guide line (APP-191), so the camera side is the missing half. Recommendation: build one small group of 6 to 8 interior moves after a short VEO test; skip the rest.
3. **Temple and sacred reveals (SD: 19 N, for example Temple Exterior and Interior Reveal, Mandapa, Pillar, Diya, Bell, Lotus, Kalash reveals).** Plan 40 calls temple reveals "usable" and nothing was built, while the niche rules forbid idol orbits, scripture push-ins and high views. Recommendation: ask for a short sacred group (about 6 reveals and slow push-ins) that follows the niche rules, written by us, not copied; confirm before anything is built.
4. **Acceleration, easing curves and speed words (AC 22 N, MC 15 N, SP 2 N).** These cannot be sent to a video model as camera instructions; our own test of Slow Motion and Speed Ramp showed no effect (APP-190). The editor side already has four easings and a clip speed ramp. Recommendation: write down a decision that they are not adopted, so they stop showing as open.
5. **Reveal from, through, around or behind something (RV: 30 N).** These name the scene, not a camera move. Recommendation: no presets; if wanted, one "Reveal through..." line in the motion-prompt writer instead. Record as a decision.
6. **Blur transitions (CT: Blur Transition and Motion-Blur Transition are N; the two Whip Tilts are only matched by Push Up and Push Down).** Plan 40 item 11 promised blur transitions; APP-190 built four slide transitions and no blur. Recommendation: build one motion-blur transition for the export, or strike it from item 11; small.
7. **Small aerial and orbit set (about 10 mirror moves: Drone Push-In, Drone Pull-Out, Aerial Push-In, FPV Rise, Spiral-Out, Helix-Down, Arc-Out, Arc-Down, Descending Orbit, Orbit Pull).** Each mirrors a move the app has. Recommendation: add Spiral Out, Descending Orbit and Aerial Push-In and Pull-Out after one VEO test each; leave the rest.
8. **Nature and macro content tracks (NB: 25 N, for example root, soil, dew drop, droplet, seed, pollination, bark, grass-level).** Macro or low moves with a subject. The app has Macro slow push, Botanical slide and the Botanical macro chip. Recommendation: add 3 or 4 macro starters to the Nature group (dew drop, grass level, pollination), nothing more.
9. **Camera positions (PO: 12 N) and software-tracking words (TR: Face, Eye, Head, Motion, Predictive, Reactive, Adaptive, Lock-On, Tight Tracking and more, 13 N in all).** Placement words and AI-tracking terms, not camera instructions. Recommendation: record as decisions and drop.
10. **"No Movement" still writes no locked-camera sentence (APP-193, still open).** At least nine library entries are static or locked-off (Static Portrait Shot, Locked-Off Camera, Static Tripod, Static, Locked Portrait, Atmospheric Static, Long Observation, Symmetry Lock, Stillness Shot) and rest on that sentence. Recommendation: allow one paid VEO test, then decide whether No Movement should add "locked-off camera, no camera movement".

Also noticed, not in the ten: the app has no composition picker (chapter 04: thirds, centre, symmetry, leading lines, negative space), and the generator's PRESET_IDS.md and Python checker on D: still lack the new ids (GEN-042, already tracked).

## 5. What the library holds besides names, and why most was not used

- **Per entry, in each of the 26 catalogs:** id, original source line, a classification (22 distinct types), a "source-listed description" (empty for 590 of 1090 entries; 493 distinct non-empty texts among the other 500, 1 to 6 words each, for example "MCU + slow dolly-in"), and four lines that are the same in every entry: a "Narrative function" (6 distinct generic sentences ending "This is editorial interpretation"), a "Compatibility check" (1 sentence for all 1090), a "Suggested AI prompt" (1 template sentence for all 1090 with 7 placeholders: [SUBJECT], [SETTING], [START_FRAME], [SUBJECT_IDENTITY], [SCREEN_DIRECTION], [END_FRAME], [DURATION]), "Negative guidance" (1 sentence, identical) and "QA" (1 sentence, identical). Only the name and the short description carry information.
- **Chapters (34 files):** verbatim pieces of the source chat: lists of shot sizes, angles, composition styles, movements, genre language, continuity rules, the 100 V1 presets, the AI Director and its scoring model, a prompt compiler, path geometry, a 12-row combination matrix, a 13-line universal negative prompt, a data schema, model adapters, CMS, QA and quality score, governance, shot planning, prompt examples and a roadmap.
- **Technical folder:** a JSON schema, an adapter example with an empty provider list ("No provider capabilities are asserted or verified"), a shot-plan example and an implementation guide that says itself it is a proposal and provides "no tested adapters".
- **Why most was not used:** (1) the prompt, negative, compatibility and QA lines are one sentence repeated and unusable as written, and the generic negative block contradicts rack focus, snap and whip moves (plan 40); (2) the library states no model support and its adapter file is empty, so nothing says what a video model will do, while our own VEO Studio tests (34 movements in APP-118, 8 more in APP-196) found 7 of the first 34 not followed and some wording with no effect; (3) CMS, governance, versioning, scoring and a Director are products of their own, and the app has its own Director and storyboard; (4) the 100 + 100 + 30 presets are untested and mostly recombine single moves; (5) the master file copies the other files. What was taken: the names and ideas (57 new movements in APP-118 and APP-187, 13 shot types, 8 lenses, the Focus, stability and pace options, 3 angle chips and the 50-emotion table across APP-185 to APP-195), the chapter rules (continuity, reveals, two-movement limit, locked camera for text cards) and the list of what a motion prompt should say.

## 6. Evidence

- Library read from `F:\AI video improvement\AI_CAMERA_SHOTS_MOVEMENTS_COMPLETE_LIBRARY\AI_CAMERA_SHOTS_MOVEMENTS_COMPLETE`; SHA-256 identical to the Downloads copy for all 71 files.
- Counts: `DATA/normalized_records.json` (1,090 records, 26 codes), checked against `normalized_records.csv` (1,090 rows), the crosswalk (1,060 rows) and the 1,090 `### CAM-` headings in `CATALOG/*.md`. Master file: 124 of 14,387 non-blank lines (0.86%) are found in no other file, which agrees with plan 40.
- App side read: `src/data/shotPresetIds.ts`, `cameraData.ts`, `shotTypeData.ts`, `cameraFeel.ts`, `cameraRules.ts`, `emotionCamera.ts`, `cinematicPresets.ts`, `src/constants.tsx` (transitions), `src/types.ts` (TransitionType), `src/data/filmLookData.ts`, `src/fx/effects/lensPhysics`, `opticsLab`, `src/fx/keyframes.ts` (easings), `src/services/cameraLint.ts`, `cameraAdvice.ts`, `ProjectHubWorkspace.tsx` (angle chips and sliders).
- Plans and records read: `future-improvements/29`, `40`, `41`; `tracker/APP.md` rows APP-183 to APP-195 and APP-201; `CHANGELOG.md` sections 3.2.145 down to 3.2.136.
- Scripts and data, in the session scratchpad `C:\Users\Eternal\AppData\Local\Temp\claude\1711858639603de2\735ad421-decf-4651-b783-57d8404eacda\scratchpad\`: `map1.txt`, `map2.txt`, `map3.txt` (the hand-written name-to-app tables, 1,040 rows), `classify.py` (applies them, fails if a record or a table row is unused, matches EM against `emotionCamera.ts`), `texts.py` and `genreport.py` (build this report), `classified.json` and `camzip-classification.csv` (all 1,090 entries with status, sub-kind and the app item or reason).
- Not done: nothing was tried in the running app or with a video model; the S, K and J calls are judgement; app labels were read from source, not seen on screen.

## Appendix A. Covered and covered under another name, per catalog

Format: library name -> app item [kind]. S same thing, K combination or close, J generic movement with the subject in the text.

### SH Shot sizes and shot types

- **Covered (21):** Extreme Wide Shot (EWS); Wide Shot (WS); Medium Long Shot (MLS); Cowboy Shot; Medium Shot (MS); Medium Close-Up (MCU); Close-Up (CU); Big Close-Up (BCU); Extreme Close-Up (ECU); Insert Shot; Reaction Shot; Establishing Shot; Two-Shot; Group Shot; Over-the-Shoulder (OTS); Point-of-View (POV); Profile Shot; Dirty Single; Frame Within Frame; Overhead Shot; Environmental Portrait.
- **Covered under another name (16):** Extreme Long Shot (ELS) -> Extreme Wide [S]; Long Shot (LS) -> Wide Shot [S]; Full Shot (FS) -> Full Body [S]; Full Length Shot (FLS) -> Full Body [S]; Medium Full Shot (MFS) -> Medium Long Shot / Cowboy Shot (close, not identical) [K]; American Shot -> Cowboy Shot [S]; Extreme Macro Shot -> Macro / Extreme Close Up + 100mm Macro lens [K]; Cutaway Shot -> Detail / B-Roll (a cutaway is a B-roll insert) [K]; Master Shot -> Wide Shot / Establishing Shot (a master is a wide covering the scene) [K]; Three-Shot -> Group Shot [K]; Silhouette Shot -> Lighting preset Silhouette (a lighting choice, not a camera one) [K]; Clean Single -> Close Up or Medium Shot (a plain single) [K]; Ground-Level Shot -> Worm's Eye View / Knee-Level Camera [K]; Detail Shot -> Detail / B-Roll [S]; Static Portrait Shot -> Close Up + No Movement + Locked-off tripod [K]; Moving Portrait Shot -> Close Up or Medium Close-Up + a movement (cinematic preset Intimate handheld) [K].

### AN Camera angles

- **Covered (11):** Low Angle; High Angle; Worm's-Eye; Knee-Level; Waist-Level; Above-Eye-Level; Below-Eye-Level; Overhead; Dutch Angle; Side Angle; Front Angle.
- **Covered under another name (16):** Eye-Level -> Angle Front, pitch 0 (the default; chips Above Eye and Below Eye are measured from it) [S]; Bird's-Eye -> Top-Down 90 degrees angle chip / Overhead [S]; Ground Angle -> Worm's Eye View / Knee-Level Camera [K]; Face-Level -> Angle Front, pitch 0 (eye level) [S]; Canted Angle -> Dutch Angle [S]; Rear Angle -> Angle Back [S]; Three-Quarter Front -> Angle slider (yaw -180 to 180); 3/4 chips exist for characters only [K]; Three-Quarter Rear -> Angle slider (yaw -180 to 180) [K]; Profile Angle -> Profile Shot / Angle Side [S]; Oblique Angle -> Angle slider yaw plus pitch [K]; Flat Angle -> Angle Front (straight-on) [K]; Counter-Angle -> Angle slider yaw 180 (Back) [K]; POV Angle -> Point of View shot type [S]; Elevated Oblique -> High Angle plus yaw on the angle slider [K]; Aerial Angle -> Top-Down 90 degrees chip / aerial movements [K]; Reverse Angle -> Angle slider yaw 180 (Back) [K].

### PO Camera positions

- **Covered under another name (13):** Front Position -> Angle Front [S]; Rear Position -> Angle Back [S]; Left Position -> Angle slider yaw -90 [K]; Right Position -> Angle slider yaw 90 [K]; Over-Shoulder Position -> Over The Shoulder [S]; Doorway Position -> Frame Within Frame [K]; Window Position -> Frame Within Frame [K]; Behind-Object Position -> Dirty Single / Frame Within Frame (foreground object) [K]; Through-Object Position -> Frame Within Frame [K]; Above-Object Position -> Overhead / High Angle [K]; Framed Position -> Frame Within Frame [S]; Elevated Position -> High Angle [K]; Ground Position -> Worm's Eye View / Knee-Level Camera [K].

### LM Linear movement

- **Covered (4):** Dolly-In; Dolly-Out; Truck Left; Truck Right.
- **Covered under another name (20):** Push-In -> Dolly In [S]; Pull-Out -> Dolly Out [S]; Track Forward -> Forward Tracking [S]; Track Backward -> Backward Tracking [S]; Lateral Track Left -> Truck Left [S]; Lateral Track Right -> Truck Right [S]; Parallel Track -> Side Tracking [S]; Leading Track -> Lead Shot [S]; Trailing Track -> Follow Shot [S]; Approach -> Dolly In [K]; Retreat -> Dolly Out [K]; Cross Track -> Truck Left / Truck Right [K]; Glide Forward -> Dolly In + Smooth gimbal [K]; Glide Backward -> Dolly Out + Smooth gimbal [K]; Slide Left -> Truck Left [S]; Slide Right -> Truck Right [S]; Forward Drift -> Dolly In + Camera pace Very slow [K]; Backward Drift -> Dolly Out + Camera pace Very slow [K]; Side Drift -> Truck + Camera pace Very slow [K]; Retreating Reveal -> Pull Back Reveal [S].

### VM Vertical movement

- **Covered (6):** Pedestal Up; Pedestal Down; Crane Up; Crane Down; Jib Up; Jib Down.
- **Covered under another name (10):** Boom Up -> Crane Up [S]; Boom Down -> Crane Down [S]; Rise -> Pedestal Up [S]; Descend -> Pedestal Down [S]; Vertical Lift -> Pedestal Up [S]; Vertical Drop -> Pedestal Down [S]; Elevation Reveal -> Cinematic preset Ground to rise [K]; Ground-to-Subject Rise -> Low-Angle Rise [K]; Subject-to-Sky Rise -> Crane Up / preset Ground to sky [K]; Floating Vertical Rise -> Pedestal Up + Smooth gimbal (emotion Serenity) [K].

### RT Rotation pan tilt roll

- **Covered (4):** Pan Left; Pan Right; Tilt Up; Tilt Down.
- **Covered under another name (10):** Slow Pan Left -> Pan Left + Camera pace Slow [K]; Slow Pan Right -> Pan Right + Camera pace Slow [K]; Fast Pan Left -> Pan Left + Camera pace Fast [K]; Fast Pan Right -> Pan Right + Camera pace Fast [K]; Slow Tilt Up -> Tilt Up + Camera pace Slow [K]; Slow Tilt Down -> Tilt Down + Camera pace Slow [K]; Fast Tilt Up -> Tilt Up + Camera pace Fast [K]; Fast Tilt Down -> Tilt Down + Camera pace Fast [K]; Pan-Tilt Combination -> Pan, then Tilt (second movement, one after the other) [K]; Tilt-Pan Combination -> Tilt, then Pan (second movement) [K].

### OR Orbit and arc

- **Covered (3):** Arc Left; Arc Right; Spiral-In.
- **Covered under another name (22):** Orbit Left -> Orbit Counter-Clockwise or Clockwise (left and right not mapped) [K]; Orbit Right -> Orbit Clockwise or Counter-Clockwise (left and right not mapped) [K]; 180° Orbit -> Orbit Half Circle [S]; 90° Orbit -> Orbit Quarter Circle [S]; Partial Orbit -> Orbit Quarter or Half Circle [K]; Half-Circle Arc -> Orbit Half Circle [S]; Arc-In -> Spiral In [K]; Arc-Up -> Spiral Up [K]; Wraparound -> Orbit [K]; Reveal Orbit -> Orbit Reveal [S]; Reverse Orbit -> Orbit Clockwise / Counter-Clockwise (the opposite one) [K]; Helix-Up -> Spiral Up [S]; Orbital Drift -> Orbit + Camera pace Very slow [K]; Tight Orbit -> Orbit + Close Up shot type [K]; Wide Orbit -> Orbit + Wide / Extreme Wide (preset Aerial orbit) [K]; Orbit with Push-In -> Orbit, then Dolly In (second movement) [K]; Orbit with Pull-Out -> Orbit, then Dolly Out (second movement) [K]; Orbit with Rise -> Spiral Up [K]; Orbit with Descent -> Orbit, then Pedestal Down (second movement) [K]; Orbit with Tilt -> Orbit, then Tilt (second movement) [K]; Subject-Centered Orbit -> Orbit (the prompt says the subject stays centered) [S]; Orbit Reveal Transition -> Orbit Reveal [K].

### TR Tracking and following

- **Covered (1):** Follow Shot.
- **Covered under another name (21):** Chase Shot -> Follow Shot + Camera pace Fast (preset Action chase) [K]; Leading Shot -> Lead Shot [S]; Trailing Shot -> Follow Shot [S]; Rear Follow -> Follow Shot [S]; Front Follow -> Lead Shot [S]; Side Follow -> Side Tracking [S]; Left-Side Follow -> Side Tracking (no left or right choice) [K]; Right-Side Follow -> Side Tracking (no left or right choice) [K]; Over-Shoulder Follow -> Follow Shot + Over The Shoulder shot type [K]; Walk-and-Talk Tracking -> Genre starter Walk and talk (Backward Tracking) [K]; Running Follow -> Preset Action chase [K]; Walking Follow -> Preset Suspense follow / Follow Shot [K]; Crawling Follow -> Follow Shot (low frame) [J]; Vehicle Follow -> Follow Shot / Side Tracking [J]; Bicycle Follow -> Follow Shot / Side Tracking [J]; Animal Follow -> Genre starter Follow from a distance [K]; Object Follow -> Follow Shot [J]; Loose Tracking -> Follow Shot + Subtle handheld [K]; Track-and-Arc -> Follow Shot, then Arc (second movement) [K]; Track-and-Rise -> Follow Shot, then Pedestal Up / Crane Up (second movement) [K]; Track-and-Descend -> Follow Shot, then Pedestal Down (second movement) [K].

### AE Aerial drone FPV

- **Covered (3):** FPV Dive; FPV Gap Pass; FPV Close Pass.
- **Covered under another name (33):** Aerial Establishing Shot -> Preset Aerial rise reveal [K]; Drone Rise -> Aerial Rise [S]; Drone Descent -> Aerial Descent [S]; Drone Orbit Left -> Preset Aerial orbit [K]; Drone Orbit Right -> Preset Aerial orbit [K]; Drone Chase -> FPV Drone [K]; Drone Reveal -> Preset Aerial rise reveal [K]; Aerial Sweep -> Drone Flyover [K]; Aerial Tilt Reveal -> Tilt Reveal + Extreme Wide [K]; Aerial Pullback Reveal -> Pull Back Reveal + Extreme Wide [K]; Aerial Rise Reveal -> Preset Aerial rise reveal [S]; Aerial Descending Reveal -> Aerial Descent [K]; Top-Down Tracking -> Drone Top-Down Tracking [S]; Bird's-Eye Tracking -> Drone Top-Down Tracking [S]; Canopy Flyover -> Drone Flyover [J]; Mountain Flyover -> Drone Flyover [J]; Valley Flythrough -> Preset Drone fly-through (FPV Drone) [K]; River Follow -> Preset River journey [K]; Coastline Follow -> Preset River journey (low sideways travel) [K]; Forest Flythrough -> FPV Drone / Drone fly-through [J]; Building Flyaround -> Preset Aerial orbit [K]; Monument Flyaround -> Preset Aerial orbit [K]; FPV Flythrough -> FPV Drone [S]; FPV Chase -> FPV Drone [K]; FPV Spiral -> FPV Drone + Spiral Up (second movement) [K]; FPV Orbit -> FPV Drone, then Orbit (second movement) [K]; FPV Speed Ramp -> FPV Drone + per-clip speed ramp on the Timeline (editor side) [K]; Aerial Helix -> Spiral Up [S]; Aerial Spiral -> Spiral Up / Spiral In [K]; Aerial-to-Ground Transition -> Aerial Descent [K]; Ground-to-Aerial Transition -> Aerial Rise [K]; Aerial Scale Reveal -> Preset Epic landscape reveal / Aerial rise reveal [K]; Aerial Horizon Reveal -> Tilt Reveal / Aerial Rise [K].

### RV Reveal and discovery

- **Covered under another name (20):** Slow Reveal -> Reveal movements (Pull Back, Pan, Tilt, Orbit Reveal) + Camera pace Slow [K]; Fast Reveal -> Reveal movements + Camera pace Fast [K]; Reveal through Window -> Frame Within Frame [K]; Reveal through Doorway -> Frame Within Frame [K]; Reveal through Archway -> Frame Within Frame [K]; Reveal behind Object -> Genre starter Threat behind the foreground (Arc Left) [K]; Reveal from Low Position -> Low-Angle Rise [K]; Ground-to-Sky Reveal -> Preset Ground to sky [S]; Sky-to-Ground Reveal -> Tilt Down / Crane Down [K]; Landscape Reveal -> Preset Epic landscape reveal [K]; Mountain Reveal -> Preset Epic landscape reveal [J]; Ocean Reveal -> Preset Epic landscape reveal [J]; Forest Reveal -> Genre starter Habitat reveal / Epic landscape reveal [J]; City Reveal -> Genre starter City at dawn [J]; Architectural Reveal -> Preset Pull-back reveal / Symmetrical push [K]; Scale Reveal -> Preset Epic landscape reveal / Pull-back reveal [K]; Depth Reveal -> Parallax [K]; Focus Reveal -> Focus Rack focus to the subject [K]; Rack-Focus Reveal -> Focus Rack focus to the subject [S]; Multi-Layer Reveal -> Parallax / preset Detail parallax [K].

### FC Focus depth

- **Covered (4):** Rack Focus; Shallow Focus; Deep Focus; Soft Focus.
- **Covered under another name (19):** Pull Focus -> Focus pull between two subjects [S]; Foreground-to-Background Focus -> Focus pull between two subjects [K]; Background-to-Foreground Focus -> Rack focus to the subject (from blurred foreground to sharp subject) [K]; Subject-to-Environment Focus -> Focus pull between two subjects [K]; Environment-to-Subject Focus -> Rack focus to the subject [K]; Face-to-Object Focus -> Focus pull between two subjects [K]; Object-to-Face Focus -> Focus pull between two subjects [K]; Eye Focus Shift -> Focus pull between two subjects [K]; Dual Subject Focus -> Focus pull between two subjects [K]; Selective Focus -> Focus Shallow depth of field [S]; Sharp Focus -> Focus held on the subject / Deep focus [K]; Soft-to-Sharp Transition -> Rack focus to the subject [K]; Defocus Reveal -> Rack focus to the subject [K]; Focus Breathing -> Optics Lab effect Focus Breathing (post effect, Timeline) [K]; Focus Lock -> Focus held on the subject [S]; Focus Tracking -> Focus held on the subject [K]; Continuous Focus -> Focus held on the subject [K]; Infinity Focus -> Deep focus [K]; Blur-to-Reveal -> Rack focus to the subject [K].

### LE Lens optical zoom

- **Covered (6):** Snap Zoom; Dolly Zoom; Bloom; Halation; Light Leak; Vignette.
- **Covered under another name (27):** Wide-Angle Expansion -> Lenses 14, 20, 24, 28 mm [K]; Ultra-Wide Perspective -> 14mm Ultra Wide [S]; Fisheye Distortion -> 8mm Fisheye [S]; Telephoto Compression -> 135mm and 200mm Telephoto [S]; Perspective Compression -> 135mm and 200mm Telephoto [K]; Perspective Expansion -> Lenses 14, 20, 24 mm [K]; Anamorphic Look -> 40mm Anamorphic 2x [S]; Macro Magnification -> 100mm Macro [S]; Optical Zoom-In -> Zoom In [S]; Optical Zoom-Out -> Zoom Out [S]; Crash Zoom-In -> Crash Zoom [S]; Slow Zoom-In -> Zoom In (prompt: slow zoom in) [S]; Slow Zoom-Out -> Zoom Out (prompt: slow zoom out) [S]; Punch-In -> Snap Zoom / Crash Zoom [K]; Zoom Whip -> Whip Zoom [S]; Zoom Transition -> Transition Zoom In (editor) [K]; Vertigo Zoom -> Dolly Zoom [S]; Lens Flare -> Film look Optical Lens Flare [S]; Anamorphic Flare -> Film look Optical Anamorphic Flare [S]; Diffusion -> Film look Optical Soft Glow [K]; Soft Lens -> Film look Optical Soft Glow / Focus Soft focus [K]; Chromatic Aberration -> Lens Physics and Optics Lab effects (Timeline post effects) [S]; Barrel Distortion -> 8mm Fisheye / Distortion Trim in Lens Physics [K]; Pincushion Distortion -> Distortion Trim in Lens Physics and Optics Lab [K]; Lens Breathing -> Optics Lab Focus Breathing [K]; Bokeh Expansion -> Film look Optical Bokeh [K]; Ghosting -> Optics Lab Flare Ghosts [K].

### ST Stabilization and texture

- **Covered (3):** Handheld; Subtle Handheld; Gimbal.
- **Covered under another name (23):** Locked-Off Camera -> Stability Locked-off tripod [S]; Static Tripod -> Stability Locked-off tripod [S]; Heavy Handheld -> Stability Strong handheld [S]; Documentary Handheld -> Stability Subtle handheld [K]; Shoulder-Mounted -> Shoulder Follow (tested: not shown) [K]; Chest-Mounted -> Bodycam [K]; Body-Mounted -> Bodycam [K]; Steadicam -> Stability Smooth gimbal [K]; Glidecam -> Stability Smooth gimbal [K]; Drone Stabilized -> Stability Smooth gimbal [K]; Floating Camera -> Stability Smooth gimbal [K]; Gentle Sway -> Stability Subtle handheld [K]; Walking Bob -> POV Walking (tested: not followed) [K]; Vehicle Vibration -> Dashcam [K]; Imperfect Stabilization -> Stability Subtle handheld [K]; Motion Stabilized -> Stability Smooth gimbal [K]; Hyper-Stabilized -> Stability Smooth gimbal / Locked-off tripod [K]; Smooth Floating Motion -> Stability Smooth gimbal [K]; Organic Movement -> Stability Subtle handheld [K]; Controlled Shake -> Camera Shake / Strong handheld [K]; Shaky Cam -> Camera Shake [S]; Chaotic Shake -> Stability Found-footage shake [K]; Natural Operator Movement -> Stability Subtle handheld [K].

### CM Compound movements

- **Covered under another name (40):** Push + Tilt Up -> Dolly In, then Tilt Up (one after the other) [K]; Push + Tilt Down -> Dolly In, then Tilt Down (one after the other) [K]; Pull + Tilt Up -> Dolly Out, then Tilt Up (one after the other) [K]; Pull + Tilt Down -> Dolly Out, then Tilt Down (one after the other) [K]; Push + Orbit -> Dolly In, then Orbit (one after the other) [K]; Pull + Orbit -> Dolly Out, then Orbit (one after the other) [K]; Orbit + Rise -> Spiral Up [K]; Orbit + Descent -> Orbit, then Pedestal Down (one after the other) [K]; Truck + Pan -> Truck, then Pan (one after the other) [K]; Truck + Tilt -> Truck, then Tilt (one after the other) [K]; Crane + Pan -> Crane Up, then Pan (one after the other) [K]; Crane + Tilt -> Crane Up, then Tilt (one after the other) [K]; Crane + Orbit -> Crane Up, then Orbit (one after the other) [K]; Dolly + Rack Focus -> Dolly In + Focus Rack focus (focus control) [K]; Pullback + Rack Focus -> Dolly Out + Focus Rack focus (focus control) [K]; Tracking + Pan -> Follow Shot, then Pan (one after the other) [K]; Tracking + Tilt -> Follow Shot, then Tilt (one after the other) [K]; Tracking + Orbit -> Tracking 360 / Follow Shot, then Orbit [K]; Tracking + Rise -> Follow Shot, then Pedestal Up (one after the other) [K]; Tracking + Descend -> Follow Shot, then Pedestal Down (one after the other) [K]; Arc + Push -> Arc, then Dolly In (one after the other) [K]; Arc + Pull -> Arc, then Dolly Out (one after the other) [K]; Arc + Rise -> Arc, then Pedestal Up (one after the other) [K]; Arc + Descent -> Arc, then Pedestal Down (one after the other) [K]; Pedestal + Orbit -> Pedestal Up, then Orbit (one after the other) [K]; Pedestal + Tilt -> Pedestal Up, then Tilt (one after the other) [K]; Zoom + Pan -> Zoom, then Pan (one after the other) [K]; Zoom + Tilt -> Zoom, then Tilt (one after the other) [K]; Dolly + Zoom -> Dolly Zoom shot type [S]; Crane + Pullback -> Crane Up, then Dolly Out (one after the other) [K]; Crane + Push-In -> Crane Up, then Dolly In (one after the other) [K]; Rise + Pullback -> Pedestal Up, then Dolly Out (one after the other) [K]; Descend + Push-In -> Pedestal Down, then Dolly In (one after the other) [K]; Aerial Rise + Tilt Down -> Aerial Rise, then Tilt Down (one after the other) [K]; Aerial Pullback + Rise -> Pull Back Reveal, then Aerial Rise (one after the other) [K]; Aerial Orbit + Rise -> Spiral Up / Orbit, then Aerial Rise [K]; Aerial Orbit + Descent -> Orbit, then Aerial Descent (one after the other) [K]; Spiral + Push -> Spiral In / Spiral Up, then Dolly In [K]; Spiral + Pull -> Spiral Up, then Dolly Out [K]; Helix + Tracking -> Spiral Up, then Follow Shot [K].

### PV POV subjective

- **Covered under another name (14):** First-Person POV -> Point of View shot type [S]; Walking POV -> POV Walking (tested: not followed) [S]; Slow Walking POV -> POV Walking + Camera pace Slow [K]; Hand POV -> POV Hands in Frame [S]; Object-Holding POV -> POV Hands in Frame [K]; Driving POV -> POV Driving [S]; Flying POV -> FPV Drone [K]; Swimming POV -> POV Swimming [S]; Drone POV -> FPV Drone [S]; FPV POV -> FPV Drone [S]; Telescope POV -> POV Binoculars [K]; Thermal POV -> Thermal Look [S]; Night-Vision POV -> Night-Vision Look [S]; Surveillance POV -> Genre starter Surveillance [K].

### AC Acceleration and dynamics

- **Covered under another name (8):** Constant Velocity -> Camera pace Steady [K]; Ease-In -> Timeline keyframe easing Ease In and speed-ramp Ease In (editor side, not a prompt) [K]; Ease-Out -> Timeline keyframe easing Ease Out and speed-ramp Ease Out (editor side) [K]; Ease-In-Out -> Timeline keyframe easing Ease In/Out (editor side) [K]; Variable Speed -> Per-clip speed ramp on the Timeline (editor side) [K]; Speed Ramp-Up -> Per-clip speed ramp on the Timeline (editor side) [K]; Speed Ramp-Down -> Per-clip speed ramp on the Timeline (editor side) [K]; Dynamic Speed Shift -> Per-clip speed ramp on the Timeline (editor side) [K].

### SP Camera speed

- **Covered (6):** Very Slow; Slow; Steady; Brisk; Fast; Very Fast.
- **Covered under another name (12):** Static -> Movement No Movement [S]; Nearly Imperceptible -> Camera pace Very slow (note: too slow can look like no movement) [K]; Ultra Slow -> Camera pace Very slow [K]; Extremely Slow -> Camera pace Very slow [K]; Gentle -> Camera pace Slow [K]; Relaxed -> Camera pace Slow [K]; Moderate -> Camera pace Steady [K]; Normal -> Camera pace Steady [K]; Rapid -> Camera pace Very fast [K]; Explosive -> Camera pace Very fast [K]; Variable -> Per-clip speed ramp on the Timeline (editor side) [K]; Speed-Ramped -> Per-clip speed ramp on the Timeline (editor side); the Speed Ramp movement text had no effect in tests [K].

### MC Motion curves

- **Covered under another name (5):** Linear -> Timeline keyframe easing Linear (editor side) [K]; Ease-In -> Timeline keyframe easing Ease In (editor side) [K]; Ease-Out -> Timeline keyframe easing Ease Out (editor side) [K]; Ease-In-Out -> Timeline keyframe easing Ease In/Out (editor side) [K]; S-Curve -> Timeline keyframe easing Ease In/Out (editor side) [K].

### CT Camera transitions

- **Covered (2):** Whip Pan Left; Whip Pan Right.
- **Covered under another name (10):** Whip Tilt Up -> Transition Push Up (a slide, not a blur) [K]; Whip Tilt Down -> Transition Push Down (a slide, not a blur) [K]; Whip Zoom -> Movement Whip Zoom (a camera move, not a transition) [K]; Push Transition -> Transitions Push Up, Push Down and Swipe Left [K]; Zoom-In Transition -> Transition Zoom In [S]; Light-Flash Transition -> Transition Lightning Flash [S]; Darkness Transition -> Transition Fade to Black [K]; Match-Movement Transition -> Continuity review is told the neighbouring shots' movement and lens (APP-186) [K]; Match-Direction Transition -> Camera rule on screen direction and the opposite-direction warning (APP-186, APP-194) [K]; Camera-Direction Continuity -> Camera rule on screen direction and the opposite-direction warning (APP-186, APP-194) [K].

### AR Architecture interiors

- **Covered under another name (23):** Architectural Push-In -> Preset Symmetrical push / Dolly In [K]; Architectural Pullback -> Preset Corridor retreat / Dolly Out [K]; Monumental Reveal -> Preset Ground to sky [K]; Symmetry Push -> Preset Symmetrical push [K]; Symmetry Pullback -> Preset Corridor retreat [K]; Corridor Tracking -> Forward Tracking / Dolly In in a corridor (starter Unseen corridor) [J]; Hallway Dolly -> Preset Symmetrical push [K]; Staircase Follow -> Follow Shot [J]; Ceiling Reveal -> Tilt Reveal / Tilt Up [J]; Floor-to-Ceiling Tilt -> Tilt Up [J]; Ceiling-to-Floor Tilt -> Tilt Down [J]; Interior Orbit -> Orbit [J]; Interior Crane-Up -> Crane Up [J]; Interior Crane-Down -> Crane Down [J]; Atrium Rise -> Pedestal Up / Crane Up [J]; Atrium Descent -> Pedestal Down / Crane Down [J]; Gallery Tracking -> Side Tracking [J]; Museum Tracking -> Side Tracking [J]; Monument Orbit -> Orbit [J]; Facade Rise -> Pedestal Up / preset Ground to rise [J]; Roof Reveal -> Tilt Reveal [J]; Building Flyaround -> Preset Aerial orbit [K]; Architectural Aerial Pullback -> Pull Back Reveal + Extreme Wide [K].

### NB Nature botanical

- **Covered under another name (25):** Macro Push-In -> Preset Macro slow push [S]; Macro Pull-Out -> Dolly Out + Macro / Extreme Close Up + 100mm Macro lens [K]; Macro Slide Left -> Truck Left + Macro / Extreme Close Up + 100mm Macro lens [K]; Macro Slide Right -> Preset Botanical slide [S]; Macro Tracking -> Side Tracking + Macro shot type and lens [K]; Macro Orbit -> Orbit + Macro shot type and lens [K]; Macro Arc -> Arc + Macro shot type and lens [K]; Macro Tilt-Up -> Tilt Up + Macro shot type and lens [K]; Macro Tilt-Down -> Tilt Down + Macro shot type and lens [K]; Leaf-Level Tracking -> Side Tracking + macro lens [J]; Leaf Surface Glide -> Truck + macro lens [J]; Leaf Vein Tracking -> Truck + macro lens [J]; Petal Tracking -> Truck + macro lens [J]; Petal Orbit -> Orbit + macro lens [J]; Flower Opening Timelapse -> Movement Time-lapse (genre chip Botanical macro) [K]; Canopy Rise -> Crane Up / starter Habitat reveal [J]; Forest Reveal -> Starter Habitat reveal / preset Epic landscape reveal [J]; River Tracking -> Preset River journey [K]; Stream-Level Tracking -> Preset River journey [K]; Mountain Rise Reveal -> Preset Epic landscape reveal [J]; Horizon Sweep -> Pan Left / Pan Right + Wide [J]; Wildlife Follow -> Genre starter Follow from a distance [K]; Animal Eye Close-Up -> Genre starter Patient detail (Close Up, 200mm) [K]; Nature Aerial Reveal -> Preset Aerial rise reveal [K]; Seasonal Landscape Pullback -> Preset Pull-back reveal [K].

### SD Spiritual devotional

- **Covered under another name (20):** Sacred Slow Push-In -> Dolly In (emotion row Sacredness: slow centred push toward a sacred place) [K]; Divine Pullback -> Dolly Out / Pull Back Reveal [J]; Sanctum Approach -> Dolly In (emotion row Sacredness) [K]; Sanctum Pullback -> Dolly Out [J]; Temple Corridor Tracking -> Forward Tracking / Dolly In [J]; Pradakshina Orbit -> Orbit Clockwise (plan 40: usable with clockwise added) [S]; Pilgrim Follow -> Follow Shot [J]; Prayer-Hand Close-Up -> Insert Shot / Close Up [J]; Sacred Object Orbit -> Orbit [J]; Aarti Flame Macro -> Macro / Extreme Close Up + 100mm Macro [J]; Flame-to-Deity Rack Focus -> Focus Rack focus to the subject (many models do not follow it) [K]; Sacred River Tracking -> Preset River journey [K]; Skyward Tilt -> Tilt Up (emotion row Spiritual Awakening) [S]; Moonrise Tilt -> Tilt Up [J]; Cosmic Pullback -> Pull Back Reveal (emotion row Cosmic Wonder, starter Cosmic pull-back) [S]; Cosmic Expansion -> Pull Back Reveal / Zoom Out [K]; Divine Scale Reveal -> Preset Epic landscape reveal [K]; Light Beam Push -> Dolly In [J]; Meditation Float -> Pedestal Up + Smooth gimbal (emotion row Serenity) [K]; Stillness Shot -> No Movement + Locked-off tripod [S].

### EM Emotional camera language

- **Covered (50):** Peace; Calm; Serenity; Meditation; Devotion; Reverence; Awe; Wonder; Mystery; Suspense; Fear; Horror; Dread; Shock; Sadness; Grief; Loneliness; Nostalgia; Intimacy; Love; Tenderness; Hope; Inspiration; Transformation; Discovery; Curiosity; Confidence; Power; Authority; Heroism; Victory; Triumph; Urgency; Action; Chaos; Anger; Conflict; Tension; Relief; Release; Grandeur; Majesty; Sacredness; Spiritual Awakening; Cosmic Wonder; Elegance; Playfulness; Celebration; Contemplation; Finality.

### CP Cinematic presets V1

- **Covered (8):** Emotional Push-In; Epic Landscape Reveal; Emotional Pullback; Action Chase; Power Reveal; River Journey; Royal Entrance; Romantic Orbit.
- **Covered under another name (37):** Hero Entrance -> Preset Power reveal / starter Hero advances [K]; Botanical Macro -> Presets Botanical slide, Macro slow push [K]; Sacred Approach -> Emotion row Sacredness (slow dolly in) [K]; Meditation Flow -> Emotion row Meditation (slow arc) [K]; Cosmic Expansion -> Emotion row Cosmic Wonder / starter Cosmic pull-back [K]; Intimate Portrait -> Preset Quiet push-in / emotion row Intimacy [K]; Mystery Reveal -> Emotion row Mystery [K]; Suspense Walk -> Preset Suspense follow [K]; Documentary Interview -> Preset Interview hold [K]; Cinematic Dialogue -> Preset Dialogue over the shoulder [K]; Victory Rise -> Emotion row Victory [K]; Monumental Architecture -> Preset Symmetrical push / Ground to sky [K]; Final Scene -> Emotion row Finality [K]; 360 Hero Orbit -> Preset Hero 360 [K]; Silent Observation -> Preset Locked atmosphere [K]; Discovery Macro -> Emotion row Discovery (Macro slow push) [K]; Forest Canopy Reveal -> Starter Habitat reveal [K]; Valley Flythrough -> Preset Drone fly-through [K]; Wildlife Follow -> Starter Follow from a distance [K]; Sacred Circumambulation -> Orbit Clockwise (Pradakshina) [K]; Horror Approach -> Starter Unseen corridor / emotion row Horror [K]; Psychological Tension -> Emotion row Tension [K]; Sudden Shock -> Emotion row Shock (Snap Zoom) [K]; Suspense Corridor -> Starter Unseen corridor [K]; Thriller Follow -> Preset Suspense follow [K]; Escape Chase -> Starter Chase through an alley [K]; Battlefield Epic -> Starter Battlefield geography [K]; Warrior Reveal -> Preset Warrior arc [K]; Historical Grandeur -> Starters City at dawn / Royal entrance [K]; Love Portrait -> Emotion row Love / Intimacy [K]; Heartbreak Pullback -> Preset Emotional pull-back / emotion row Sadness [K]; Celebration Orbit -> Emotion row Celebration [K]; Comedy Reaction -> Starter Reaction hold [K]; Storybook Reveal -> Starter Storybook landscape [K]; Magical Transformation -> Starter Transformation [K]; Fantasy World Reveal -> Starters Hidden grove reveal / Portal approach [K]; Drone Master Reveal -> Preset Aerial rise reveal [K].

### PX Cinematic presets Master Coverage

- **Covered (7):** Shoulder Follow; Aerial Orbit; Macro Slow Push; Dolly Zoom; Crash Zoom; Snap Zoom; FPV Dive.
- **Covered under another name (74):** Cinematic Locked Wide -> Preset Locked atmosphere (Wide, No Movement) [K]; Locked Portrait -> Close Up + No Movement + Locked-off tripod [K]; Atmospheric Static -> Preset Locked atmosphere [K]; Symmetry Lock -> Preset Locked atmosphere (say centred, symmetrical in the text) [K]; Long Observation -> No Movement + Locked-off tripod [K]; Minimal Handheld -> Stability Subtle handheld [S]; Static Silhouette -> Lighting Silhouette + No Movement [K]; Static Deep Focus -> Focus Deep focus + No Movement [K]; Gentle Push-In -> Dolly In (prompt: slow dolly in) [S]; Dramatic Push-In -> Dolly In + Camera pace Fast [K]; Micro Push-In -> Preset Quiet push-in [S]; Wide-to-Medium Push -> Dolly In from a Wide shot type [K]; Medium-to-Close Push -> Preset Emotional push-in [K]; Detail Push-In -> Preset Macro slow push [K]; Slow Pullback -> Dolly Out [S]; Environment Pullback -> Pull Back Reveal [S]; Dramatic Retreat -> Dolly Out + Camera pace Fast [K]; Left Parallax Slide -> Parallax + Truck Left [K]; Right Parallax Slide -> Parallax + Truck Right [K]; Slow Left Track -> Truck Left [S]; Slow Right Track -> Truck Right [S]; Sidewalk Parallel -> Side Tracking [S]; Corridor Lateral -> Truck Left / Truck Right [K]; Lateral Detail Scan -> Truck + Detail / B-Roll [K]; Cross-Scene Sweep -> Truck Left / Truck Right [K]; Slow Pan Left -> Pan Left [S]; Slow Pan Right -> Pan Right [S]; Wide Horizon Pan -> Pan + Wide Shot [K]; Gentle Tilt Up -> Tilt Up (prompt: gentle tilt up) [S]; Gentle Tilt Down -> Tilt Down (prompt: gentle tilt down) [S]; Ground-to-Sky Tilt -> Preset Ground to sky [S]; Sky-to-Detail Tilt -> Tilt Down [K]; Monument Tilt -> Preset Ground to sky [K]; Pan-to-Subject -> Pan Reveal [K]; Whip Pan Transition -> Transition Whip Pan (and movement Whip Pan) [S]; Gentle 90° Orbit -> Orbit Quarter Circle [S]; Slow 180° Orbit -> Orbit Half Circle [S]; Tight Orbit -> Orbit + Close Up [K]; Wide Orbit -> Preset Aerial orbit [K]; Rising Orbit -> Spiral Up [S]; Orbit Push -> Spiral In [S]; Curved Arc Reveal -> Orbit Reveal / Arc [S]; Slow Crane Rise -> Crane Up [S]; Slow Crane Descend -> Crane Down [S]; Pedestal Rise -> Pedestal Up [S]; Pedestal Drop -> Pedestal Down [S]; Ground-to-Reveal Rise -> Preset Ground to rise [S]; High-to-Low Reveal -> Crane Down [K]; Rise-to-Wide -> Preset Epic landscape reveal [K]; Crane-to-Architecture -> Crane Up [K]; Rear Follow -> Follow Shot [S]; Front Lead -> Lead Shot [S]; Side Follow -> Side Tracking [S]; Walking Pace Track -> Follow Shot + Camera pace Steady [K]; Running Track -> Preset Action chase [K]; Parallel Cinematic Track -> Side Tracking [S]; Loose Follow -> Follow Shot + Subtle handheld [K]; Drone Rise Reveal -> Aerial Rise [S]; Aerial Pullback -> Pull Back Reveal + Extreme Wide [K]; Top-Down Drift -> Drone Top-Down Tracking [K]; Flyover -> Drone Flyover [S]; Flythrough -> FPV Drone (preset Drone fly-through) [S]; Aerial Retreat to Vastness -> Pull Back Reveal + Extreme Wide [K]; Foreground Rack Focus -> Focus Rack focus to the subject [S]; Background Rack Focus -> Focus Rack focus to the subject [K]; Subject-to-Subject Focus -> Focus Focus pull between two subjects [S]; Macro Lateral Slide -> Preset Botanical slide [S]; Telephoto Observation -> 200mm Telephoto + No Movement (starter Patient detail) [K]; Shallow Focus Portrait -> Focus Shallow depth of field + Close Up [K]; Deep Focus Environment -> Focus Deep focus + Wide [K]; Focus Pull with Push-In -> Dolly In + Focus Rack focus [K]; Whip Pan Reveal -> Whip Pan / Pan Reveal [K]; Handheld Action -> Handheld + Strong handheld [K]; Spiral Rise -> Spiral Up [S].

### EX Expanded cinematic presets

- **Covered under another name (8):** Wildlife Habitat Context -> Starters Follow from a distance, Habitat reveal [K]; Forest Ground-to-Canopy -> Preset Ground to rise / starter Habitat reveal [K]; Eye-to-Object Rack Focus -> Focus Focus pull between two subjects [K]; Night Street Surveillance -> Starter Surveillance [K]; Interview Listening Reaction -> Starter Reaction hold [K]; Symmetric Corridor Retreat -> Preset Corridor retreat [S]; Cloudbreak Aerial Reveal -> Preset Aerial rise reveal [K]; Closing Environmental Portrait -> Environmental Portrait + Dolly Out [K].
