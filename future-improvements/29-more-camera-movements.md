# More camera movements (about 30 new, from the camera motion library)

Priority: Useful
Size: Medium. The list is text, but a movement only helps if the video model follows it, so each one needs a real test.
Status: built (see the end of this file). Written 2026-11-27 from `F:\AI video improvement\camera_motion_names_and_details.md` (60 entries).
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

## Built (2026-11-28) and test results

Built as APP-118 on branch `feat/more-camera-movements`: 34 new movements (50 in all), grouped in the Filming dropdown (Still, Push and pull, Pan and tilt, Side arc and orbit, Vertical and aerial, Handheld and shake, Tracking and follow, Speed and time). Deep Focus, Shallow Focus, Split Diopter, Match Move and Motion Blur Transition stay out (lens or effect settings).

Each new movement was filmed once with VEO Studio ("Custom self-hosted video", 8 s, 1920x1080) from the same close-up street frame of a woman in a denim jacket, with the movement's prompt added to a short still-subject motion prompt (the tracking ones say she walks). The clips were judged from six frames each. Result: 16 followed, 11 partly, 7 not followed or unclear. Movements that were not followed (and Bullet Time) carry a "may not work" note in the dropdown.

| # | Movement | Result | What was seen |
|---|---|---|---|
| 1 | Crash Zoom | followed | fast push in with blur, settles |
| 2 | Snap Zoom | partly | gentle push in, no abrupt snap |
| 3 | Whip Zoom | followed | radial zoom blur |
| 4 | Pull Back Reveal | followed | clearly pulls back to reveal the street |
| 5 | Whip Pan | partly | blur streak, returns to same framing |
| 6 | Pan Reveal | not followed | camera stays, only the subject's head moves |
| 7 | Tilt Reveal | followed | tilts up to sky and rooftops |
| 8 | Arc Left | followed | swings round to profile, street reveals |
| 9 | Arc Right | followed |  |
| 10 | Orbit Reveal | followed |  |
| 11 | Parallax | partly | subtle sway, little depth shift |
| 12 | Crane Up | followed | rises and widens to the whole street |
| 13 | Crane Down | not followed | no clear descent |
| 14 | Jib Up | followed | rises and widens |
| 15 | Jib Down | partly | dips to chest height, small move |
| 16 | Pedestal Up | partly | rises and widens, subject turns away |
| 17 | Pedestal Down | partly | small move down |
| 18 | Aerial Rise | followed | rises to a high aerial view |
| 19 | Aerial Descent | not followed | frame barely changes |
| 20 | Low-Angle Rise | partly | small rise and step back |
| 21 | FPV Drone | followed | fast drone flight down the street; the woman is replaced by the drone view |
| 22 | Shoulder Follow | not followed | static portrait with slight sway |
| 23 | Snorricam | partly | face stays steady, background shifts only slightly |
| 24 | Side Tracking | followed | side view while travelling along the road |
| 25 | Backward Tracking | partly | pulls back a little, subject faces camera |
| 26 | Forward Tracking | not followed | frame stays the same |
| 27 | Lead Shot | followed | subject walks toward the camera, camera backs away |
| 28 | Follow Shot | followed | camera behind the walking subject |
| 29 | 360 Tracking | followed | circles the subject |
| 30 | Slow Motion | unclear | gentle motion, no visible change of pace |
| 31 | Speed Ramp | unclear | no visible change of pace |
| 32 | Time-lapse | followed | day, night and day again with star trails |
| 33 | Hyperlapse | partly | street glides past, subject steady |
| 34 | Bullet Time | partly | camera orbits to profile, nothing freezes |

One clip per movement from one frame is a small test: a movement that was weak here (for example Crane Down from a close-up) may work from a wide frame. The note says what happened in this test, not that the movement never works.

### Retest from wide frames (2026-11-28)

The seven movements that did not show from a close-up were filmed again from a wide frame (VEO Studio, one clip each, judged from six frames; pace measured as the mean change per frame).

| Movement | Start frame | Result |
|---|---|---|
| Crane Down | high wide street, woman small in the frame | followed: comes down to a close view of her at street level |
| Aerial Descent | same | followed: descends behind her to street level |
| Pan Reveal | same | partly: the view turns and widens, the subject shrinks |
| Forward Tracking | view from behind a walking woman | partly: the street drifts forward slowly |
| Shoulder Follow | same | not shown: almost still, a slight sway |
| Slow Motion | same | no pace change: mean change per frame 4.21, against 4.41 and 4.53 for the clips without it |
| Speed Ramp | same | no pace change: 3.88, flat across the clip |

Crane Down and Aerial Descent now carry the caveat "needs a high or wide frame" in the dropdown; the others keep their notes.
