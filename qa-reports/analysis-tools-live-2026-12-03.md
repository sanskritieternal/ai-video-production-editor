# Analysis tools (APP-158): live check, 2026-12-03

Build checked: the source of branch `claude/app158-analysis-5f683c` (version 3.2.184 plus this change, not released), run as an isolated second editor: `electron.exe <worktree>` with its own profile, its own `STUDIO_CONNECT_FILE`, `STUDIO_PACKAGED_TEST=1` and its own remote-debugging port. The owner's editor, its connection file and its project were not touched; only my own process (pid 13476) was closed afterwards.

Plan: [future-improvements/38-analysis-tools.md](../future-improvements/38-analysis-tools.md) (see Built). Tracker: APP-158.

## What was checked, and with what

| Tool | Media | Model |
|---|---|---|
| Image to prompt | 11 files: 9 real pictures (6 JPEG made earlier for the film look tests, 2 PNG caption banners, 1 WebP made from a real picture), one PNG cut to 60 bytes, one GIF | scripted stand-in (see below) |
| Video master prompt | a real 15 s, 1920×1080, 24 fps clip: four shots joined with ffmpeg from three real VEO Studio clips (colour, black and white, sepia, 4 s each) and a 3 s title card that says "GRAND OPENING" | scripted stand-in |
| Video breakdown | the same clip | scripted stand-in |

**The model replies were a stand-in, not a real model.** The Claude Code route was the intended check, and it could not answer: the Claude Code command line on this PC answers every request with `Failed to authenticate: OAuth session expired and could not be refreshed` (tried directly, outside the editor, with a one-line request). No Gemini key is set in the isolated profile and the owner's key has no quota (APP-111); no local vision model is installed. So the page ran on Settings, Picture checks = Gemini with a fake key, and `window.fetch` was replaced inside the page so that the Gemini request is answered by a script (the technique in the owner's notes on testing the editor). Everything up to that request is the real code: the real `analyzeImage` / `analyzeImages`, the real Google client, the real runner, the real ffmpeg and picture checks in the main process, the real Bulk queue, Look library and package importer. The replies were written by me after looking at each real picture and frame, so they are realistic, but they show only that the page reads the answers it asks for. **Whether a real model follows the instruction (a 40 to 90 word prompt, the seven labelled lines, a JSON list, no names) was not checked.**

The one real-route run: with Picture checks set to Claude Code (signed out as above), six pictures were started. Two requests went out (two at a time) and failed with the app's sign-in sentence ("Claude Code is not signed in or its sign-in was refused. Run `claude` in a terminal once and sign in…"); the run then stopped by itself with that reason as the notice, and the other four pictures were marked "stopped": [image-claude-code-signed-out.png](analysis-tools-live-2026-12-03/image-claude-code-signed-out.png). Before that was built, each picture was retried three times (the first live run showed it).

## Results (the final build)

Driven through the page over the remote-debugging port (clicks, the file input and a real drag-and-drop of a file), with the REST tool API reading the Bulk queue and the project back. 50 checks, all passed on the final build: image 23 of 23, master prompt 13 of 13, breakdown 14 of 14 (the scripts are not committed; the table below is the list).

**Image to prompt**

- Four tabs show; the first, "Viewer reaction", is the old page, unchanged. The rights note and the style note show. The route line names the route in use and follows a change of the Picture checks setting made in the same window within 3.5 s.
- "Choose a folder" (desktop dialog path, main process reads and checks every file) listed 10 pictures, refused `cut-short.png` before any request with "It could not be read (it is cut short)" and queued 9. A dropped GIF and a picture already in the table were refused ("not a PNG, JPEG or WebP picture") and noticed ("1 picture was already in the table").
- The cost note came first: "9 pictures in 9 requests to Gemini · gemini-3.1-flash-preview. Google bills them to your Gemini key…", the 200-picture cap and the retry rule.
- The run (two at a time): 8 prompts. `n-outdoor-wide.jpg` got a 503 once and was read after the app's own retry (two requests). `street-night.webp` was refused by the model (400) and is marked failed with the sentence "The model refused this picture. (error 400)", after one request; the others were not held up. Each row has the prompt of its own picture (the yellow banner, the Arabic banner, the fedora in the noir street).
- Export CSV: `file_name,prompt,model,date`, 8 rows (the failed picture is not in it), model "Gemini · gemini-3.1-flash-preview", date 2026-12-03: [image-prompts.csv](analysis-tools-live-2026-12-03/image-prompts.csv).
- "Retry failed (1)" read only the failed picture; the count line then said 11 pictures: 9 done, 0 failed, 2 refused.
- "→ Image queue" on one row and "All to video queue" put 1 image row and 9 video rows in the Bulk queue, all still "queued" with the run idle (nothing was generated).
- Stop (slow run, 3.5 s a request): the button said "Stopping after the pictures being read…", the two being read finished, the other four showed "Stopped before this picture", and "Read 4 more" finished only those.

