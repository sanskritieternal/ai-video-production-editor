# Stickman path with real VEO Studio clips, packaged 3.2.186 (2026-12-03)

Checked in the QA copy of the packaged editor (3.2.186, includes slice D2), on the owner's own profile, with the real VEO Studio API Engine (port 38108) and the free Edge voice. Nothing was stubbed.

Steps (driven over CDP): Create > Explainer Videos, Stickman, My own script (3 short paragraphs), plan the scenes, Record the voice (Natasha, Australia), Make the clips (VEO Studio Custom video), Make the video.

Seen:
- Cost sentence: "3 clips, 18 s of video: 3 requests to VEO Studio (Custom video), which may use credit. Video clips take minutes each."
- Make the clips: 3 of 3 made in under 15 minutes; each clip 1920x1080, 5.88 s, plays in its small player. The page autosaved the work ("Plain Stickman, 3 scenes").
- Make the video: "Saved 16.6 s with the voice and captions to C:\Users\Eternal\Videos\A stickman wakes up late and.mp4". File: h264 1280x720 30 fps, AAC 48 kHz, 16.63 s. Frames and captions in `stickman-veo-live-3.2.186.png` (frames at 1.5, 4, 7.5, 10, 13, 15.5 s): clips follow the scenes, the voice runs under them, the Dark Box captions follow the words.
- The button sat at "Making the video… 0%" for about 25 s before it reached 20%.

Not good enough yet:
- The figure is not the same in every clip: scene 1 shows a long-haired figure in a detailed bedroom (bed, alarm clock, table), scenes 2 and 3 a plain round-headed stick figure on white with a ground line. The style prefix asks for a plain white background and the same figure; the model followed it only in part.
- Some clips show a smudged hand or head at the edge of a motion (scene 2).

Not checked: other video models (Gemini Omni Flash, fal), the tall 9:16 shape, a script of more than three scenes, a failed clip against the real service.

## Second and third run: the figure fix (APP-266)

The clip prompt prefix now describes the figure strictly (see src/explainer/stickman.ts). It was tested live in the packaged 3.2.186 (which has the OLD prefix) by putting the same words at the start of each scene's idea box, which makes the same final prompt; the packaged prefix itself was not run.

- Run 2 (3 clips, `stickman-veo-live-run2-3.2.186.png`): scenes 1 and 2 are the same plain round-headed figure, no hair, and the ground is a thin line. Scene 1 still has a bed and an alarm clock because the planned idea names them. Scene 3 ("two stick figures") became two realistic children, one with a ponytail.
- Run 3 (scene 3 only, `stickman-veo-live-run3-scene3.png`) with "every person, also a second one, is this same plain stick figure ... never a realistic or cartoon person, no hair, no ponytail": both figures are plain circle-headed stick figures. One draws with a skirt-like shape, so it is close, not perfect. This line is now in the prefix.
- Still true: the scene ideas are written by the text model as pictures to draw ("Draw a startled stickman sitting up in bed beside a ringing alarm clock"), so props in an idea come back as props in the clip. Not changed here.
- Run 1 cost 3 clips, run 2 three, run 3 one (plus 3 clips lost when the editor was restarted mid-run).
