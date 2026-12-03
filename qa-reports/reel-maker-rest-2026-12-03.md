# Reel Maker, the rest of APP-167: leftover checks, site pictures, Synced to the voice

Date: 2026-12-03. Branch `claude/app167-reel-6bd414` (unreleased). You said "Checks, screenshots, voice sync". Nothing paid was called (no Replicate, fal, Lyria, presenter provider); no key was typed; your editor and the QA folder were never touched.

**How it was run.** Two isolated editors, each with its own profile folder and connect file (so no other session's editor was redirected), stopped by process id afterwards:
- **Packaged:** a copy of the QA package (`p0-01-installed`, 3.2.184, asar `5f091141…`, copied with robocopy, hash equal) in a scratch folder. Real free Edge voices, real ffmpeg, real network, the page's own buttons driven over CDP.
- **Source:** this branch built with `npm run build`, run with the Electron of the main checkout.
- The text model was the **Codex CLI route** (`pipeline_text_provider_v2 = codex-agent`), a real model, no key.
- Scripts and raw logs: `F:\app167-qa\` (scratch, not in the repo).

## Part 1: the leftover checks

### (a) Invented claims with a real model

23 real ad scripts, written through the Reel Maker's own "From a website" flow (real reader, real model, the app's claim check running live):

| | |
|---|---|
| Sites (read by the packaged app's reader) | python.org, obsidian.md, sublimetext.com, rust-lang.org (blender.org answered HTTP 403, see below) |
| Languages | English 18, Hindi 4, Bengali 1 |
| Length | 30, 45 and 60 s |
| Offers | none 15, in words only 2 ("Free for personal use", "Sale ends midnight Sunday"), with a number 6 ($99 one-time licence, 20% off, 3 months of free training, free shipping over $50, free for 30 days, a Hindi 20%) |
| Facts | the reader's default ticks (17 runs), or only the title ticked (6 runs); 2 runs also had a call to action typed |
| Model time | 12 to 97 s per script |

**Result: the model invented no number and no loaded word in any of the 23.** My own audit (digits of every script, amounts as words, 40 hype words, Hindi and Bengali claim words) found nothing that the facts did not contain; the one hit, Hindi "सबसे ज़रूरी" ("most important"), is ordinary speech. The app's check showed nothing in any run: no false alarm, and all 6 offer numbers came back exactly and were not flagged. Two of the 23 (the Blender runs) used the wrong facts because of a bug, see (c).

What this does and does not show: with this model and these inputs the check was never needed, so its catching power was tested with typed-in claims instead (`src/reel/adClaims.test.ts`). That found it thin in three ways, fixed (tracker APP-258): digits of other scripts ("१०,०००"), amounts written as words ("ten thousand", "percent"), and the claim words of the other 12 languages. A real sublimetext.com sentence "amazing performance" is covered by the page's own words and is not flagged.

**Seen, not a claim:** with only the title ticked and 30 to 60 s asked (6 of 6 runs) the writer filled the length with general how-to advice that is not about the product ("Maybe it greets you by name…"). The check cannot see that. A note now appears when the ticked facts are shorter than 60% of the script length.

### (b) Hindi and Bengali reels from the packaged app, and the "0% with no ffmpeg" report

Four reels exported by the packaged 3.2.184 app (paper-notes look, 9:16, free Edge voices Swara, Nabanita, Gul, Natasha), each 6 of 6 lines timed by the voice:

| Language | Length | Render | Result |
|---|---|---|---|
| English | 17.4 s | 72 s | 1080x1920, 1 audio stream |
| Hindi | 19.9 s | 81 s | 1080x1920, 1 audio stream |
| Bengali | 17.5 s | 114 s | 1080x1920, 1 audio stream |
| Urdu | 19.1 s | 77 s | 1080x1920, 1 audio stream |

Frames read ([Hindi](reel-maker-rest-2026-12-03/packaged-hindi-reel-frames.png), [Bengali](reel-maker-rest-2026-12-03/packaged-bengali-reel-frames.png), [Urdu](reel-maker-rest-2026-12-03/packaged-urdu-reel-frames.png)): conjuncts and vowel signs shaped correctly in the picture and in the captions, caption boxes clean, Urdu right to left. Render times were long because other sessions were rendering at the same time.

**Found:** the saved files were named `सबह क भगदड स थक गए.mp4` and `সকলর তডহড কলনত কর দয.mp4`: vowel signs were dropped from file names, key words and word cards. Fixed (APP-257).

**The earlier "render sits at 0% with no ffmpeg started" is explained, and is not a product bug.** With `STUDIO_PACKAGED_TEST=1` and no `STUDIO_TEST_REEL_DIR` the render first asks where to save with the native "Save the reel" window, which a CDP harness cannot see. Reproduced exactly: the button said "Making the video… 0%", no ffmpeg of its own was running, and the window was found with Win32 and UI Automation. Closing it from outside returned the page to idle with no error. Answered from outside (path typed, Enter) the render ran and the file landed at the chosen path (8.5 s, 1080x1920, no partial file). A person sees the window, but the button claimed progress that did not exist; it now says "Choose where to save the video… (a window may be open behind this one)" until the first progress arrives (APP-259). In a clean isolated profile the packaged render started within seconds in all four languages.

### (c) A real site through the desktop app after APP-202

The packaged app's own reader read python.org (19 facts), obsidian.md (19), sublimetext.com (10) and rust-lang.org (10), with sensible ticks. blender.org answered HTTP 403 and the page said so. **Found:** the facts of the previous site stayed in the list (the Blender ad was written from Rust's facts: "Build it in Rust"), the error promised "type the facts yourself" while there was nowhere to type, and the message said "The page could not be read" twice. Fixed (APP-256): a new reading clears the old facts, a box adds your own facts (kept through a new reading), the message is not doubled. Checked live in the source build: python.org 19 facts, blender.org refused with 0 facts left, a typed fact stayed ticked, python.org read again gave 20 facts with the typed one.

### (d) Music assistant without a paid call (packaged app)

- The section is there; both buttons are off until there is a script, and "Make the music" is off until there is a brief.
- "Write a brief from the script": a real brief from the real model in 97 s ("Create a 14-second instrumental background bed at a steady 92 BPM, with soft felt piano…").
- "Make the music" with no Replicate token: "Replicate API Token is missing. Please add it in settings." **0 requests went to Replicate** (counted over `window.fetch` for the whole run).
- A render with a local audio file as the bed (a 12 s two-note pad made with ffmpeg): the slider appeared and the bed was in the mix. In the 220 Hz band the quiet parts are −91 dB without it and −48 dB / −39 dB with it; the speech level is the same (−24.8 / −24.6 dB), so the bed sits under the voice.
- Not done (paid): a real Lyria piece.

### (e) Every look, every shape, three languages

45 full-size exports by the packaged app with a real voice's word times, frames read:
- all 13 looks in [English](reel-maker-rest-2026-12-03/packaged-en-13-looks.png), [Hindi](reel-maker-rest-2026-12-03/packaged-hi-13-looks.png) and [Urdu](reel-maker-rest-2026-12-03/packaged-ur-13-looks.png) (9:16, 8.5 to 10.2 s each, 8 to 24 s to render);
- three looks (Sticky notes, Sunset, Brand colour) in 1:1 and 16:9 ([sheet](reel-maker-rest-2026-12-03/packaged-square-and-wide.png)), 1080x1080 and 1920x1080;
- no failure. Hindi vowel signs and conjuncts are right in every look; Urdu runs right to left in every look (first word on the right).

## Part 2: pictures of the site (new)

The website tab can photograph the page (`electron/site-capture.js`, `src/reel/PicturesPanel.tsx`):
- a hidden browser window with its own empty, memory-only session (no cookies, no sign-ins), sandbox, no preload, no permissions, no downloads, no pop-ups; every request the page makes is checked before it is sent (https to a public host only, same rules as the page reader); one page at a time;
- a rights note and a tick ("I own this site or have permission to use its pictures") come first; up to 4 pictures (the top, then down the page); they show in the facts area with a tick each, unticked at first; the ticked ones are the pictures of the ad.

**Checked live (source build):**
- python.org and obsidian.md photographed in 8 to 9 s, 4 pictures each (1602x1007);
- six bad addresses refused with plain messages: `http://…`, `https://127.0.0.1/`, `https://localhost`, `https://192.168.0.1`, `file:///…`, an address with a user name and password;
- two ticked pictures used in a real ad (real model script, real Edge voice, synced): the picture is absent 0.3 s before its word and present 0.5 s after ([frames](reel-maker-rest-2026-12-03/synced-english-frames.png) show the same for test pictures).
- The first photographs had the page's scrollbar down the right edge; injected CSS did not hide it, so its measured width is now cut off every picture (unit-tested; see the live line below).

**Not checked:** the packaged app (the QA copy is older than this work); a site that blocks automated browsers; a host that answers the address check with a public address and the browser with a private one (DNS rebinding) is not excluded (the window holds nothing of yours and the page can only make anonymous requests); whether you may use a site's pictures is yours to decide.

## Part 3: Synced to the voice (new)

What existed: the looks spread the words of a line over its time by letter count (`wordStarts`), the voice's own word times were used only for the lines and the captions, and there were no pictures. Now:
- **Animation: Synced to the voice | Classic layouts** (Synced is the default).
- **Pictures** (your own files, or the ticked site pictures) and **word cards** (the key word of a line, big) are cued to a word of a line. In Synced mode a visual appears when the voice says its cue word, and the words of every look show on the voice's own times. In Classic mode each visual appears with its line and the words are spread by length as before. A visual stays until the next replaces it. Cues start on the line's strongest key word and can be changed (line and word lists).
- The stage is the top of the picture in every shape and look; the words move below it. The preview and the export use the same code (`src/reel/visuals.ts`, `looks/stage.ts`).

**Checked live (source build, real Edge voices, frames read, English and Hindi):**

| | English | Hindi |
|---|---|---|
| Pictures, Synced: first frame with the picture, after the voice's own word time | +0.08, +0.09, +0.10 s | +0.08, +0.13, +0.12 s |
| Same pictures, Classic: first frame, relative to the cue word | −0.56, −0.30 s (the cue words were not at the start of their lines; the third picture's cue was a first word and read +0.08) | −0.92, −1.32, −1.03 s |
| Word cards, Synced (6 each): stage change relative to the card's start | within 0.05 s | within 0.05 s |
| Word cards, Classic | with the line, 0 to 0.4 s before the word | with the line, 0.7 to 1.8 s before the word |

(Frames were read every 0.05 s.) In the audio, silence detection shows speech starting 0.10 to 0.20 s after the voice's own word time at the start of a line, so a picture lands within about 0.1 s of what is heard.

**Not checked:** words inside a line against the audio (only the voice's own times; there is no gap to detect), a model choosing the cue words ("the AI directs every shot": cues come from the key words the writer marks), pictures in the catalogue tab (not offered there; the Synced/Classic choice is), the packaged app.

## Tests

Full `npm test` on the branch (before the last merge of main): 3468 tests, 3467 passed, 1 skipped, 0 failed. `npx tsc -p tsconfig.build.json --noEmit` is clean after the merge. New tests: `src/reel/visuals.test.ts`, `pictures.test.ts`, `adClaims.test.ts`, `electron/reel-visuals.test.js` (including real ffmpeg renders), `electron/site-capture.test.js` (fake window).

## Packaged check of 3.2.186 (added 2026-12-03, after the package was built)

The "not checked: the packaged app" lines above are now checked. Package: `release-3.2.186` (tag `v3.2.186`, release commit `2032bfe` on main `c63c0a3`, asar sha256 `f7737e3c…d0c5`, 477 files). A robocopy copy was run in an isolated profile (own user-data folder, own connect file, port 39563), real Edge voices, real network, the package's own ffmpeg; the copy and the profile were deleted afterwards.

- Version: the user agent says `ai-video-production-editor/3.2.186`.
- Site pictures: python.org photographed through the window in 5 s, 4 pictures of 1582 x 1007, unticked at first, no scrollbar in the picture; `http://example.org` refused with "Only https addresses can be read."
- Synced and Classic, 3 coloured test pictures cued on a word, frames read every 0.05 s (stage pixel at 20 fps):

| | English (Natasha, 18.7 s) | Hindi (Swara, 20.4 s) |
|---|---|---|
| Synced: first frame with the picture, after the voice's word | +0.06, +0.09, +0.10 s | +0.08, +0.13, +0.12 s |
| Classic: relative to the cue word | -1.33, -0.56, -0.30 s | -0.92, -1.32, -1.03 s |
| Render (1080x1920) | 30 s synced, 44 s classic | 42 s synced, 55 s classic |

- Other pages of the package: the Promo gallery lists 18 templates; the Explainer page has the Stickman choice next to Whiteboard; the Analysis page (Pro mode, Review group) has Viewer reaction, Image to prompt, Video master prompt and Video breakdown.
- Not checked in the package: site pictures on a site that blocks automated browsers; a real Stickman clip; the analysis tools with a real model.

## Still needs you (paid)

- One real presenter video from Creatify Aurora (about $4.29 for a 30 s clip) or OmniHuman (about $4.90), and how lip-sync looks on a real face.
- One real Lyria 2 piece (Replicate credit, cost unknown) and listening to it under the voice.
- Listening to the Hindi, Bengali and Urdu voices (frames and timing were checked, not the sound).
