# Analysis tools (APP-158): live check, 2026-12-03

Build checked: the source of branch `claude/app158-analysis-5f683c` (version 3.2.184 plus this change, not released), run as an isolated second editor: `electron.exe <worktree>` with its own profile, its own `STUDIO_CONNECT_FILE`, `STUDIO_PACKAGED_TEST=1` and its own remote-debugging port. The owner's editor, its connection file and its project were not touched; only my own process (pid 13476) was closed afterwards.

Plan: [future-improvements/38-analysis-tools.md](../future-improvements/38-analysis-tools.md) (see Built). Tracker: APP-158.

## Update: the real-model run (same day, after the Claude Code sign-in)

The open item below ("Needs you": sign in to Claude Code) was done on 2026-12-03. Checked first, not taken on trust: at 08:55 `claude auth status` still said `loggedIn: false` for both installed copies (2.1.332 under `.local\bin`, 2.1.114 under npm) and a one-line `claude -p` request still failed with the OAuth error; the sign-in file was written at 09:04, and then `claude auth status` said `loggedIn: true` (claude.ai account) and `claude -p` answered. Only that command and the sign-in file's time were looked at; no credential was read.

The three tools were then run once each on the **real Claude Code route, with no stand-in**: Settings, Local agents, Picture checks = Claude Code, no Gemini key. Same isolated source build as the first round (own profile, own connection file, own port 39527, pid 33876), but started without the Claude desktop app's environment variables, as it would be from a normal shell, and closed by pid afterwards. The owner's editor was not touched. 13 model requests went to the sign-in in all (6 + 6 + 1), plus the one-line test.

| Tool | Input | Requests | Time | Scripted checks |
|---|---|---|---|---|
| Image to prompt | 6 pictures: 1 PNG banner, 4 JPEG, 1 WebP | 6 | 39 s | 7 of 7 |
| Video master prompt | the 15 s clip, 5 frames | 6 (8 pictures) | 49 s | 11 of 11 |
| Video breakdown | the same clip, 4 shots | 1 (4 pictures) | 15 s | 9 of 10 (the tenth is a test set-up mismatch, see below) |

**What the real model did**

- **Image to prompt:** 6 of 6 pictures got a prompt of 68 to 96 words, plain text with no preamble, no markdown and no quotes, and each fits its own picture: the caption banner with the yellow highlight, the woman reading by a window, the man crossing a wet street at night, two people in a rowing boat, the black and white man in a fedora with the BAR and HOTEL signs, the man with the umbrella in the WebP. The cost note named Claude Code and "6 pictures in 6 requests" first. The CSV model column says "Claude Code". [real-image-prompts.csv](analysis-tools-live-2026-12-03/real-image-prompts.csv), [real-image-to-prompt-table.png](analysis-tools-live-2026-12-03/real-image-to-prompt-table.png).
- **Video master prompt:** all five frames were described in the labelled lines and the merge came back as all seven sections, each under 300 characters. Style: "Moody cinematic photographic look, shifting between saturated warm-and-cool colour (teal and orange…) and high-contrast black-and-white, or sepia-amber monochrome…", which is right for a clip graded three ways. Pacing says "this is a guess from still frames, not a confirmed cut rate"; the guess ("one shot every two to three seconds") is a little fast for a clip that cuts every three to four seconds, which is why the breakdown tool measures the cuts. No name warning (there are no real people in the clip). Copy by section, "Send to the video queue" (one queued row, nothing run) and "Make a look from this" (camera, lighting and style lines only, the Avoid list, a thumbnail) all worked on the real text. [real-master-prompt.txt](analysis-tools-live-2026-12-03/real-master-prompt.txt), [real-video-master-prompt.png](analysis-tools-live-2026-12-03/real-video-master-prompt.png).
- **Video breakdown:** the free cut finder gave the four shots (cuts at 4.0, 8.0 and 11.0 s); one request read all four: every shot read, every size from the app's own list, "GRAND OPENING" read from the title card and no words invented on the other three, four different descriptions. [real-breakdown-shots.csv](analysis-tools-live-2026-12-03/real-breakdown-shots.csv), [real-5_Shots.md](analysis-tools-live-2026-12-03/real-5_Shots.md), [real-video-breakdown-table.png](analysis-tools-live-2026-12-03/real-video-breakdown-table.png).
- **A weak point found, fixed the same day (see the follow-up below):** the model answered "Medium Long Shot" for all four shots, the 3 s title card included, which has no camera at all (the shots file then labelled it MLS). Tracker APP-261.
- **Send to a project:** the scratch project of this isolated profile already held the eight shots of the first round (the test project folder is fixed), so the four real shots went in after its last shot. The confirmation said "shot 9 on, scene 3; no shot you have is replaced", and the project then had shots 9 to 12, each with its size. My script expected exactly 4 shots in the project and so failed that one check (it saw 12): a set-up mismatch, not a defect, and it shows the append rule on a project that already has shots. That is the 9 of 10.

