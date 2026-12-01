# Analysis tools: image to prompt, video master prompt and video breakdown (check what we already cover)

Priority: Useful, small
Size: Small to medium. Start by checking the Analysis workspace; build only the gaps.
Status: planned, not built. Written 2026-11-27. Tracker: APP-158. Master plan: [34](34-studio-tools-master-plan.md).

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
