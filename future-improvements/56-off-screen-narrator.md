# Plan 56: the off-screen narrator route (record once, film the clips under it)

Status: planned, not started. Date: 2026-12-09.
Owner decisions are marked **Owner**. Each stage ends with a gate: the next stage starts only when its gate passes.
Tracker: APP-550 to APP-553. Follows plan 55 (one voice per character), which made the narrator's voice a locked voice.

## Problem

A film with an unseen narrator should have one steady voice, one continuous music bed and clips that match the length of what is said. Today the pieces exist but are not joined: the voice is recorded once, yet each clip still carries its own sound from the video model, nothing says before filming that a line is longer than its clip, music is a separate step, and the narrator starts on Gemini "Kore" whatever the language.

## What works today (read-only, 2026-12-09)

- **Voice source** (`src/services/videoNarrationPrompt.ts`): `auto`, `model`, `provider` (Recorded voiceover) and `none`; set per project (`StoryBible.voiceSource`) and per shot (`ShotPrompt.voiceSource`). `planVoice` turns it into `line`, `silent` or `unchanged`. Chosen at project creation (`ProjectsTableView.tsx` about 595, `App.tsx` about 3555), in the first-clip question (`ProjectHubWorkspace.tsx` about 10773, `beforeStartAsk`) and on the Filming page ("Voice:" select, `FilmingPhase.tsx` about 795).
- **Narrator** (`NarratorPanel.tsx`, plan 55): a character's locked voice or its own voice; "Record narrator" records every line and sets the project to Recorded voiceover; "Place voiceovers on Timeline" and "Assemble rough cut" lay the recordings over the clips with subtitles and a 0.5 s cross-fade (`roughCut.ts`).
- **Sound policy** (`src/services/audioPolicy.ts`): `auto`, `narration-only`, `dialogue-only`, `no-music`, `silent`, `model-audio`; the shot wins over the scene, the scene over the project. Read in `ProjectHubWorkspace.tsx` (`audioFx`, about 9400) and turned into the `generateAudio` flag of each model (about 9700 to 9917).
- **Music cues**: planned per shot (`musicCue`, `sfxCue`, `cuePlan.ts`, `cueTimeline.ts`); "Build soundtrack from cues" places them on the Timeline.
- **Ducking**: the Timeline's "auto mix" lowers audio under video (`App.tsx` `handleAutoDuck`, about 5601) and the Sound page has "Duck Music Under Dialog". The rough cut does not call either.

## Gaps

1. **Recorded voiceover does not switch off the model's own sound.** `planVoice` only adds a sentence telling the model not to speak ("Audio: ambience and music only. No voice-over..."). With the Sound policy on `auto` the model may still make sound, so every clip can carry its own music, which fights the narration and cuts at the clip edges. The two settings are separate and nothing links them.
2. **No check that a line fits its clip before filming.** `estimateSpeechSeconds` (`narratorVoice.ts` line 71) exists and nothing calls it. The rough cut warns only afterwards ("the narration is 9.2 s but the clip only stretches to 6 s"). Shots from the Script Generator already carry an expected speaking time (`voiceoverDurationSeconds`).
3. **Music is not part of the narrator flow.** The rough cut places clips, recordings and subtitles, not the music bed, and does not lower music under the voice.
4. **The narrator starts on Gemini "Kore" in any language** (`DEFAULT_NARRATOR` in `NarratorPanel.tsx`). The app has no saved project language (it lives only in the Script Generator brief); the brief's man, woman, boy or girl choice for the narrator does not reach the app either.

## Owner decisions (2026-12-09)

- **Owner**: clip sound under a recorded narrator should be a **hybrid**, not all or nothing. Read as: the model may keep room sound and effects (but no voice and no music) by default, and a scene or shot can be switched to fully silent clips where the model's sound clashes. Exact default to confirm (see Question 1 below).
- **Owner**: the rough cut gets a ticked option "Add the music and lower it under the narration", on by default when music cues exist.
- **Owner**: a line longer than its clip is **warned about before filming**, with a button to pick a longer clip length where the model allows it. Nothing is changed without the owner's click.
- **Owner**: a new narrated film starts with a **suggested free Edge voice** in the film's language and the narrator's type; it is shown and can be changed.

## Question 1 (open)

Default clip sound once "Record once" is chosen: **Ambience only** (the model keeps room sound and effects; no voice, no music) or **Silent** (the model makes no sound)? Proposed: Ambience only for the film, Silent switchable per scene or shot. The recorded narration and the music bed sit on top in both cases.

## Design

