# Analysis tools: image to prompt, video master prompt and video breakdown (check what we already cover)

Priority: Useful, small
Size: Small to medium. Start by checking the Analysis workspace; build only the gaps.
Status: built 2026-12-03 (steps 2 to 4), unreleased; see Built at the end. Written 2026-11-27. Tracker: APP-158. Master plan: [34](34-studio-tools-master-plan.md).

## What the reference has
- **Image to Prompt.** Single image or bulk images; an "image analyzer" model; result is a caption or generation prompt.
- **Video Master Prompt.** "Extract key frames from any video, analyze them visually with AI, and generate a complete master prompt for recreating similar content." Steps: give a YouTube link or upload a video; 5 key frames at even intervals; each frame captioned by AI; one master prompt for AI video recreation.
- **Video Breakdown.** Analyse a YouTube video's structure and content strategy and get prompts.
- **Multi Character Voice.** Paste text, split into sentences, give each sentence its own voice, history of generated audio.

## What we have (to check first)
`ANALYSIS` workspace (`AnalysisWorkspace.tsx`), image analysis through the chosen AI provider, character voices dialog and Voice page (`CharacterVoicesDialog.tsx`, `VoiceStudioWorkspace.tsx`), voice clip history. Step 1 of this plan is a written comparison, tool by tool, so we do not build what exists.

## Likely gaps and design
1. **Bulk image to prompt:** drop a folder of images, get one prompt per image into a table (copy, export CSV, send to the image or video queue). Uses the existing provider and the bulk queue for cost and retries.
2. **Video master prompt:** pick a video file (local file only in phase 1; YouTube download needs a legal and terms check before we build it), extract N frames with ffmpeg at even intervals, caption each, merge into one structured prompt (subject, setting, camera, lighting, style, pacing) in our prompt format, and offer "Make a look from this" feeding the look library (plans 24 to 26).
3. **Video breakdown:** local video into a shot list (cut points, shot sizes, duration per shot, on-screen text if present) as a table; "Send to a project" as a shots file in the bible format, not a new format.
4. **Multi-voice paste:** only if the Voice page lacks sentence-by-sentence voice assignment from pasted text; otherwise skip.

## Files
`src/analysisTools/` (frame extraction caller, prompt merger, table UI, tests); `electron/` frame extraction helper if none exists; a registry line or a tab in the existing Analysis workspace (decide in step 1 so no new left-menu item is needed).

## Steps
1. Written comparison, tool by tool, committed to this plan.
2. Bulk image to prompt (smallest).
3. Video master prompt from a local file.
4. Video breakdown shot list.

## Done when
Each gap found in step 1 is built or closed with a reason; checked live with real images and a real clip.

## Risks
Downloading videos from YouTube (terms of service); analysing other people's videos to "recreate" them (copyright and likeness: keep the output a style description, never names of people or exact scene copies); provider cost on long videos.

## Comparison, step 1 (checked 2026-11-30, from the source on main; the running app was not opened)

| Their tool | What we have | Verdict |
|---|---|---|
| Image to Prompt (one image) | `analyzeImage` / `analyzeImages` in `geminiService.ts`, reached only through the assistant chat (attach an image), the look agent (`analyzeImageAsset`, agent tool `studioAgentAnalyzeImage`) and the Burst Frame panel (start frame to a structured video prompt) | Partly: no screen whose job is "picture in, prompt out", nothing to copy or export |
| Image to Prompt (bulk) | none | Gap |
| Video Master Prompt | Analysis workspace samples 4 to 12 frames, but for a viewer-reaction analysis (Quick Scan, Deep Analysis, audio, target audience), not a recreation prompt. Frame helpers exist: `extractFrameFromVideo` (`utils/helpers.ts`), `buildEvenlySpacedTimes`, `getSceneChangeTimes`, `sampleQuickScanFrames` (`utils/videoFrameSampling.ts`) | Gap, with the building blocks in place |
| Video Breakdown | Cut points can be found (`getSceneChangeTimes`); nothing turns them into a shot table | Gap, with the building blocks in place |
| Multi Character Voice | Voice page: script lines with speaker names, a voice per speaker (`speakerVoices`, `layoutDialogue`, `placeAsDialogue`) and the character voices dialog | Covered; skip (design item 4) |
| Voice history | Was only a page list that emptied on every open (the "voice clip history" above was wrong) | Built since: APP-179 (PR 125) |