**Video master prompt**

- The video was chosen through the desktop dialog path and read by ffmpeg: "0:15 long, 1920×1080, 24 frames a second". The frame slider stops at 12; the default is 5; the cost note came first ("8 pictures in 6 requests…": five frames, one merge with three frames attached).
- Five frames at 0:01, 0:04, 0:07, 0:10 and 0:13 were taken (the middles of five equal parts), each described, then merged into the seven sections Subject, Setting, Camera, Lighting, Style, Pacing, Avoid; Pacing says it is a guess from still frames. Copy by section puts the labelled lines on the clipboard; "Send to the video queue" added one queued video row.
- "Make a look from this" saved a look with id `custom:…` to the Library of looks (browser storage and the Library file beside the app data): Style, Lighting and Camera lines only (no subject, no setting), the Avoid list and a 200 px thumbnail of the middle frame.
- Screenshot: [video-master-prompt.png](analysis-tools-live-2026-12-03/video-master-prompt.png).

**Video breakdown**

- A real file drop (CDP drag with the file's path) gave the file's path through the bridge and ffmpeg read it; the cut finder (free, no model request) found exactly the three cuts of the clip, at 4.0, 8.0 and 11.0 s: four shots.
- CSV without the model: header and four rows with times. "Read the shots with the model": one request with four pictures; sizes Medium Long Shot, Medium Long Shot, Insert Shot, Medium Shot (all from the app's own shot type list), and "GRAND OPENING" read from the title card only. [breakdown-shots.csv](analysis-tools-live-2026-12-03/breakdown-shots.csv), [video-breakdown-table.png](analysis-tools-live-2026-12-03/video-breakdown-table.png).
- `5_Shots.md` in the package layout ([5_Shots.md](analysis-tools-live-2026-12-03/5_Shots.md)), read back by the real importer (`project_import_package`, preview): 4 shots in 1 scene, no warning except the importer's own "no bible" note.
- "Send to a project" on a new project: the confirmation said the project has no shots yet and that nothing is spent; 4 shots appeared with their sizes (`project_list_shots`). Sent again: the confirmation said "shot 5 on, scene 2; no shot you have is replaced", and the project had shots 1 to 8.

## Found during the live run and fixed

1. When the Claude Code sign-in ran out, every picture was retried three times. A failure every picture would meet (sign-in, key, daily limit) now stops the run once with the reason.
2. A Gemini picture request that failed was tried up to 3 times by the tool on top of the app's own five tries: minutes for one bad picture. The tool's own retries now apply to the Claude Code route only.
3. A model error came back as a raw JSON body in the table; now the sentence inside it.
4. A model answer of "medium shot" (and other "… shot" wordings) was not understood as a shot size; now it is.
5. The count line counted failed pictures as waiting.
6. The route note could go stale after the setting was changed in the same window (focus and storage events do not fire for that); it now follows within two seconds.

## Not checked

- A real model on any route (see above): prompt quality, whether the instruction keeps the output to a style description with no names, the 12-frame and 40-shot caps with a real long video, the 20-request confirmation (the image tool can reach it with more than 20 pictures; unit-tested, not seen on screen), the browser-only picture check (the web build), light theme, a phone-size window.
- The look in the Look page of Worldbuilding (its tile in the Library): the entry was seen in both stores the page reads, not on that page.
- The packaged app: this was a source build. The new IPC channels and the preload bridge ship in the same files as the rest of the app (they are bundled by `scripts/build-main.js`); `electron/packaged-requires.test.js` passes.
- Real videos longer than 15 s, with sound or another codec; a video the cut finder reads slowly.

## Needs you

- Claude Code on this PC is signed out for headless use (`Failed to authenticate: OAuth session expired`). Run `claude` in a terminal once and sign in (this also affects Check frames and the continuity review when Picture checks is set to Claude Code, APP-115). Then a first real run of the three tools is worth doing and is the one open check above.