- **A new Sound policy, `ambience-only`**: the model may make room sound and effects; the prompt says "No speech, no voice-over, no music, no score". `generateAudio` stays on for models that need it to make sound. The `silent` policy stays as it is. Scene and shot overrides already exist, so the hybrid is the project default plus overrides.
- **The prompt sentence**: `NO_SPEECH_SENTENCE` says "ambience and music only", which clashes with a no-music policy. Under `ambience-only` the sentence is "Audio: ambience and sound effects only. No voice-over, no dialogue, no music."
- **Linking the two settings**: choosing Recorded voiceover offers one short choice "Clip sound under the narration": Ambience only (default), Silent, or Leave as it is. It sets the project's Sound policy unless the owner already set one other than Automatic. It appears in the first-clip question, the Narrator panel and the project-creation choice.
- **Fit check**: a pure function `narrationFit(shots, clipSecondsOf)` using the recorded length when a recording exists, else `voiceoverDurationSeconds`, else `estimateSpeechSeconds`. It lists the lines that need more time than their clip, with the seconds, in the Narrator panel and above "Film remaining".
- **Music bed**: the rough cut's tick option places the music cues and lowers them under the narration. The lowering maths is taken out of `handleAutoDuck` into a pure function so both the Timeline and the rough cut use it.
- **Voice suggestion**: a pure function `suggestNarratorVoice({ language, narratorType, voices })`; the language is read from the script's own writing (Devanagari is Hindi or Marathi, Gujarati script is Gujarati, and so on), because there is no saved project language.

## Stage 0: confirm the facts (no code)

1. For each video model that makes sound, find what it does with a "no music" sentence and the `generateAudio` flag (code and provider docs); write down which models can do ambience without music.
2. Find where the Script Generator's narration language and narrator type end up when a project is imported, and whether any of it can be read in the app.
3. Find how the duration options of each video model are read (`getVideoDurationConfig`) so the "longer clip" button only offers lengths the model allows.
4. Gate: the table model -> can do ambience only -> source is written into this file under "Model sound table".

## Stage 1: clip sound under the narration (APP-550)

1. Add `ambience-only` to `AUDIO_POLICIES`, `audioPolicyEffects` and the policy pickers; check the saved-project reader keeps old values (`normalizeProjectAudioPolicies`).
2. Fix the no-speech sentence for this policy; unit tests for the sentence and the flag per policy.
3. The "Clip sound under the narration" choice and the rule for when it sets the project policy; shown where Record once is chosen.
4. Update `docs/pages/PAGE_PROJECT.md`.
5. Gate: typecheck, `npm test`, a look at the Filming page (dark and light, 1600 and 1024 wide), and say plainly which models were not run.

## Stage 2: long-line check before filming (APP-551)

1. `narrationFit` with tests (recorded length wins, expected seconds next, estimate last, clip length unknown).
2. The list in the Narrator panel and above "Film remaining", and the "Use N s" button for each shot where the model allows it.
3. Gate: typecheck, `npm test`, a look with sample shots on the real Filming page.

## Stage 3: music bed and lowering in "Assemble rough cut" (APP-552)

1. Pure `duckUnder(voiceSpans, musicClip)` taken from `handleAutoDuck`; the Timeline keeps using it.
2. The tick option; the music cues are placed through the existing cue timeline code.
3. Tests for the lowering and the placement; a live look with a sample project and a stand-in music file.
4. Gate: typecheck, `npm test`, the rough cut seen on the Timeline.

## Stage 4: first narrator voice (APP-553)

1. `suggestNarratorVoice` with tests (Hindi man, Gujarati woman, language with no free voice, no desktop app).
2. The Narrator panel shows "Suggested: Edge · Madhur (Hindi, man)" with a Use button; for a new narrated project with no narrator chosen, it is pre-selected and says so in one line. Without the desktop app (no Edge voices) it keeps today's default and says why.
3. Gate: typecheck, `npm test`, seen in the packaged app (Edge works there).

## Stage 5: release

Changelog, the next free patch version from `origin/main`, tracker rows set to Completed with how each was checked, `npm run tasks`, an owner row for the checks that need keys (a real video model with ambience only; a real narrator recording with music). Tags stay local until the owner says to push.

## Risks

- Models differ in whether they obey "no music". Stage 0 finds out; a model that ignores it should be listed in the choice as "Silent only".
- Other sessions edit the main folder and take tracker ids: work in a worktree, recheck ids and the version against `origin/main` before the release step.
- The Hub phase files are large copies of shared code; change the shared code once.

## Not in this plan

- **On-screen speakers** (a character the viewer sees speaking): feeding the recording to models that accept one, or changing the model's voice afterwards. A separate plan.
- Describing the voice in words for a speaking model from the locked voice (man, woman, boy or girl and the voice notes). A small separate item.
- Cloning or designing voices (already on the Voice page).
