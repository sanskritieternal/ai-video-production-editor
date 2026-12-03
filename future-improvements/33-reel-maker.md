# Reel Maker: a voiced vertical reel or product ad from a topic, a script or a website

Priority: Useful
Size: Large, four phases. Phase 1 alone is medium.
Status: built (phase 1 in 3.2.130; phases 2 to 4, the 13 looks, site pictures and the Synced to the voice mode on main since 2026-12-03; see the APP-167 row in tracker/APP.md and qa-reports/reel-maker-rest-2026-12-03.md; only the two paid checks, a real presenter video and a real Lyria piece, are still waiting for you). Written 2026-11-27, rewritten in depth the same day after reading all four modes on https://veostudioai.com/tools/reel-maker (forms read, nothing generated). Tracker: APP-154. Master plan: [34](34-studio-tools-master-plan.md). Needs plan 35 (caption styles) for captions and step 0 of plan 34 (registration seam).

## What the reference does (all four modes)
"Voiced reels and product video ads: script, voice-over, captions, music, from a topic, your script or your website." Output: 1080x1920, Instagram-ready. Footnote: never claim facts or offers that are not true.

**1. From a topic (AI writes it).** Style: Paper notes (warm paper, hand-written notes, marker words) or Bold typography (dark background, big words that pop). Fields: what the reel is about; length 20, 30, 35, 45, 60 or 90 s; language (12: English, Urdu, Hindi, Arabic, Spanish, French, German, Portuguese, Bengali, Indonesian, Turkish, Russian, Italian); call to action (optional); versions to test (1, 3, 5, 10); toggles for a cartoon presenter with lip-sync and for background music; voice model and a voice picker (47 voices, filtered by language, gender and country, 30 shown then "Load more").
**2. My own script.** Same, with "Your script (used word for word)".
**3. Product ad (from a website).** "The AI reads your website, writes a problem, solution, how it works, call-to-action script, records the voice-over and animates it with your brand colour, logo and site screenshots, in every format you pick." Fields: website link with "Fetch and fill" (reads title, description, keywords and features) and "Fill with AI" (writes the details, uses 1 AI request); product or brand name; who is it for; product details; offer; brand colour (from the website). Animation: "Synced to the voice" (the AI directs every shot so each visual appears on the exact word spoken) or "Classic layouts" (fixed scene layouts). Thirteen visual looks: Aurora Glow, Clean Light, Bold Pop, Neon Night, Paper Notes, Corporate Trust, Luxury Gold, Pastel Play, Glass Gradient, Retro Sunset, Minimal Mono, Tech Terminal, Editorial. Formats: 9:16, 16:9, 1:1. Length 20, 30, 40, 60 s.
**4. Store catalogue (ad per product).** One video ad per product with real photos and price; works with Shopify and WooCommerce stores and Google or Meta product feeds (XML or CSV); same look, format and length choices; "Mix visual styles across products".

## What we have
Voice and narration (NarratorPanel, ElevenLabs and Edge/Azure TTS services, character voices), word timings (`src/services/voiceTiming.ts`), music (MusicAssistantPanel), brand kits, ffmpeg export in `electron/`, the bulk queue with cost estimates, an AI provider layer for script writing. Missing: the reel pipeline, the two caption-first looks, a vertical caption export with timed visuals, website reading, product feed import.