## Follow-up: the title card size (APP-261), same day

**The change.** The shot request now says that a title card, a flat graphic, a plain colour, a logo card or a black frame was not filmed with a camera and gets an empty string as both size and angle, while the words on a card are still read into the text; anything filmed or rendered as a scene always gets a size. The reply reader also treats `none`, `n/a` and a dash as "no angle". In the table a shot that was read but has no size shows "No camera shot" in the size menu (an unread shot still shows a dash). Files: `src/analysisTools/shotTable.ts`, `src/analysisTools/VideoBreakdownTool.tsx`.

**Unit test.** One new test (40 in `src/analysisTools`): the instruction carries the rule; answers of an empty string, `none` and `n/a` come out with no size and no angle while a filmed shot keeps both; the shots file built from them reads back through the real importer with no `shotTypePresetId` on the card, no size word in its prompt and no size code in its description line. The full `npm test` and `npx tsc -p tsconfig.build.json --noEmit` were run on the merged tree.

**Live, real Claude Code route, no stand-in.** A fresh source build (renderer and main rebuilt), the isolated editor again (own profile, connection file and port 39527), the same 15 s clip, the shots read three times (one request each, 10 to 12 s):

| Read | Shot 1 | Shot 2 | Shot 3, the title card | Shot 4 |
|---|---|---|---|---|
| 1 | Wide Shot, eye level | Wide Shot, eye level | **no size, no angle**, "GRAND OPENING" | Medium Long Shot, eye level |
| 2 | Medium Long Shot, eye level | Medium Long Shot, eye level | **no size, no angle**, "GRAND OPENING" | Medium Long Shot, eye level |
| 3 | Medium Long Shot, eye level | Medium Long Shot, eye level | **no size, no angle**, "GRAND OPENING" | Medium Long Shot, eye level |

15 of 15 scripted checks passed: every read had all four shots read, the title card with an empty size and angle and the menu saying "No camera shot", the three filmed shots each still with a size and an angle, and no words invented on them; the CSV has an empty size and angle for the card ([real-card-shots.csv](analysis-tools-live-2026-12-03/real-card-shots.csv)); the shots file read back through the real importer (4 shots) and the card block has no `shotTypePresetId` while the other three have one. Screenshot: [real-card-read.png](analysis-tools-live-2026-12-03/real-card-read.png).

**What this does not show.** The size of a filmed shot still moves between Wide Shot and Medium Long Shot from one read to the next (one still frame is a rough guide; the menu is editable). The clip has one title card; a black frame and a logo card were tried afterwards (the second follow-up below); a clip with several cards and other clips were not.

## Second follow-up (same day): the open items that could be checked

A fresh build of the merged tree (main at `0d6f8bd` plus the title card change), the isolated editor again (own profile, connection file and port 39527, closed by pid afterwards), the real Claude Code route.

**The 20-request confirmation, on screen.** 22 pictures (copies of one banner under different names) were added to Image to prompt. The cost note said "22 pictures in 22 requests to Claude Code" and that more than 20 requests asks for a confirmation. "Read 22 pictures" opened a dialog with the same numbers and two buttons, Cancel and "Start the run". Cancel: nothing started (all 22 still queued, no Stop button). "Start the run" and an immediate Stop: 2 pictures were read and the other 20 were marked stopped. 4 of 4 checks. One wording nit, not changed: the dialog repeats the cost note's sentence "so you will be asked to confirm before it starts" inside the dialog that is the confirmation. [real-confirm-20-requests.png](analysis-tools-live-2026-12-03/real-confirm-20-requests.png).

