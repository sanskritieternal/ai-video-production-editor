# More camera movements (about 30 new, from the camera motion library)

Priority: Useful
Size: Medium. The list is text, but a movement only helps if the video model follows it, so each one needs a real test.
Status: planned, not built. Written 2026-11-27 from `F:\AI video improvement\camera_motion_names_and_details.md` (60 entries).
Related: [28 More lighting presets](28-more-lighting-presets.md) (same preset-id lists).

## What we have (source read 2026-11-27)
16 movements (`CAMERA_MOVEMENT_PRESETS`): No Movement, Zoom In, Zoom Out, Pan Left, Pan Right, Pan Up, Pan Down, Tilt Up, Tilt Down, Dolly In, Dolly Out, Truck Left, Truck Right, Orbit, Handheld, Camera Shake. Shot types already hold Rack Focus, Dolly Zoom, Dutch Angle, Point of View, Tracking Shot, Panning Shot and Tilt Shot.

## Idea
Add the real movements we lack: Arc Left and Right, Crane Up and Down, Jib Up and Down, Pedestal Up and Down, Aerial Rise and Descent, FPV Drone, Whip Pan, Crash Zoom, Snap Zoom, Whip Zoom, Pull Back Reveal, Pan Reveal, Tilt Reveal, Side, Backward, Forward and 360 Tracking, Lead Shot, Shoulder Follow, Snorricam, Parallax, Low-Angle Rise, Orbit Reveal, Speed Ramp, Slow Motion, Time-lapse, Hyperlapse.
Group them as the file does (push and pull, orbit and arc, vertical, handheld, tracking, speed). Keep Deep Focus, Shallow Focus, Split Diopter, Match Move and Motion Blur Transition out of the movement list: they are lens or effect settings, and the file says so itself. Bullet Time needs a note that most video models cannot do it.

## Steps
1. For each new movement write a one-line prompt the video model understands (`prompt` field, as the existing ones).
2. Test each with VEO Studio on a short clip and keep only the movements the model follows; mark the others "may not render".
3. Add ids and labels to `src/data/shotPresetIds.ts`, thumbnails or icons to the picker, and the ids to the generator's `PRESET_IDS.md` and checker.

## Done when
- The movement picker lists the kept movements in groups; a shot with one sends its prompt.
- A short table in this file says which ones were tested and followed.

## Open questions
- Keep movements the model cannot follow (labelled), or leave them out?
