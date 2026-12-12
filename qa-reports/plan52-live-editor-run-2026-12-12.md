# Plan 52 steps 3, 5 and 6: live run through the editor (2026-12-12)

What was run: the editor built from branch `claude/plan52-step4` (source build, `npm run build`, started with `STUDIO_PACKAGED_TEST=1` against the owner's own saved profile and endpoints; its tool connection file was kept separate), the project `F:\cartoon-test-2min` ("The Jar That Lied", style "Bright 2D cartoon…"), VEO Studio hosted, `veo-3.1-lite`, 4 s clips, continuity auto-refine off (one render per shot). Before filming the project folder was copied to `F:\ai-video-build-temp\cartoon-backup`. Filming added clips; nothing was deleted.

## Step 1 gate (recheck)

`endpoints_list`: the three VEO Studio cards are OpenAI-compatible, base `https://api.veostudio.net/v1`, key saved.

## Step 3: shot 1 (one clip)

- The Activity drawer said: "Sent: VEO Studio (hosted): model veo-3.1-lite, mode image_to_video, start frame yes, prompt 922 characters."
- The first frame of the new clip matches the storyboard frame, and the clip stays a 2D cartoon (fox girl and otter boy at the stall). The old clip of the same shot (7 December) showed real people at a fruit market. `live-shot1-old-vs-new.jpg`.
- Gate: passed (start frame yes, style holds). It filmed in 118 s with no approval dialog.

## Step 5: the matrix (shots 1, 7, 10, 11, 20)

All five clips stay a 2D cartoon with the right characters (Mira with the magnifier, Nico pointing at the market, Boru on the bench, the end card with the group at the pond). `live-matrix-1-7-10-11-20.jpg`. The log showed "start frame yes" for every request.

## Step 6: the other 15 shots

- Shots 2, 3, 4, 5, 6, 8, 9, 12 (these had the realistic clips from 7 December) and 13 to 19 (new): 15 requested, 14 reported done and 1 reported failed (shot 8: "No new video was produced"). The clip for shot 8 does exist (`shot_08_video_v2.mp4`, a cartoon, 4 s), so the message looks wrong; the Activity drawer showed 19 "Sent" lines (its list has a limit), every one "start frame yes", none "no".
- One frame from each of the 20 new clips: all 2D cartoon. `live-all-20-clips.jpg`.
- The 12 realistic clips were kept: each re-filmed shot now has the old clip as an earlier version (`shot_NN_video.mp4` and `shot_NN_video_v1.mp4`) and the new one as `shot_NN_video_v2.mp4`; shots 13 to 20 have one clip each. Owner decision O4 (keep or delete the realistic clips) was answered by keeping them; deleting is the owner's call.

## What was seen that needs a look

- **End card (shot 20):** the title "The Jar That Lied" is on screen in the first frame of the new clip and gone by the middle. The model redraws the picture; a title drawn by the app (plan 02, text cards) would hold. Logged as APP-733.
- **Shot 8 false failure:** logged as APP-732.
- **Style look:** the clips are a rounded, shaded cartoon, not flat line art. Whether that is the look wanted is the owner's call.
- A Gemini message "over its limit, finished clips are not reviewed" appeared: the Gemini review of clips did not run (no effect on the clips).

## Not done

- The clips were looked at as still frames by the agent, not played; the owner reviews every clip (plan 52 step 6 gate), checks the middle and end of each, and the continuity between shots.
- Voice and edit (plan 52 steps 7 and 8) were not started.
- Credits: 20 clips of 4 s on VEO Studio, plus the 8 clips and 5 pictures of the earlier prompt-level check.
