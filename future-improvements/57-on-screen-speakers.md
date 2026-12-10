# Plan 57: characters who speak on screen (their voice, their mouth, and dialogue between characters)

Status: all stages done (2026-12-10) as 3.2.233 on branch claude/plan57-on-screen-speakers, checked by unit tests only; the real-clip checks are owner row O-73. Date: 2026-12-10.
Owner decisions are marked **Owner**. Each stage ends with a gate: the next stage starts only when its gate passes.
Tracker: APP-559 to APP-564 (check the free ids again before the first row is written). Follows plan 55 (one voice per character) and plan 56 (the off-screen narrator).

## Problem

When a character the viewer sees is speaking, three things should hold: the voice is the character's own locked voice, the mouth moves with the words, and several characters talking to each other keep their voices, their order and the scene's continuity. Today the line goes into the prompt and the video model invents a voice that differs from clip to clip, a recording can be given only to some models and the app does not say which, and the voice changer exists only on the Voice page, by hand.

## What works today (read-only, 2026-12-10)

- **Model speaks** (`videoNarrationPrompt.ts`): `buildNarrationSentence` writes the line into the prompt with a voice described in words (man, woman, boy or girl, and the voice notes). The locked voice is not used. Models that make sound from the prompt: Veo, Gemini Omni, Seedance 2 and 2.5 (text and image), Grok, Kling v3 and O3 with audio on, LTX 2.3 Pro with audio on, and catalogue models with an audio switch (`modelSpeaksFromPrompt`).
- **A recording drives the model** (`ProjectHubWorkspace.tsx` about 9677 to 9872, the Filming page badges): Aurora (talking portrait) and LTX Audio-to-Video need a recording; P-Video, Wan 2.7 text and image, Seedance 2 Omni, Seedance 2.5 Ref and LTX 2.3 Pro take one as an option. The recording is the shot's `voiceoverUrl`. Since plan 55 it can be made with the shot's character's locked voice (`handleGenerateShotVoiceover`, one shot at a time, in the Storyboard).
- **Voice changer** (`elevenLabsConvert.ts`, `voiceConvert.ts`, `voiceConvertClip.ts`): changes a finished clip's voice into a character's locked ElevenLabs voice and keeps the timing. It is on the Voice page, by hand, for clips in the Media Bin, and only for ElevenLabs voices (`planCharacterConversions` skips the rest). ElevenLabs documents no length limit; its default model is English.
- **Taking the model's sound off a filmed clip**: `stripClipAudio` (`media:stripAudio`, ffmpeg, desktop app, keeps the original as `.with-audio`). There is no tool that puts a new audio track into a clip; the narrator flow avoids it by laying the recording on the Timeline as its own clip.
- **Continuity aids a conversation can use**: `screenSideId`, `eyelinePresetId`, `usePreviousShotContext`, the Director's coverage rules (axis of action).
- **Check sound** (`QaPanel.tsx`) measures whether a clip has sound and how loud; it does not check that the clip says the right line.

## Gaps

1. **No warning when the model cannot use a recording.** A speaking shot with a recording on Veo, Kling, Gemini Omni, Grok or the text and image Seedance models: `planVoice` (source Automatic with a recording) leaves the prompt unchanged and says nothing, and the model ignores the recording. The face then moves out of step with the voice laid over it.
2. **The voice description ignores the locked voice.** The locked voice knows its gender and language; the prompt still says whatever the character's own notes say, or nothing.
3. **The voice changer is not in the Filming flow.** A filmed clip has to be added to the Media Bin and changed by hand on the Voice page. The Storyboard's per-shot "Voice Changer" tick is misnamed: it only means "use this character's voice for the shot's generated voiceover".
4. **No "voice, then film" in one step**, and no batch: each speaking shot's recording is made on its own, then filmed.
5. **No idea of a conversation.** One speaker per shot is the model, with nothing that groups consecutive speaking shots, checks that every speaker has a voice, or keeps their order and framing.

## Owner decisions (2026-12-10)

- **Owner**: both routes, chosen by the model. A model that takes a recording is given the character's recorded locked voice and lip-syncs to it. Any other speaking model speaks the line and its voice is then changed to the locked voice, where that is an ElevenLabs voice. The app picks by model and says which.
- **Owner**: the choice is a film default plus a per-shot override (like Voice source today).
- **Owner**: when the route cannot work on the chosen model, warn before filming with a list and a one-click fix per shot. Nothing changes without a click.
- **Owner**: **single-speaker shots stay the default** (reliable voice and lip-sync), and **basic multi-character dialogue is supported as a sequence of separate shots, one per speaker**. It must keep each character's identity and voice profile, the order of the lines and the scene's continuity. **No two voices speaking at once in one clip in the first version.** The design must let real multi-speaker scenes be added later without a redesign (see "Design for later multi-speaker").

