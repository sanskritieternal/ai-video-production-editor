# Camera motion reference file vs the app (B-camera-motion)

Compared 2026-12-01. App source: F:i-video-look-pictures (HEAD c1b0897). Read-only; nothing in the repo was changed.

## Source
- File: `F:\AI video improvement\Camera motion\camera_motion_names_and_details.md`, 8,187 bytes, 193 lines (written 25 Nov 2026).
- Entries: **60** (counted by script on the numbered bold names). Part 1 "Original Camera Motions" 1-22 (8 groups), Part 2 "Additional Camera Motions and Techniques" 23-60 (6 groups: Pan and Tilt, Vertical and Elevation, Tracking and Follow, Cinematic and Creative, Speed and Transition, Focus and Lens).
- Each entry holds only: a number, a name, and a one- or two-sentence plain description (what the camera does). No prompt text, no model-support notes, no settings, no tags.
- Section 3 "Terminology Notes" sorts the list into five families (physical movement; rotation; placement/shot style; focus and lens; timing and effects) and says some entries are not movements. No other data.
- Same folder: `camera-motions/` (60 animated WebP motion-card diagrams, names match the file, e.g. dolly-in.webp), `camera-motions-all-60-animated-webp/` (same 60, numbered 01-60, plus README.txt) and a 3.4 MB zip of it. README: items 1-22 use paths from Hildegard presets/cinema.toml, 23-60 newly drawn; "animated UI icons, not video model weights or footage".

## Summary numbers
- Total entries: 60 = 45 + 12 + 3 + 0.
- Covered as an app movement preset (same technique, own id): **45**.
- Covered under another name (shot type, Focus control, No Movement, or a differently named preset): **12**.
- Not covered, by decision: **3** (Motion Blur Transition, Match Move, Split Diopter).
- Not covered, no reason recorded: **0**. (Two partial reasons are my guess: Orbit 360 full circle, Split Diopter; marked below.)
- The app has 73 movement presets in 9 groups (CAMERA_MOVEMENT_PRESETS). 45 are matched 1:1, 3 more serve other entries (none, orbit, drone-top-down), 25 exist in the app but not in the file (listed below).
- Test status: of the 45 matched presets, those tested with VEO Studio and weak or not followed carry a note: pan-reveal, crane-down and aerial-descent (works from a high wide frame, caveat), shoulder-follow, forward-tracking, slow-motion, speed-ramp, bullet-time. APP-118 first round: 16 followed, 11 partly, 7 not shown.

