# Live checks for APP-293 and APP-167, 2026-12-12

Setup: branch claude/live-checks-app293-167 (from origin/main 26c9464c, version 3.2.254), built in the worktree, started from source with STUDIO_PACKAGED_TEST=1, its own STUDIO_CONNECT_FILE and debug port, on the owner's own profile (the saved "VEO Studio (hosted)" video endpoint, with Veo 3.1 Lite and Omni 10, was already there). The owner's editor was not running. The editor was driven over CDP through the Explainer Videos page (the page has no REST tools). Only VEO Studio hosted was used for pictures and video; scene planning used the profile's saved text route (Codex agent), voice was the free Edge voice. The editor was closed afterwards by its own pid.

## APP-293 (Explainer videos)

Already done on 2026-12-09: all six whiteboard styles on a real image model (not repeated). Done now, a 4-scene Plain Stickman video in the tall 9:16 shape:

- Script of 4 short paragraphs, 4 scenes (more than 3): planned, 4 action ideas written. SEEN LIVE.
- Voice recorded with Edge: 23.6 s for 4 scenes. SEEN LIVE.
- Failed clip against the real service: route Omni 10 (VEO Studio hosted). The hosted plan has no access to Omni 10, so the real service answered 4 times "HTTP 403: Your account does not have access to Omni 10". The page showed "0 of 4 made, 4 failed", the message per scene, and the button became "Try the failed ones again". No credit used. SEEN LIVE. Found APP-760: the batch does not stop at the first no-access error.
- Retry: route changed to Veo 3.1 Lite, "Try the failed ones again" made 4 of 4 clips (chained from the last picture, one at a time, about 8 minutes). SEEN LIVE.
- Make the video: 720x1280 h264 30 fps, AAC 48 kHz, 23.6 s, captions on (file kept at F:\live-check-a293\stickman-916.mp4, not committed). Six frames in explainer-stickman-916-live-2026-12-12.png: the same plain round-headed stick figure in all scenes, bus blurring past, two figures in scene 4, captions follow the words. SEEN LIVE. Found APP-761: ground goes from white to light grey after clip 1.
- Not done by me: listening to the voice and the mix (needs ears).
- The native Save window ("Save the reel") appeared; it was answered through Win32 (Save button message) and the file went to a subfolder of the Videos folder, then I moved it to the scratch folder.

Credits used: 4 Veo 3.1 Lite video clips (VEO Studio hosted), 0 pictures. 4 refused Omni 10 requests (no credit). One text call through the Codex agent route for planning (not VEO Studio). The profile now holds one new saved explainer draft ("A stickman wakes up late. He jumps...", 4 scenes, 4 clips).

## APP-167 (Reel Maker rest)

Parked, not faked. The two checks left are a real presenter video (Creatify Aurora or OmniHuman) and a real Lyria 2 piece. The hosted VEO Studio plan lists only Veo 3.1 Lite, Omni 10 (not allowed on this plan) and three Nano Banana image models: no presenter and no music model. The brief did not allow Replicate or fal. Nothing was spent.