## Design

**The route of a shot** is one of three values, from a pure function `dialogueRouteFor(model, shot, characters)`:
- `recording`: the model takes a recording; the character's locked voice is recorded and given to it.
- `change`: the model speaks; the clip's voice is converted afterwards to the character's locked ElevenLabs voice.
- `speaks`: the model speaks and the voice stays the model's (described in words, now matched to the locked voice).
`Automatic` (the film default) means: `recording` where the model takes one, else `change` where the character has an ElevenLabs locked voice and the key is there, else `speaks`. The film setting `StoryBible.dialogueVoice` and a per-shot `ShotPrompt.dialogueVoice` hold `auto | recording | change | speaks` (new saved fields: a decision in `fieldGuide.ts` for each, set in the app).

**Speech turns.** A shot's speech becomes a list of turns, `speechTurnsOf(shot)`, each `{ characterId, text }`. Today it returns one turn built from `voiceoverText` and `voiceCharacterId`; the first version refuses more than one turn per shot. Everything after it (recording, converting, the fit check, the warnings, the sequence panel) reads turns, never the two old fields. Real multi-speaker scenes later add turns, timing and an overlap flag to this one function and its saved field; nothing built on it changes.

**Dialogue sequences** are derived, not saved: consecutive shots of one scene whose speaker is a character and whose speakers are not all the same (`dialogueSequences(shots)`). A sequence knows its speakers, its lines in order, which speaker has no usable voice, and a continuity hint per shot (alternate the framing, keep each speaker on their side of the screen, use the previous shot's context). Because nothing is saved, no existing project changes.

## Stage 0: confirm the facts (no code)

1. For each recording-taking model (Aurora, LTX Audio-to-Video, P-Video, Wan 2.7, Seedance 2 Omni, Seedance 2.5 Ref, LTX 2.3 Pro): the longest recording and the clip lengths it takes, whether the mouth follows the recording (provider docs and a real clip, with the owner's keys), and what it does when the recording is shorter or longer than the clip. Done from documents and code; what only a real clip can settle is marked as a guess in the table.
2. The voice changer: which ElevenLabs conversion model handles Hindi and Gujarati (the default is English), the cost, and what `convertClipVoice` needs to read a clip's sound from a shot's saved clip.
3. Which models make speech from the prompt well enough to be worth converting, from the owner's experience and a few real clips.
4. How the Director's coverage rules and the continuity fields express a conversation (shot and reverse shot, the axis).
5. Gate: a table model -> route -> limits -> source (code line, document or real clip) is written into this file under "Model route table", with every cell that is only a guess marked as one.

### Stage 0 results (2026-12-10)

Gate passed, with the guesses marked. Sources: **code** = read in this repository, **doc** = a provider page found by search (not the provider's own schema unless said), **guess** = nothing found, to be settled with a real clip and the owner's keys.

**Model route table**

| Model (app id) | Takes a recording | What the app sends | Clip length | Mouth follows it | Route | Notes |
|---|---|---|---|---|---|---|
| Creatify Aurora (`aurora-fal`) | required, plus a start frame | image, recording, prompt, 480p or 720p (code, hub about 10017) | the video is as long as the recording; one source says up to 60 s (doc, sources conflict) | its strength, per Creatify, Artlist and the fal blog (doc) | recording | A talking portrait of one still image, not a scene model. |
| LTX Audio-to-Video (`ltx-audio`) | required | recording, optional image, duration 6, 8 or 10, resolution (code, hub about 9684) | fal: the length follows the audio by default (`match_audio_length`, doc); a third party lists 2 to 20 s, the Pro 10 s (doc) | not stated; the older Replicate audio-to-video page says natural lip sync (doc) | recording | The duration the app sends may be ignored; check. |
| LTX 2.3 Pro (`ltx-23-pro`) | optional (`audio_to_video` task) | recording, duration 6, 8 or 10 (code, hub about 9859) | the audio sets the length (Atlas Cloud, doc); Replicate's own schema was not read (guess) | described as audio-driven with lip sync (Oxen, doc) | recording | Also speaks from the prompt when no recording is given. |
| P-Video (`p-video`) | optional | recording, duration (code, hub about 9869) | with audio the duration is ignored and the output follows the audio (Pruna, doc); flac, mp3 or wav | the audio conditions the clip (Pruna, doc); for lip sync its newer P-Video 2 says to write the dialogue in the prompt instead | recording | Its avatar and lip-sync siblings (`p-video-avatar`, `p-video-2-pro-lipsync`) are separate models the app does not use. |
| Wan 2.7 text and image (`wan-v27-t2v-fal`, `wan-v27-i2v-fal`) | optional | recording, duration 2 to 15 (code, hub about 9691 and 9833) | recording 2 to 30 s (Magnific) or under 15 s (Segmind): the sources conflict; video 2 to 15 s (doc) | motion and lips follow it per Segmind; the fal page is tagged lip sync (doc) | recording | Keep recordings under 15 s until the schema is read. |
| Seedance 2 Omni and Seedance 2.5 Ref (`seedance-2-omni-fal`, `seedance-25-ref-fal`) | optional, up to 3 clips, mp3 or wav | recordings in `audios` and sound switched on when a recording is given (code, hub about 9758 and 9798) | fixed duration; no per-clip audio length found | fast endpoint tagged lip sync; how to ask for dialogue is not documented (doc) | recording, to verify | **The app does not mention the recording in the prompt (`@Audio1` is how fal says reference audio is referred to; no match in the code), so the model may not use it for speech. Check with a real clip.** |
| Veo 3.1, Veo 3.1 Fast and Lite, Gemini Omni | no | line in the prompt; no recording parameter (code) | fixed | native lip sync, voice invented | change or speaks | Veo on Replicate has a sound switch (plan 56). |
| Seedance 2 and 2.5 (text and image), Grok video and Grok Imagine | no | line in the prompt (code, `modelSpeaksFromPrompt`) | fixed | native, voice invented | change or speaks | |
| Kling v3 and O3 (audio on), catalogue models with an audio switch | no | line in the prompt (code) | fixed | native, voice invented | change or speaks | Kling has its own voice ids (`klingVoiceIdsText`); not used by this plan. |
| Wan 2.2, Flux 3, Happy Horse, MachGen and the rest | no | no sound at all (code) | fixed | none | none | A speaking shot on these needs another model: the warning says so. |

Which models speak well enough from the prompt to be worth converting is not known (**guess**); the owner's experience and a few real clips settle it in Stages 3 and 4.

**The voice changer** (`elevenLabsConvert.ts`, `voiceConvertClip.ts`, ElevenLabs' models page via search):
- Models: the default is English (`eleven_english_sts_v2`); the multilingual one (`eleven_multilingual_sts_v2`) lists, among 29 languages, Hindi and Tamil. **Gujarati is not listed** (doc), so for a Gujarati film the "change" route is not offered and the warning says so. The app already picks the model that lists the clip's language from the account's list and warns when none does (`chooseConversionModel`, `conversionLanguageWarning`; code).
- Length: the current ElevenLabs page says 5 minutes per input; an older help article says 10 (doc). One shot is far below either.
- Reading a filmed clip's sound needs **no new tool**: `decodeMediaItem` decodes the audio of any media file in the browser and `encodeWav16` (`voiceSample.ts`) makes a WAV from it (code). The WAV is sent; the model's own sound is then taken off the clip with `stripClipAudio` (desktop app only).
- The recording leaves the computer, so the first use asks (the Voice page already does).

**Conversations in the app's own terms** (code): `data/cameraRules.ts` has the rules `axis-180`, `screen-direction` and `eyeline`; `cinematicPresets.ts` has "Dialogue over the shoulder" (`ots`, 50 mm); shots carry `screenSideId`, `eyelinePresetId` and `usePreviousShotContext`. Stage 5's continuity hint is built from these: alternate over-the-shoulder framing, keep each speaker on their own side of the screen, look toward the other.

**What changes in the plan because of this**
- A model either **follows the recording's length** (Aurora, LTX, P-Video) or has a **fixed length** (Wan, Seedance): the Stage 3 fit check is per model, and for the first group the project's clip length does not apply to a speaking shot.
- The Seedance recording is probably unused until the prompt refers to it: Stage 3 checks this first and, if needed, adds the reference to the prompt.
- Aurora is a talking portrait of a still image: the route table says so and the warning does not offer it for a scene.
- The "change" route is unavailable for a language ElevenLabs does not list (Gujarati): the warning says so and offers "recording" or "speaks".
- Stage 4 needs no new desktop tool beyond `stripClipAudio`.

## Stage 1: route table and warnings (APP-559)

1. `src/services/dialogueRoute.ts`: the model table from Stage 0 and `dialogueRouteFor`. Pure, with tests for every model id the Filming page offers.
2. A before-filming list on the Filming page: "5 speaking shots will not match: Veo ignores a recording (shots 3, 8, 9...)", each with the one-click fix (switch the shot to the route that works for the model, or name a model that suits). Nothing changes without a click.
3. Gate: typecheck, `npm test`, a look at the Filming page with sample shots.

## Stage 2: the dialogue voice setting (APP-560)

1. `StoryBible.dialogueVoice` and `ShotPrompt.dialogueVoice`, Automatic by default, with the `fieldGuide.ts` decisions, the Script Generator's field list and the project package.
2. A "Dialogue voice" dropdown on the Filming page (film) and on the shot card (shot), with the same wording as Voice source; the misnamed "Voice Changer" tick is renamed.
3. Gate: typecheck, `npm test`, `docs/pages/PAGE_PROJECT.md`, a look in the app.

## Stage 3: route "recording into the model", voice then film (APP-561)

1. A batch "Record the speaking shots": every speaking shot routed to `recording` is recorded with its character's locked voice, in shot order (the same code as the narrator's recording and `resolveVoice`), then filmed.
2. A fit check per model, from the route table: for a model that follows the recording's length (Aurora, LTX, P-Video) the check is the recording's own limit; for a fixed-length model (Wan, Seedance) it is `narrationFit` against the clip length and the model's recording limit (Wan: under 15 s until the schema is read). Lines that do not fit are listed before any credit is spent.
3. Seedance first: a real clip with the recording given and the prompt unchanged, then with the recording referred to in the prompt, to see whether it is used for speech; the prompt is changed only if that is what it takes.
4. Gate: typecheck, `npm test`, a real clip per recording-taking model family with the owner's keys (the owner row says plainly what was not run).

## Stage 4: route "change the voice afterwards" (APP-562)

1. After a `change` shot is filmed: read the clip's sound in the browser (`decodeMediaItem`, then `encodeWav16`; no new desktop tool), convert it with the character's locked ElevenLabs voice (`convertClipVoice`, which already picks the model that lists the clip's language), keep the result as the shot's recording, and take the model's sound off the clip with `stripClipAudio`. A language ElevenLabs does not list (Gujarati) is not offered this route. The converted voice is laid on the Timeline like any recording; no new "put audio into a clip" tool.
2. The recording leaves the computer, so the first use asks (the Voice page already does); the cost and the English-model default are said before it runs; a character whose locked voice is not ElevenLabs is skipped with a note ("Aarav's voice is on Edge; the model's voice was kept").
3. Gate: typecheck, `npm test`, a real clip converted with the owner's ElevenLabs key; whether the mouth still matches the converted voice is looked at by the owner.

## Stage 5: dialogue sequences, basic multi-character (APP-563)

1. `speechTurnsOf` and `dialogueSequences` as above, with tests (two speakers alternating, three speakers, a narrator line inside a scene, a shot with two turns refused with a message).
2. A "Dialogue" panel on the Filming page: each sequence with its speakers, its lines in order, a mark on any speaker with no usable voice, a continuity hint per shot, and one button that runs Stage 3 or 4 for the whole sequence in order.
3. Gate: typecheck, `npm test`, a look with a three-line conversation of two characters.

## Stage 6: the voice description for model-spoken lines (APP-564)

1. For the `speaks` route, fill the voice type (man, woman, boy, girl) and an accent or language note from the character's locked voice when the character's own are empty: Edge gives gender and locale, ElevenLabs gives labels for gender, age and accent, other engines give nothing and the prompt stays as it is.
2. Gate: typecheck, `npm test`, the prompt seen for two characters with different locked voices.

## Stage 7: release

Changelog, the next free patch version from `origin/main`, tracker rows set to Completed with how each was checked, `npm run tasks`, an owner row for the checks that need real clips and listening (the mouth against each route, the converted voice, a conversation). Tags stay local until the owner says to push.

## Design for later multi-speaker

What stays the same: `speechTurnsOf(shot)` is the one place that reads a shot's speech. What a later version adds, without touching anything built here: a saved list of turns on the shot (with a start offset and an overlap flag), a recording per turn mixed into one track, models that accept two voices (or a mix of two recordings), and sequences that mark which turns share a clip. The first version rejects a shot with more than one turn and says why, so a later version is a change in one function and one saved field.

## Risks

- Whether a model's mouth really follows a recording, and how well a converted voice still matches the mouth, is only known from real clips. Stage 0 and the owner row say which cells are guesses.
- ElevenLabs' default voice changer model is English; Hindi and Gujarati films need the multilingual model and a check.
- A recording longer than a model allows has to be shortened or the shot split; the fit check says so before filming.
- Other sessions edit the main folder and take tracker ids: work in a worktree, recheck ids and the version against `origin/main` before the release step.

## Not in this plan

- Two voices speaking at once in one clip (the design leaves room for it).
- The Avatar page's talking avatars (a separate tool, not wired to the project's shots).
- Checking that a filmed clip really says the line (the Voice page has speech checks; wiring one into "Check sound" is a later row).
- Cloning or designing voices (already on the Voice page).

### Stage 3 results (2026-12-10)

- `dialogueRecording.ts` decides which speaking shots go the recording route (by model, film choice, shot choice, "No voice" and already-filmed shots) and the per-model fit: Aurora, LTX Audio-to-Video, LTX 2.3 Pro and P-Video follow the recording's length (LTX 2.3 Pro up to 10 s, LTX Audio 20 s, Aurora 60 s); Wan 2.7 (15 s) and Seedance take the film's clip length.
- The Filming page's speaking-characters panel has **Record the speaking shots**: it asks first (voices used, credits, characters with no voice chosen, lines that are too long), records in shot order with the character's own voice (the picked voice endpoint does not override a character's voice), and can be stopped.
- Found on the way: a recorded on-screen speaker was filmed under the narrator's "ambience only, nobody speaks or moves their lips" rule (the Recorded voiceover source and the film's Clip sound policy). That would fight the lip sync, so such a shot is now filmed as Automatic with the model's sound policy left alone. Narrator shots are unchanged.
- Not done, needs real clips: the Seedance recording is given with the prompt unchanged; whether it is used for speech is unknown, and the prompt is not changed until a real clip says it must be.

### Stage 4 results (2026-12-10)

- `dialogueChange.ts` picks the filmed clips the model spoke itself (a model that speaks, shot choice Automatic or "Change the voice afterwards", no recording yet, sound not yet removed) and names the ones that keep the model's voice: a character with no ElevenLabs voice (the reason names their engine) or a language the multilingual voice changer does not list (Gujarati, Bengali, Telugu, Kannada, Malayalam, Punjabi).
- The **Change the voices** button reads each clip's sound with `decodeMediaItem`, makes a WAV with `encodeWav16`, converts it with `convertClipVoice` (which picks the model that lists the film's language), keeps the result as the shot's recording and takes the model's sound off the clip with `stripClipAudio`. When the strip cannot run (web app, unsaved clip), the result is still kept and the message says to remove the model's sound before using both.
- Not checked: a real clip. Whether the browser decodes a model's mp4 sound, how well the converted voice matches the mouth, and the strip step are for the owner.

### Stage 5 results (2026-12-10)

- `dialogueSequences.ts`: `speechTurnsOf(shot, references)` is the one place that reads a shot's speech (one turn today; a line written as a script with two names is refused with a message). `dialogueSequences` finds runs of speaking shots in one scene with two or more speakers; a narrator line or a shot with no line inside the run does not break it, a shot of another scene does. Nothing is saved.
- Per shot: the speaker, the line, what is wrong with the voice on this model (no voice chosen, not ElevenLabs for the change route, model silent), and a continuity hint built from the app's own fields: for two speakers, screen side left and right, eyeline off right and off left, previous-shot context on from the second shot. The patch fills only empty fields.
- The over-the-shoulder shot type is named in the hint but not set: the shot-size preset id was not worth guessing, and the owner chooses the framing.
- Not checked: a real conversation filmed on a model.

### Stage 6 results (2026-12-10)

- `voiceTraits.ts` fills the speaker's voice type and voice notes from the locked voice only where the character's own words are silent. Edge: gender from the voice list and country from the locale ("English as spoken in India"). ElevenLabs: gender and accent from the voice's labels. Other engines add nothing.
- Only man or woman is ever filled in: no engine says "child", so a boy or girl voice type stays whatever the owner wrote.
- It is used when a clip is filmed with the model speaking, so the saved prompts do not change and a failed voice-list read just leaves the prompt as it was.
- Not checked: whether a model follows the fuller description more closely.