## All 60 entries
| Entry | Status | App preset id | Reason or note |
|---|---|---|---|
| 1. Static | Covered under another name | none (No Movement); also Camera stability "Locked-off tripod" (id locked) | Static = No Movement. Caveat (APP-193, open): "none" adds no locked-camera sentence to the prompt; a live video test is awaited before changing it. |
| 2. Dolly In | Covered as preset | dolly-in (Dolly In) |  |
| 3. Dolly Out | Covered as preset | dolly-out (Dolly Out) |  |
| 4. Truck Left | Covered as preset | truck-left (Truck Left) |  |
| 5. Truck Right | Covered as preset | truck-right (Truck Right) |  |
| 6. Dolly Zoom | Covered under another name | shot type dolly_zoom (Dolly Zoom) | Kept as a shot type, not a movement preset. The old shot-type list already had it; plan 29 did not duplicate it. |
| 7. Crash Zoom | Covered as preset | crash-zoom (Crash Zoom) |  |
| 8. Pull Back Reveal | Covered as preset | pull-back-reveal (Pull Back Reveal) |  |
| 9. Orbit 360 | Covered under another name | orbit (Orbit); orbit-clockwise, orbit-counter-clockwise, orbit-quarter, orbit-half | No preset for a full 360 circle. APP-187: "a full circle orbit was left out on purpose" (no reason written). Notes on the orbit presets say the model does not control how far the camera turns; likely reason (my guess): full circle cannot be steered. |
| 10. Arc Left | Covered as preset | arc-left (Arc Left) |  |
| 11. Arc Right | Covered as preset | arc-right (Arc Right) |  |
| 12. Crane Up | Covered as preset | crane-up (Crane Up) |  |
| 13. Crane Down | Covered as preset | crane-down (Crane Down) | Works from a high or wide frame (caveat in dropdown). |
| 14. Tilt Reveal | Covered as preset | tilt-reveal (Tilt Reveal) |  |
| 15. Handheld | Covered as preset | handheld (Handheld) |  |
| 16. FPV Drone | Covered as preset | fpv-drone (FPV Drone) |  |
| 17. Shoulder Follow | Covered as preset | shoulder-follow (Shoulder Follow) | Tested twice: frame almost still; note. |
| 18. Whip Pan | Covered as preset | whip-pan (Whip Pan) |  |
| 19. Hyperlapse | Covered as preset | hyperlapse (Hyperlapse) |  |
| 20. Slow Motion | Covered as preset | slow-motion (Slow Motion) | Tested with VEO Studio, no measurable change of pace (APP-118). Per-clip speed ramp exists on the Timeline (APP-190). |
| 21. Rack Focus | Covered under another name | Focus control "rack-subject" (Rack Focus to the subject); shot type rack_focus | Plan 29 kept focus out of the movement list; plan 40 item 7 / APP-187 added the Focus control. Option note: many video models cannot change focus inside one clip. |
| 22. Pan Reveal | Covered as preset | pan-reveal (Pan Reveal) | Tested: weak (camera turned only slightly); note in dropdown. |
| 23. Pan Left | Covered as preset | pan-left (Pan Left) |  |
| 24. Pan Right | Covered as preset | pan-right (Pan Right) |  |
| 25. Tilt Up | Covered as preset | tilt-up (Tilt Up) |  |
| 26. Tilt Down | Covered as preset | tilt-down (Tilt Down) |  |
| 27. Pedestal Up | Covered as preset | pedestal-up (Pedestal Up) |  |
| 28. Pedestal Down | Covered as preset | pedestal-down (Pedestal Down) |  |
| 29. Jib Up | Covered as preset | jib-up (Jib Up) |  |
| 30. Jib Down | Covered as preset | jib-down (Jib Down) |  |
| 31. Aerial Rise | Covered as preset | aerial-rise (Aerial Rise) |  |
| 32. Aerial Descent | Covered as preset | aerial-descent (Aerial Descent) | Works from a high or wide frame (caveat). |
| 33. Tracking Shot | Covered under another name | shot type tracking (Tracking Shot) plus the specific tracking presets | No generic "tracking" movement preset; the six tracking presets are the specific variants. |
| 34. Side Tracking | Covered as preset | side-tracking (Side Tracking) |  |
| 35. Backward Tracking | Covered as preset | backward-tracking (Backward Tracking) |  |
| 36. Forward Tracking | Covered as preset | forward-tracking (Forward Tracking) | Tested: weak; note. |
| 37. Lead Shot | Covered as preset | lead-shot (Lead Shot) |  |
| 38. Follow Shot | Covered as preset | follow-shot (Follow Shot) |  |
| 39. 360 Tracking | Covered as preset | tracking-360 (360 Tracking) |  |
| 40. Dutch Angle | Covered under another name | shot type dutch (Dutch Angle) | A shot type (angle), not a movement. |
| 41. POV Shot | Covered under another name | shot type pov (Point of View) plus 12 POV presets (group POV and subjective) | pov-hands and pov-walking tested; the shot type itself is the plain POV. |
| 42. Snorricam | Covered as preset | snorricam (Snorricam) |  |
| 43. Vertigo Effect | Covered under another name | shot type dolly_zoom (Dolly Zoom) | Same as entry 6 (Vertigo Effect is the same technique under another name). |
| 44. Parallax Shot | Covered as preset | parallax (Parallax) |  |
| 45. Bullet Time | Covered as preset | bullet-time (Bullet Time) | Tested: camera orbits, nothing freezes; carries a note. |
| 46. Orbit Reveal | Covered as preset | orbit-reveal (Orbit Reveal) |  |
| 47. Top-Down Shot | Covered under another name | drone-top-down (Drone Top-Down Tracking); shot type overhead | Drone top-down tested once with VEO Studio: mostly followed, subject ended at the bottom edge. A static top-down shot is the Overhead shot type. |
| 48. Low-Angle Rise | Covered as preset | low-angle-rise (Low-Angle Rise) |  |
| 49. Speed Ramp | Covered as preset | speed-ramp (Speed Ramp) | Preset tested: no measurable pace change. The Timeline per-clip speed ramp (APP-190) does the real thing in export (video only). |
| 50. Time-lapse | Covered as preset | time-lapse (Time-lapse) |  |
| 51. Whip Zoom | Covered as preset | whip-zoom (Whip Zoom) |  |
| 52. Snap Zoom | Covered as preset | snap-zoom (Snap Zoom) |  |
| 53. Motion Blur Transition | Not covered, by decision | none | Plan 29: kept out of the movement list because it is a lens or effect setting, "and the file says so itself". Nearest in the app: Timeline transitions Whip Pan, Whip Pan Left/Right (drawn with motion blur) in src/constants.tsx and src/utils/slideTransitions.ts (APP-190), but those are cut transitions, not a prompt. |
| 54. Match Move | Not covered, by decision | none | Plan 29: lens or effect setting, kept out (locked by a test in shotPresetIds.test.ts line 74). The app has a different "Match Move" node in the compositing studio (src/utils/compositingNodeStudio.ts, track-data transforms); it is not the camera-motion entry. |
| 55. Focus Pull | Covered under another name | Focus control "pull-between" (Focus pull between two subjects) | Via the Focus control (APP-187), not a movement preset. Option note: many models cannot change focus inside one clip. |
| 56. Deep Focus | Covered under another name | Focus control "deep" (Deep focus) | Plan 29 kept it out of the movement list; plan 40 item 7 added it as a Focus option. |
| 57. Shallow Focus | Covered under another name | Focus control "shallow" (Shallow depth of field) | Same as Deep Focus. |
| 58. Split Diopter | Not covered, by decision | none | Plan 29 names it with Deep/Shallow Focus as a lens setting kept out. Unlike those two, plan 40 / APP-187 did not give it a Focus option, so nothing in the app expresses it. Likely reason (my guess): needs a special lens, video models rarely render the split. |
| 59. Zoom In | Covered as preset | zoom-in (Zoom In) |  |
| 60. Zoom Out | Covered as preset | zoom-out (Zoom Out) |  |