Decision to take before building: the three gaps need a screen. The Analysis workspace is a different job (how viewers will react), so the recommendation is its own registry entry, not a tab there, and no existing screen changes.

Decided 2026-12-03 (the owner, in a questionnaire): build all three tools, from local files only, as tabs in the existing Analysis workspace (no new left-menu item), with CSV export. No YouTube download or link: it needs the legal and terms check first, so nothing is built for it.

## Built (2026-12-03, branch claude/app158-analysis-5f683c, not released)

The Analysis page keeps its viewer-reaction analysis as the first tab ("Viewer reaction", unchanged) and gains three tabs: **Image to prompt**, **Video master prompt** and **Video breakdown**. A tab that was opened stays mounted while another is shown, so a run in progress is not lost. Live evidence: [qa-reports/analysis-tools-live-2026-12-03.md](../qa-reports/analysis-tools-live-2026-12-03.md) (first with a scripted model stand-in, then on the real Claude Code route, see "Real-model result" below).

**Image to prompt** (step 2). Drop PNG, JPEG or WebP pictures or a folder, or choose them (the desktop dialog reads and checks every file in the main process). Every file goes through `electron/picture-check.js` first: a cut-short or damaged file, a GIF, and a file over 40 MB are listed as refused with the reason and never sent. One request per picture with the app's own `analyzeImage` (so the same route as Check frames: Settings, Local agents, Picture checks), two at a time, pictures shrunk to 1568 px first. The table shows the prompt (editable), the status and tries; per row: Copy, "→ Image queue", "→ Video queue" (the existing Bulk queue, `addBulkPrompts`; nothing is generated until Run there), Retry, Remove; for the table: Read, Retry failed, Stop, Export CSV (`file_name,prompt,model,date`, one row per done picture, BOM for Hindi, a leading apostrophe on any cell a spreadsheet would run as a formula), Copy all, All to image queue, All to video queue. At most 200 pictures a run. One failure never stops the others.

**Video master prompt** (step 3). Choose or drop a local video. ffmpeg (main process) takes N frames at even intervals: the middles of N equal parts (default 5, a slider from 1 to 12, so a long video costs the same as a short one). Each frame is described (3 to 5 labelled lines), then one request merges the descriptions, with the first, middle and last frame attached, into the app's sectioned prompt: Subject, Setting, Camera, Lighting, Style, Pacing, Avoid. The sections are editable; Copy by section, Copy as one paragraph, Send to the video queue. "Make a look from this" saves only the Camera, Lighting and Style lines (never the subject or the setting) plus one frame as its thumbnail to the Library of looks (`loadLookLibrary` / `saveLookLibrary`, the same list as Worldbuilding, Look). A failed frame can be retried alone and the merge repeated from the kept descriptions.

**Video breakdown** (step 4). ffmpeg finds the cuts (`select='gt(scene,T)'`, three sensitivities; free, on this computer) and the table lists shot, start, end and length. A cut that would leave a shot under half a second is dropped; at most 200 shots are listed. Optionally the model reads the middle frame of each shot (six shots to a request, at most 40 shots): shot size from the app's own shot type list (none for a title card or other frame with no camera), angle, on-screen words only where it can read them, one line of description; sizes, text and description are editable. Export CSV (`shot,start,end,duration_seconds,shot_size,angle,on_screen_text,description`), Download or Copy `5_Shots.md`, and **Send to a project**: the shots file is written in the existing package layout (`### Shot S01-01 — Scene 1` blocks with `shot`, `sceneNumber`, `sceneShotNumber`, `shotLabel`, `prompt`, `description`, `cameraAngle`, `shotTypePresetId`), read back with the real importer (`parseProjectPackage`, `summarizeProjectPackage`, `applyProjectPackage`; the importer is unchanged), and after a preview and a yes added to the open project. A project that already has shots gets the new ones after its last shot in a new scene, so nothing it has is replaced.

