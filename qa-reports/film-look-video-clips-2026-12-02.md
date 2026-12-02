# Does a film look hold across a real video clip? (APP-150, part 5)

Checked live on 2026-12-02 with real VEO Studio clips. Plan 47 part 5; plan 45 decision 4 asked for this test.

## How
Installed QA build 3.2.176 on the owner's profile, scratch project "FX Export QA". Pictures by VEO Studio Nano Banana Pro, clips by the VEO Studio video model (custom-video), one render each (no auto-refine), 16:9, about 8 seconds (7.85 s). One scene for all: a man in a grey coat walks across a wet night street under neon signs and street lamps, medium wide shot. The film look was set with `project_update_film_look` before each picture. Frames were taken at the start (0.1 s), the middle and the end (0.15 s before the last frame) of each clip, measured (mean colour, contrast, brightness of the left and right edge bands) and looked at.

Scripts and files (scratch, not in git): `F:\tmp-build138\veo-lookclips.mjs`, `analyse-clips.py`, clips and montages in `F:\tmp-build138\veo\out2\` (`a-baseline.mp4`, `b-noir70.mp4`, `c-amber70.mp4`, `d-lightleak50.mp4`, `e-mist70.mp4`, `montage-*.jpg`).

## Result
| Clip | Look | Start, middle, end (mean R, G, B) | Holds? |
|---|---|---|---|
| a | none (baseline) | 100/66/59, 104/71/60, 107/77/65 | Reference: colourful neon street, no cast. |
| b | Noir, Strong (70) | 76/76/76, 71/71/71, 99/99/99 | **Yes.** Black and white in all three frames (R = G = B), hard contrast (59 to 62 against 44 to 45). |
| c | Amber, Strong (70) | 112/74/34, 122/83/40, 115/77/37 | **Yes.** The same golden sepia in all three frames; the blue channel stays low (34 to 40 against 59 to 65 for the baseline). |
| d | Light Leak alone, default 50 | 138/83/38, 136/80/37, 132/73/32 | **Yes.** A warm leak along the left edge in all three frames (left band 123, 111, 112 against the right band 46, 24, 32); its strength moves a little but it does not fade. |
| e | Mist, Strong (70) | 134/80/36, 130/75/34, 128/70/30 | **Not a clean result**, see below. |

So the three looks that could be isolated hold from the first frame to the last: the video model keeps the colour grade of the picture it starts from, and does not drift back to a plain look over eight seconds.

## What this test could not settle, and one thing it found
- **Mist (clip e) is contaminated.** Its clip carries the Light Leak edge and the orange cast of the shot filmed just before it (clip d), although the film look at the time was only Mist. The same happened in the pictures of the APP-219 test (the Bloom pictures showed the leak of the pictures before them, also on shot numbers that were not neighbours). So a picture can take the look of an earlier picture of the same project. The reference pictures of the project may carry it, or the continuity of the neighbouring shot does; this was not isolated here. It matters for the per-shot override (plan 47 part 1): a shot set to "no film look" may still show the look of the shot before it. That is checked in the live test of part 1.
- Steam or fog appears in the Noir and Amber clips, and not in the baseline. The Noir and Amber texts do not ask for it; it is not explained here.
- One scene, one video model, one clip each: a pattern, not a measurement of how often a look fades.
- Clip c needed a second filming: the first run reported success but no file was written (it was filmed in an unsaved project by an agent that did not check which project was open); the second run is the one measured here.