## What the app has that the file does not
25 presets with no entry in the file: pan-up, pan-down, orbit-clockwise, orbit-counter-clockwise, orbit-quarter, orbit-half, spiral-up, spiral-in, drone-flyover, camera-shake, fpv-dive, fpv-gap-pass, fpv-close-pass, pov-hands, pov-walking, pov-driving, pov-visor, pov-swimming, pov-handlebars, pov-peephole, pov-binoculars, pov-night-vision, pov-thermal, pov-bodycam, pov-dashcam. Most come from the later 1,090-entry camera library (APP-187, plan 40), not from this file. Pan Up/Down and Camera Shake are older presets.

## What else the file holds, and does the app use it
- Descriptions: the app does not read them. Its prompts are own hand-written strings (`prompt` field); a test requires new ones to be 15-160 chars. The file is cited only as the origin in future-improvements/29-more-camera-movements.md (grep of src, docs, tracker finds no other reference).
- Grouping: the app's nine groups (Still, Push and pull, Pan and tilt, Side/arc/orbit, Vertical and aerial, Handheld and shake, Tracking and follow, Speed and time, POV) follow the file's headings loosely, as plan 29 intended.
- Terminology Notes: used as the reasoning for keeping lens and effect entries out of the movement list (plan 29 says "the file says so itself"); a test asserts the five left-out ids are absent.
- The WebP motion cards: not used. No reference to camera-motions in src or docs; the Filming dropdown has no movement pictures. They are the only picture asset for movements, so they could serve as dropdown previews.