**A black frame and a logo card.** A new 11 s test clip made with ffmpeg: 3 s of the colour street shot, 2 s of black, 3 s of a white card with a blue square and an orange square and no words (a logo mark), 3 s of the sepia street shot. The cut finder found the four shots at 3.0, 5.0 and 8.0 s. Two reads, one request each (9 to 10 s): both times the black frame and the logo card came back with no size and no angle (the menu says "No camera shot"), described as "Plain black frame." and "Flat graphic of an orange square inside a blue square on a white background."; the two filmed shots kept a size and an angle (Medium Shot twice in the first read, Medium Long Shot twice in the second); no words invented. 11 of 11 checks. [real-black-frame-logo-card.png](analysis-tools-live-2026-12-03/real-black-frame-logo-card.png).

**The look's tile.** After the master prompt tool saved "Look from multishot", the open project's Worldbuilding page, tab Look, shows it first in the Library (151 looks: 150 built in and this one) with the "Yours" badge and its thumbnail, a 200×113 JPEG of the clip's middle frame. Only viewed: nothing was added to the scratch project. [real-look-tile.png](analysis-tools-live-2026-12-03/real-look-tile.png).

## First round: what was checked, and with what (scripted model stand-in)

| Tool | Media | Model |
|---|---|---|
| Image to prompt | 11 files: 9 real pictures (6 JPEG made earlier for the film look tests, 2 PNG caption banners, 1 WebP made from a real picture), one PNG cut to 60 bytes, one GIF | scripted stand-in (see below) |
| Video master prompt | a real 15 s, 1920×1080, 24 fps clip: four shots joined with ffmpeg from three real VEO Studio clips (colour, black and white, sepia, 4 s each) and a 3 s title card that says "GRAND OPENING" | scripted stand-in |
| Video breakdown | the same clip | scripted stand-in |

**The model replies were a stand-in, not a real model.** The Claude Code route was the intended check, and it could not answer: the Claude Code command line on this PC answers every request with `Failed to authenticate: OAuth session expired and could not be refreshed` (tried directly, outside the editor, with a one-line request). No Gemini key is set in the isolated profile and the owner's key has no quota (APP-111); no local vision model is installed. So the page ran on Settings, Picture checks = Gemini with a fake key, and `window.fetch` was replaced inside the page so that the Gemini request is answered by a script (the technique in the owner's notes on testing the editor). Everything up to that request is the real code: the real `analyzeImage` / `analyzeImages`, the real Google client, the real runner, the real ffmpeg and picture checks in the main process, the real Bulk queue, Look library and package importer. The replies were written by me after looking at each real picture and frame, so they are realistic, but they show only that the page reads the answers it asks for. **Whether a real model follows the instruction (a 40 to 90 word prompt, the seven labelled lines, a JSON list, no names) was not checked in this round; the update at the top did that.**

The one real-route run: with Picture checks set to Claude Code (signed out as above), six pictures were started. Two requests went out (two at a time) and failed with the app's sign-in sentence ("Claude Code is not signed in or its sign-in was refused. Run `claude` in a terminal once and sign in…"); the run then stopped by itself with that reason as the notice, and the other four pictures were marked "stopped": [image-claude-code-signed-out.png](analysis-tools-live-2026-12-03/image-claude-code-signed-out.png). Before that was built, each picture was retried three times (the first live run showed it).

## First round: results (the final build, scripted stand-in)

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

- Done since the first round: a real model on the Claude Code route (the update at the top). Still not checked: the Gemini route with a real key (no quota, APP-111) and the local vision route; pictures of real, recognisable people (the no-names rule was seen working only on pictures of generated people); the 12-frame and 40-shot caps with a real long video; the browser-only picture check (the web build); light theme; a phone-size window.
- The packaged app: this was a source build. The new IPC channels and the preload bridge ship in the same files as the rest of the app (they are bundled by `scripts/build-main.js`); `electron/packaged-requires.test.js` passes.
- Real videos longer than 15 s, with sound or another codec; a video the cut finder reads slowly.

## Needs you

- Nothing blocks this. Optional: one run on your own material (a folder of your pictures, a clip of yours) to judge the prompts for your taste, and the legal and terms check that has to come before any YouTube link (not built).