## Design (phase 1: topic and own script)
1. **Data.** `ReelProject = { id, mode, topic?, script?, language, lengthSec, cta?, styleId, voice: VoiceRef, music?: MusicRef, captionStyleId, aspect: '9:16', status, scenes[] }` saved with the project in a `reels` list; one reel is one folder of assets.
2. **Script step.** Topic goes to a prompt that returns lines with a target word count for the length (words per second by language, from a small table) and a hook, body, call to action shape. The prompt carries the truthfulness rule and forbids invented statistics, prices or offers; the UI says so. Own script mode uses the text word for word and only splits it into lines.
3. **Voice step.** Existing TTS services make one clip per line or one clip for the whole script; word times from the provider (Edge gives them) or from the transcript or estimate paths already in `voiceTiming.ts`.
4. **Visual step, two looks.** Paper notes and Bold typography are canvas scenes: each line is a card (paper, marker highlight on key words) or a big word stack (dark, bold), animated in on its word time. Key words to highlight come from the script step (the model marks up to 2 per line). Shared canvas renderer with plan 36, in `electron/studio-render.js`.
5. **Captions.** Burned in with a style from plan 35 (default per look); can be turned off.
6. **Music.** Optional bed from the music assistant, ducked under the voice, mixed with the existing mixdown (`electron/sound/mixdown.js`).
7. **Export.** 1080x1920 mp4, AAC audio, ffmpeg; progress and cancel; saved as a media item in the project and optionally sent to the Publish panel.
8. **UI.** `src/reel/ReelMakerWorkspace.tsx`: left column the form (mode tabs, style tiles with live sample, fields, voice picker reusing the existing voice list), right column preview and script editor (edit lines, regenerate one line, re-time), bottom export bar. Uses existing tokens and the gallery pattern from plan 39.

## Phase 2: website ad and catalogue
- Fetch the page through our network layer (`desktopNetworkProxy.ts`), extract title, description, keywords, headings, features, colours and logo; show the extracted facts in an editable list and let the user delete anything wrong; the script may use only those facts and the user's offer text. "Fill with AI" is a button with a cost note.
- Site screenshots through the built-in browser capture, with a clear note that the user must have the right to use the site's images.
- Thirteen looks as data (colours, fonts, shapes) on the canvas renderer, with our own names and art; "Synced to the voice" mode places each visual by word time; "Classic" uses fixed layouts.
- Catalogue: import a CSV or XML product feed (Shopify, WooCommerce, Google, Meta), one job per product through the bulk queue, product photo and price on screen; the price comes only from the feed, never from the model.

## Phase 3: versions to test
3, 5 or 10 variants of hook and call to action (different first line, same body), each rendered as its own file, named with the variant; the cost shown first; no automatic claims about which will win.

## Phase 4: presenter with lip-sync
An optional avatar reading the script. Depends on a lip-sync provider and its cost; decide after the avatar workspace and `ugcAdDemo.ts` are compared. Not scheduled.

## Files
`src/reel/` (types, scriptPrompt.ts, linePlanner.ts, looks/, `ReelMakerWorkspace.tsx`, tests); `electron/studio-render.js` and `studio-render.test.js` (shared with plans 36 and 37); a registry line; tracker row.

## Steps (phase 1)
1. Types, the words-per-second table and `linePlanner` (script to timed lines) with tests for every language in the list, including a right-to-left one.
2. Script prompt with the truthfulness rule; a test that the prompt contains it and that own-script mode returns the text unchanged.
3. Canvas scene renderer for Paper notes with frame-hash tests; then Bold typography.
4. Voice and timing wiring on existing services; music mix.
5. Export through `studio-render.js`; one real run: a 30 s English reel with a real voice, music and captions, frames looked at.
6. Workspace UI and the registry line; check at a narrow window too.
7. Tracker, changelog, version, tag (RELEASE_PROCESS.md).

## Done when
Phase 1: a topic or a script gives a voiced, captioned 1080x1920 reel in both looks, with optional music, checked live with a real voice and a real export; tests pass; a QA report is in `qa-reports/`.

## Open questions
- Own workspace or a mode of the Voice page? Recommendation: own workspace through the registry.
- Word times: from the provider where available, else transcript, else estimate (already supported); which languages first? Recommendation: English, Hindi, Urdu, Spanish, then the rest.
- Our names for the two looks and the 13 ad looks (not the reference's names).
- How many parallel versions before the cost warning (3, 5, 10)?

## Risks
Voice quality and word timing in Urdu, Arabic and Hindi; right-to-left caption shaping; fetching a site we have no right to copy; model-invented claims in ad copy (kept in check by the facts list and the truthfulness rule); export time for 90 s reels.