**Guards, in the product text of every tool.** Rights note ("only on pictures and videos you made or have the right to analyse; the pictures are sent to the model you chose"). Style note (the result describes a style and the kind of shot, not a person and not a scene to copy; names of real people are not wanted). Every model request carries the same rules (no names of real people, living artists, studios or brands; people by age range and clothing; no copying of visible text, logos or signs; what is plainly visible only), and a hint under the master prompt flags runs of capitalised words that may be a name. Cost: the note under each tool states pictures, requests, the route and who bills it before anything starts, with no money figures (the price depends on the provider and the plan); the hard caps are 200 pictures, 12 frames, 40 shots read and 200 shots listed; a run of more than 20 requests asks for a yes first (only the image tool can reach that).

**Routing.** All model requests use `analyzeImage` / `analyzeImages` (`geminiService.ts`), so the tools follow the app's picture check setting: Claude Code (no Gemini key, desktop only) or Gemini, or the local vision model when that is the image route. There is no fallback. Where nothing is connected the tool says what to set. Only the Claude Code route gets the tool's own three tries (the other routes already retry five times inside `analyzeImage`). A failure every picture would meet (the sign-in ran out, no key, the daily limit used up) stops the run once with the reason; the pictures not yet read stay "stopped".

**Real-model result (2026-12-03, after the Claude Code sign-in).** Each tool was run once on the real Claude Code route in an isolated editor: 6 pictures (PNG, JPEG, WebP) all got a plain 68 to 96 word prompt that fits the picture; the 15 s clip gave five frame descriptions and a master prompt with all seven sections, Pacing labelled a guess; the breakdown read four shots in one request (sizes from the app's list, the title card's words read, none invented) and added them through the importer after the project's last shot. One weak point, fixed the same day: the model sized every shot Medium Long Shot, the title card included. The instruction now says a title card, flat graphic, plain colour, logo card or black frame gets an empty size and angle (the table shows "No camera shot"); three re-reads of the clip on the real route all came out right (tracker APP-261). A clip with a black frame and a logo card also gave both no size; the 20-request confirmation and the look's tile in Worldbuilding, Look, Library were seen on screen (second follow-up in the report). Not checked on a real model: the Gemini route, the local vision route, pictures of real recognisable people, long videos at the caps.

**Not built, with reasons.** YouTube link or download (owner's decision; needs the legal check). No agent (MCP) tools for the three tabs (not asked). Browser build: the image tool works, the two video tools need the desktop app (ffmpeg). The shot list does not guess camera movement or transitions (a still frame cannot show them).

**Files.** `src/analysisTools/` (`csv.ts`, `batchRunner.ts`, `guards.ts`, `imageToPrompt.ts`, `framePlanner.ts`, `masterPrompt.ts`, `shotTable.ts`, `routes.ts`, `useImageRoute.ts`, `projectLink.ts`, `pictureIo.ts`, the three tool screens, `VideoSourceBox.tsx`, `toolUi.tsx`, `analysisTools.test.ts`); `electron/analysis-tools.js` (+ test; `STUDIO_TEST_ANALYSIS_PICTURES` and `STUDIO_TEST_ANALYSIS_VIDEO` stand in for the file dialog in a packaged test copy); the bridge in `electron/preload.js`, `electron/main.js` and `src/electron.d.ts`; the tabs in `src/workspaces/AnalysisWorkspace.tsx` and the props in `src/App.tsx`.