## Gaps worth a decision
1. **Split Diopter** has no equivalent anywhere. Recommend: skip (needs a special lens, models rarely render the split) or add a Focus option with a "may not render" note; low value.
2. **Match Move and Motion Blur Transition** stay out: not camera moves a prompt can ask for. Recommend: leave out. Motion blur is already drawn in the Whip Pan transitions on the Timeline.
3. **Orbit 360 / full circle** is missing on purpose (APP-187), while orbit-half exists. Recommend: leave until a video test shows a model can circle fully; keep the "extent is only a hint" note.
4. **Static / No Movement adds no text** (APP-193, status Needs you). A still shot gets no locked-camera sentence. Recommend: give the test the user has to approve (needs credits), then add "locked-off camera" text for still shots.
5. **Dolly Zoom / Vertigo and Dutch Angle are shot types, not movement presets**; the user looking for them in the Filming movement list will not find them there. Recommend: add a hint in the dropdown or a link to the shot type; no new ids.
6. **Rack Focus, Focus Pull, Deep and Shallow Focus live in the Focus control**, not in the movement list. Same hint as 5. They are still untested with a video model (note says many models cannot change focus in a clip).
7. **Weak presets**: slow-motion and speed-ramp showed no pace change in tests; Timeline speed ramp is the working route. Recommend: keep notes, point users to the Timeline ramp.
8. **The 60 WebP motion cards are unused.** Recommend: decide whether to use them as dropdown previews (73 presets vs 60 cards, 25 would still need pictures, and Static/Tracking Shot etc. map to non-preset entries).

## Evidence
- Entry count: Python regex over the file, 60 numbered bold names.
- Preset list and groups: `F:i-video-look-pictures\src\data\shotPresetIds.ts` lines 44-118 (73 presets; group counts Still 1, Push and pull 8, Pan and tilt 9, Side/arc/orbit 13, Vertical/aerial 11, Handheld/shake 8, Tracking 6, Speed/time 5, POV 12). Each of the 45 matched ids was resolved by script against this list.
- Left-out ids and reason: same file's test `shotPresetIds.test.ts` line 74 ("Lens and effect settings are not movements (plan 29)"); `future-improvements/29-more-camera-movements.md` lines 13 and 29.
- Shot types dolly_zoom, dutch, tracking, rack_focus, overhead, pov: `src/data/shotTypeData.ts` (lines ~101-165) and `shotPresetIds.ts` SHOT_TYPE list.
- Focus control (shallow, deep, rack-subject, pull-between, held, soft) and stability (locked, gimbal): `src/data/cameraFeel.ts` lines 20-40.
- Transitions Whip Pan, Whip Pan Left, Whip Pan Right, Push Up, Push Down: `src/constants.tsx` lines ~267-290; blur drawing in `src/utils/slideTransitions.ts`.
- Compositing "Match Move" node (unrelated): `src/utils/compositingNodeStudio.ts` line 150.
- Tracker rows: APP-118 (50 movements, test results), APP-187 (23 more; full circle orbit left out), APP-189 (My movements), APP-190 (pace, second movement, transitions, per-clip speed ramp), APP-193 (No Movement text, open), APP-183/184/186/188/194/196 (prompt stacking, motion writer, emotion table, cinematic presets, hints, test notes).
- Test results per movement: `future-improvements/29-more-camera-movements.md` tables and `note` fields in shotPresetIds.ts.
