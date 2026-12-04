# Explainer videos: whiteboard and stickman story videos from a topic or a script

Priority: Useful, later
Size: Large. Scene planning, picture generation in a fixed style, a draw-on animation, voice, captions.
Status: built 2026-12-02 to 2026-12-04 (steps 1 to 5; tracker APP-157 Completed). Real-model checks that need VEO Studio switched on: APP-293. Written 2026-11-27. Tracker: APP-157. Master plan: [34](34-studio-tools-master-plan.md). Needs plans 35 (captions) and the shared renderer from 33 first.

## What the reference has
**Whiteboard Video Gen.** "Hand-drawn whiteboard explainer videos: AI script, sketches drawn stroke by stroke, and voice narration." Six templates: Doodle Explainer, Notebook Sketch, Storybook History, Chalkboard, Blueprint, Classic Whiteboard. Inputs: from a topic, from my own script, or my own images; number of scenes; language (16); tone; format (16:9, 9:16, 1:1); drawing speed (slow, normal, fast); extras: show the marker pen drawing, marker labels, arrows, circles and highlights; photo cards (auto, always, never; up to 3 pictures per scene, each appearing when its words are spoken); real stock photos (Pexels, Pixabay) mixed in; captions with about 30 styles. Free plan: 5 videos per 24 hours.
**Stickman Video Generation.** "Turn a topic or script into a narrated stickman animation. Pick one of 15 styles; the story, clips, voice and captions are made for you." Styles in five groups (Classic, Modern Pop, Story, Hand-drawn, Explainer), each with a "best for" line: black and white light or dark, studio tech, cinematic story, prehistoric cave, cozy storytelling, historical cartoon, amber noir, rubber hose, minimal line art and more. Inputs: topic or own script, length, format, language, a video model that animates each clip (some styles also work without a video model), voice and speaking speed.

## What we have
Image generation (IMAGE_GEN), video generation, voice with word times, caption timing, character library, the script workspaces. No draw-on animation, no fixed explainer styles.

## Design
1. **Scene plan.** The script is split into scenes; each scene has narration lines and 1 to 3 picture prompts tied to the words (a picture appears when its word starts, using the word times).
2. **Style packs as data.** `ExplainerStyle = { id, name, bestFor, background, palette, picturePromptPrefix, labelFont, penKind, aspects[] }`. The prefix keeps every picture in one look (the same trick as our art looks).
3. **Draw-on animation without a video model (phase 1, cheap and offline).** For each picture, reveal it by a stroke mask: edge or threshold map of the image, revealed along a path in order over the drawing time, with a hand and pen sprite following the reveal front. Done on the canvas renderer from plan 36, output frames to ffmpeg.
4. **Stickman with a video model (phase 2).** Per-scene clips from the user's chosen video provider, with a fixed stickman reference picture per style for consistency; cost shown before a run.
5. **Stock photos (optional).** Pexels and Pixabay need their own API keys and attribution rules; keep it off by default and read their terms before building.
6. **Captions** from plan 35; **voice** from the Voice services.

## Files
`src/explainer/` (styles/, scenePlan.ts, drawOn.ts, `ExplainerWorkspace.tsx`, tests); registry line; uses `electron/studio-render.js`.

## Steps
1. Scene planner with tests on word-timed picture cues.
2. Draw-on reveal on one picture, checked frame by frame.
3. Two whiteboard styles end to end (Doodle, Chalkboard), 9:16 and 16:9.
4. Remaining whiteboard styles as data.
5. Stickman: one style with a video provider, a cost estimate and a retry for failed scenes.

## Done when
A topic gives a narrated, captioned whiteboard video in two styles, checked on a real export; the stickman path is either built for one style or has a written reason to wait.

## Risks
Picture-to-picture consistency; draw-on looking mechanical; provider cost; stock photo terms; style names and art too close to the reference.
