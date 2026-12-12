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

## Step 7: voice (same day)

- Voices: `voice_characters_list` showed all five characters locked to a free Edge voice (Mira Ana, Pip Roger, Boru Thomas at -10%, Fen Sonia, Nico Brian). `voice_speak` with `character` spoke the 19 lines (shots 1 to 19) with exactly the locked voice; `voice_dialogue_place` put them on five tracks, one per character, each line at its shot's start plus 0.3 s, with levels matched and the quiet round each line cut.
- Found: the first pass had six lines longer than their clip. The 20 clips had been filmed at 4 s (this project's Seconds setting), the old clips were about 8 s, and the planned lines run up to 6 s. Shots 6, 9, 12, 13, 14, 16 were filmed again at 6 s and shot 7 at 8 s (7 clips), the Seconds setting went back to 4 s, the Timeline was cleared and rebuilt with the new durations (the earlier clips stay in the project as versions).
- Result: 20 video clips, 96.2 s, 19 lines on 5 tracks; checked from the Timeline that no line runs past its own shot. Nothing in the project folder was deleted.
- Not done: listening to the voice, captions, a rendered file.
- Credits: 7 more clips on VEO Studio (6 of 6 s, 1 of 8 s). Edge voices are free.

## Step 8: review, marketing, publishing (same day; nothing uploaded or posted)

- **Review, free checks:** continuity check: 1 medium defect (shots 16 to 17: Pond Bank - Midday to Pond at Sunset inside one scene). Director review: scene 1 fine; shots 6 to 20 reported as orphans because the script has one scene heading but the storyboard four scenes. Stale shots: 0 of 20. Director review page: no feedback yet. The Gemini video review was not run.
- **Publish details** (typed into the Marketing page; the Publishing page shows them for copying): `qa-reports/plan52-step8-2026-12-12/publish-details.json`. Chapters come from the cut (0:00, 0:20, 0:48, 1:14).
- **Poster and thumbnail** made with Nano Banana Pro on VEO Studio hosted: `qa-reports/plan52-step8-2026-12-12/poster.jpg` and `thumbnail.jpg` (reduced copies; the full pictures are in the project). The poster carries a made-up credits line at the bottom.
- **Side effect:** the project file grew from about 140 KB to about 16 MB, because the editor keeps marketing pictures inside `project.json` as data.
- **Not done:** made-for-kids and other upload settings (only filled from an imported YouTube metadata file), Gemini video review, social and promo assets, platform ticks, export, any upload.
- **Credits:** 2 pictures on VEO Studio (poster and thumbnail).

## Step 8 follow-up: upload settings, finished video, platform export, social and promo pictures (same day; nothing uploaded)

- **Upload settings:** written into the project's publish details (the panel only fills them from an imported YouTube metadata file, so they were written into the saved project while the editor was closed): language English, category Education, made for kids Yes (with the reason), AI disclosure Yes (with the reason), visibility "Private until you have watched the cut", standard licence, no paid promotion, and four "to decide by hand" notes.
- **Finished video:** rendered from the Timeline with the editor's export queue: `exports/The Jar That Lied.mp4`, 1:36, 1920x1080, H.264, AAC, 101 MB (8 Mbit/s); the first frames and the sound level (mean -20.8 dB) were checked. The queue also ran an older pending job that wrote a 0.03 s stray file; it was deleted.
- **Platforms:** YouTube ticked, the finished video chosen (the picker is a system file dialog, so the path was written into the saved project), a placeholder time of 14 Dec 2026 18:00 set (the package needs one), "Export package" pressed: `Export/youtube` holds the video, `title.txt`, `caption.txt`, `pinned_comment.txt` and `readme.md`. "Mark uploaded" was not pressed. No other platform ticked.
- **Social and promo pictures:** a square post, a 9:16 story and a channel banner were made in the Marketing tab, and all three came out 16:9 (APP-734). Right-shaped pictures were made with VEO Studio's image tool: `exports/marketing/social-square-1x1.jpg`, `social-story-9x16.jpg`, `channel-banner-4x1.jpg`, next to `poster-2x3.jpg` and `thumbnail-16x9.jpg`. Reduced copies are in `qa-reports/plan52-step8-2026-12-12/`.
- **Side effects:** `project.json` is now about 42 MB (the editor keeps marketing pictures inside it as data); the three 16:9 social and promo pictures are still in the Marketing tab.
- **Credits:** 3 pictures in the editor and 3 with VEO Studio's tool, on VEO Studio.
- **Not done:** any upload; made for kids on YouTube itself (set by hand at upload); Gemini video review; a caption file.
