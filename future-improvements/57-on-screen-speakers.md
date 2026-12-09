# Plan 57: characters who speak on screen (their voice, their mouth, and dialogue between characters)

Status: planned, not started. Date: 2026-12-10.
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

1. For each recording-taking model (Aurora, LTX Audio-to-Video, P-Video, Wan 2.7, Seedance 2 Omni, Seedance 2.5 Ref, LTX 2.3 Pro): the longest recording and the clip lengths it takes, whether the mouth follows the recording (provider docs and a real clip, with the owner's keys), and what it does when the recording is shorter or longer than the clip.
2. The voice changer: which ElevenLabs conversion model handles Hindi and Gujarati (the default is English), the cost, and what `convertClipVoice` needs to read a clip's sound from a shot's saved clip.
3. Which models make speech from the prompt well enough to be worth converting, from the owner's experience and a few real clips.
4. How the Director's coverage rules and the continuity fields express a conversation (shot and reverse shot, the axis).
5. Gate: a table model -> route -> limits -> source (code line, document or real clip) is written into this file under "Model route table", with every cell that is only a guess marked as one.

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
2. A fit check against the model's recording and clip limits (reusing `narrationFit` and the limits from Stage 0), with the lines that do not fit listed before any credit is spent.
3. Gate: typecheck, `npm test`, a real clip per recording-taking model family with the owner's keys (the owner row says plainly what was not run).

## Stage 4: route "change the voice afterwards" (APP-562)

1. After a `change` shot is filmed: read the clip's sound, convert it with the character's locked ElevenLabs voice (`convertClipVoice`), keep the result as the shot's recording, and take the model's sound off the clip with `stripClipAudio`. The converted voice is laid on the Timeline like any recording; no new "put audio into a clip" tool.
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
