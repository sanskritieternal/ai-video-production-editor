# Plan 56: the off-screen narrator route (record once, film the clips under it)

Status: stages 0-5 done (2026-12-09): all four built and the release prepared as 3.2.231 (not packaged, no tag, not pushed). The listening and real-clip checks are owner row O-71. All four owner decisions made. Date: 2026-12-09.
Owner decisions are marked **Owner**. Each stage ends with a gate: the next stage starts only when its gate passes.
Tracker: APP-554 to APP-557. Follows plan 55 (one voice per character), which made the narrator's voice a locked voice.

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
3. **The narrator's rough cut has no music, and nothing lowers music under the voice.** The rough cut engine already supports a music bed (`options.music`, one clip under the whole cut at a constant level of 0.25; the Script Generator page passes one), but the Narrator panel's "Assemble rough cut" passes none, and the music never dips while the narrator speaks. (Corrected on 2026-12-09: the first version of this plan said the rough cut had no music bed.)
4. **The narrator starts on Gemini "Kore" in any language** (`DEFAULT_NARRATOR` in `NarratorPanel.tsx`). The app has no saved project language (it lives only in the Script Generator brief); the brief's man, woman, boy or girl choice for the narrator does not reach the app either.

## Owner decisions (2026-12-09)

- **Owner**: clip sound under a recorded narrator is a **hybrid**, not all or nothing: by default the model keeps room sound and effects (no voice, no music) and any scene or shot can be switched to fully silent clips where the model's sound clashes. The narration and one music bed sit on top in both cases.
- **Owner**: the rough cut gets a ticked option "Add the music and lower it under the narration", on by default when music cues exist.
- **Owner**: a line longer than its clip is **warned about before filming**, with a button to pick a longer clip length where the model allows it. Nothing is changed without the owner's click.
- **Owner**: a new narrated film starts with a **suggested free Edge voice** in the film's language and the narrator's type; it is shown and can be changed.

## Design

- **A new Sound policy, `ambience-only`**: the model may make room sound and effects; the prompt says "No speech, no voice-over, no music, no score". `generateAudio` stays on for models that need it to make sound. The `silent` policy stays as it is. Scene and shot overrides already exist, so the hybrid is the project default plus overrides.
- **The prompt sentence**: `NO_SPEECH_SENTENCE` says "ambience and music only", which clashes with a no-music policy. Under `ambience-only` the sentence is "Audio: ambience and sound effects only. No voice-over, no dialogue, no music."
- **Linking the two settings**: choosing Recorded voiceover offers one short choice "Clip sound under the narration": Ambience only (default), Silent, or Leave as it is. It sets the project's Sound policy unless the owner already set one other than Automatic. It appears in the first-clip question, the Narrator panel and the project-creation choice.
- **Fit check**: a pure function `narrationFit(shots, clipSecondsOf)` using the recorded length when a recording exists, else `voiceoverDurationSeconds`, else `estimateSpeechSeconds`. It lists the lines that need more time than their clip, with the seconds, in the Narrator panel and above "Film remaining".
- **Music bed**: the Narrator panel's rough cut gets a tick option "Add music and lower it under the narration" that feeds the existing `options.music` with the music chosen (the Media Bin, or the soundtrack built from the cues). The one constant level becomes a level that dips while the narrator speaks and comes back between lines; the dipping maths is a pure function, shared with the Timeline's auto mix (`handleAutoDuck`).
- **Voice suggestion**: a pure function `suggestNarratorVoice({ language, narratorType, voices })`; the language is read from the script's own writing (Devanagari is Hindi or Marathi, Gujarati script is Gujarati, and so on), because there is no saved project language.

## Stage 0: confirm the facts (no code)

1. For each video model that makes sound, find what it does with a "no music" sentence and the `generateAudio` flag (code and provider docs); write down which models can do ambience without music.
2. Find where the Script Generator's narration language and narrator type end up when a project is imported, and whether any of it can be read in the app.
3. Find how the duration options of each video model are read (`getVideoDurationConfig`) so the "longer clip" button only offers lengths the model allows.
4. Gate: the table model -> can do ambience only -> source is written into this file under "Model sound table".

### Stage 0 results (2026-12-09)

Gate passed, with the gaps named below.

**Model sound table** (what the app sends, and what the provider documents):

| Model (app id) | Sound switch the app sends | Source | Notes |
|---|---|---|---|
| Veo 3.1 and Veo 3.1 Fast on Replicate (`veo-3.1*`) | none (sends resolution, duration and aspect only) | `replicateService.ts` `generateVideoWithVeoReplicate` about 2725; Replicate schema: `generate_audio`, a boolean that defaults to true | The API has an off switch the app does not use. Silent by switch is possible once the app sends it. |
| Veo 3.1 Lite and Omni 10 (VEO Studio hosted) | none | `veoStudioOnline.ts` | Whether the service has an audio switch was not checked. Silent by stripping the sound after filming. |
| Gemini Omni (`gemini-omni`) | none | `videoNarrationPrompt.ts` always-speaking list | A Google forum thread says the Gemini API refuses `generate_audio=false` for Veo; not confirmed for this model. Silent by stripping. |
| Kling v3 Pro and O3 Pro on fal | `generateAudio`, from the Kling switch and the Sound policy | `ProjectHubWorkspace.tsx` about 9700, 9917, 9934; fal docs: `generate_audio` boolean | No documented control over music alone. |
| Kling 2.6 | `generateAudio` | `ProjectHubWorkspace.tsx` about 9971 | |
| Seedance 2.0 and 2.5 on fal | `generateAudio` (true, unless the Sound policy turns it off) | `ProjectHubWorkspace.tsx` about 9743, 9768, 9805; fal docs: the switch covers sound effects, ambient sound and lip-synced speech (one fal guide adds music) | No separate music control. |
| LTX 2.3 Pro | `generateAudio` from the LTX switch | `ProjectHubWorkspace.tsx` about 9861 | |
| Grok video and Grok Imagine | none | `ProjectHubWorkspace.tsx` about 9666 | Always speaking. Silent by stripping. |
| PixVerse C1 | `generateAudio: false` fixed | `ProjectHubWorkspace.tsx` about 9816 | Already silent. |
| LTX audio-to-video, Wan 2.7, Seedance Omni and reference | the recording is the sound | `videoNarrationPrompt.ts` comment | They speak the recording, not the prompt. |
| Everything else (Wan, Flux 3, Happy Horse, Aurora, P-Video, MachGen) | none | | The app does not treat them as sound makers. |

What this means for the design:
- **Every provider switch is all or nothing.** None of the sources found offers "effects but no music". "Ambience only" therefore rests on the prompt sentence alone ("no speech, no voice-over, no music"). Google's own Veo guide says to describe the sounds wanted; "no music" is a convention from third-party guides, and no source confirms a model reliably obeys it. **This cannot be settled by reading: it needs real clips and an owner listening check** (owner row at the release step). Until then "Ambience only" is offered as "may still contain some music".
- **Silent can be made certain.** Where a model has a switch, send it off. Where it has none (Grok, Gemini Omni, VEO Studio hosted), the existing `stripClipAudio` removes the sound after filming (desktop app only, keeps the original as `.with-audio`; used by "Remove clip sound"). So "Silent" = switch off where there is one, else strip after filming.
- The Veo path should start sending `generate_audio` (Replicate) so the Sound policy works for Veo too.

**Narration language and narrator type.** `narrationLanguage` exists only in the Script Generator (`brief.ts`) and is not read into the app: nothing in `types.ts`, `projectService.ts` or `projectPackage.ts`. The package importer does not read `voiceType` either. So the app has no project language. Two ways: read the language from the writing of the narrated lines (Devanagari, Gujarati script and so on), or save a new field (`StoryBible.narrationLanguage`, which needs a decision in `fieldGuide.ts` and an importer change). The narrator's type can be read without a new field: `resolveVoiceType` in `videoNarrationPrompt.ts` already infers man, woman, boy or girl from the narrator character's voice notes and description.

**Clip length is project-wide, not per shot.** One "Seconds" setting (`videoDurationSeconds`) applies to every shot; `getVideoDurationConfig(model)` (`ProjectHubWorkspace.tsx` about 9234, passed to the Filming page) gives each model's allowed lengths, and `resolveVideoDurationSeconds` picks the nearest. `ShotPrompt` has only `voiceoverDurationSeconds` (the planned speaking time). So a "longer clip for this line" button has nothing per-shot to change. Decided: project-wide (see "Owner decision on clip length").

## Owner decision on clip length (2026-12-09)

**Owner**: keep the clip length **project-wide**, with no per-shot length, because a film can have 30 clips or more and a decision per shot would not be workable. So the check works on the whole film at once (see Stage 2) and nothing new is saved on a shot.

## Stage 1: clip sound under the narration (APP-554)

1. Add `ambience-only` to `AUDIO_POLICIES`, `audioPolicyEffects` and the policy pickers; check the saved-project reader keeps old values (`normalizeProjectAudioPolicies`). Label it as "may still contain some music" until the listening check. Make `silent` certain: send the off switch where a model has one (including `generate_audio` for Veo on Replicate) and strip the sound after filming where it has none.
2. Fix the no-speech sentence for this policy; unit tests for the sentence and the flag per policy.
3. The "Clip sound under the narration" choice and the rule for when it sets the project policy; shown where Record once is chosen.
4. Update `docs/pages/PAGE_PROJECT.md`.
5. Gate: typecheck, `npm test`, a look at the Filming page (dark and light, 1600 and 1024 wide), and say plainly which models were not run.

### Stage 1 result (2026-12-09)

Built: the `ambience-only` Sound policy (`audioPolicy.ts`: label "Ambience only (may still contain some music)", prompt "Only room sound and sound effects; no speech, no voice-over, no music, no score", and a new `music` flag on every policy); `narrationClipSound.ts` (the rule); `NO_SPEECH_NO_MUSIC_SENTENCE` and a `music` option on `withoutSpeech` and `applyVoicePlan` (`videoNarrationPrompt.ts`); the "Clip sound under the narration" choice in the Narrator panel; `StoryBible.narrationClipSound` (saved, `fieldGuide.ts`: set in the app); the Veo off switch (`generate_audio: false` through `generateVideoWithVeo` to `generateVideoWithVeoReplicate`).
How it works: the choice is a rule, not a copy. When the shot, scene and film have no Sound policy set and the shot is narrated by a recording (Recorded voiceover, or Automatic with a recording), the film's choice decides the policy (Ambience only by default; Silent; or Leave as it is, which keeps Automatic). A Sound policy set on purpose always wins. So it works the same wherever Record once was chosen (project creation, first-clip question, Filming page) and nothing is overwritten.
Also changed: a film that asks for no music (Ambience only, No music, Dialogue only, Narration only, Silent) is no longer sent "Audio: ambience and music only" next to "no music"; it gets "ambience and sound effects only ... no music".
Checked: 49 unit tests across the four files (the order, the music flag, the sentences, the saved values); typecheck; in the app (dev server) the choice on the Filming page, the new entry in the film-level Sound policy list, and the request sent for a narrated shot on Veo 3.1 Fast (Replicate) with a stand-in provider: Ambience only sends the music-free sentence and the Ambience suffix with the sound switch left on; Silent sends `generate_audio: false` and "Silent footage, no sound"; Leave as it is sends the old request unchanged; a film-level "No music" chosen on purpose beats a Silent choice.
Not done, on purpose (see the open list below): stripping the sound after filming for models with no switch, and the Script Generator's own copy of the policy list.
Not checked: any real clip (whether Veo or any other model obeys "no music" is the owner listening check at the release step), other models' requests (Kling, Seedance and LTX use the same flag and were not run), the packaged app.

**Left open from Stage 1**
- **Silent for models with no switch** (Grok, Gemini Omni, VEO Studio hosted): the plan said to strip the sound after filming. A freshly filmed clip is held as video data and is saved into the project folder later; `stripClipAudio` only works on a saved file. Doing it automatically needs a hook after the save. Until then, such a clip stays with its sound and the manual "Remove clip sound" button clears it. Proposed as its own small step.
- **The Script Generator** has its own per-shot sound list built from the same policies, so "Ambience only" appears there too and the checker accepts it. The Python generator folder (outside this repository) has its own copy and was not changed.

## Stage 2: long-line check before filming (APP-555)

How a line that is longer than the clip behaves today: the rough cut makes each scene as long as its narration plus 0.4 s. A longer clip is trimmed. A shorter clip is slowed down, never below half speed, and if that is still too short it plays again until the scene is covered (and the rough cut warns). The narration is never cut. So the project length is a quality and cost choice: too short gives slow motion or repeats, too long costs more on every clip.

1. `narrationFit(shots, clipSeconds)` with tests. Each narrated line is one of: **fits** (the clip is long enough), **stretches** (the line is up to twice the clip: the rough cut slows the clip, which looks slower but works) or **too long** (more than twice the clip: the clip would repeat). The length of a line is the recorded length when there is a recording, else `voiceoverDurationSeconds`, else `estimateSpeechSeconds`.
2. A one-line summary above "Film remaining", sized for 30 clips or more: "34 lines: 29 fit a 6 s clip, 4 would be slowed (shots 7, 15, 22, 30), 1 is too long (shot 12, about 14 s)". "Show the lines that need attention" opens only the 5, with the seconds each needs. Nothing is listed for lines that fit.
3. A suggested project length: the smallest length the model allows that makes at least 90% of the lines fit, with what the change does to the whole film (for example "8 s instead of 6 s: 2 s longer on all 34 clips, about $X more") using the cost line the Filming page already shows. A button sets the project length. Nothing changes without the owner's click.
4. For a line that is still too long, the list links to that shot's text so it can be shortened by hand (splitting a line across two shots is not in this plan).
5. Gate: typecheck, `npm test`, a look with 30 sample shots on the real Filming page (the list stays short and readable).

### Stage 2 result (2026-12-09)

Built: `src/services/narrationFit.ts` (`narrationFit`, `classifyLine`, `suggestClipSeconds`, `describeFit`, `describeLengthChange`); the summary, the list and the suggestion in the Narrator panel (`NarratorPanel.tsx`, fed by the Filming page with the project clip length, the lengths the model allows, a setter and a way to open a shot's text in the Storyboard); `ROUGH_CUT_MIN_SPEED` and `ROUGH_CUT_PAUSE` are now exported by `roughCut.ts` so the check and the rough cut share the same limits.
Behaviour: each narrated line is fits, would be slowed (up to twice the clip) or too long; the sentence sums up the film and lists only the lines that need attention; "Edit the line" opens the Storyboard on that shot; when a longer allowed length fits at least 90% of the lines, "Use N s clips" sets the project length and says how many seconds that adds. A line's length is its recording, else the planned length (`voiceoverDurationSeconds`), else an estimate from the words. No new saved field.
Changed from the plan: no money figure. The Filming page's cost estimate is one price per clip, not per second, so a longer clip cannot be priced from it; the text gives the extra seconds and says "longer clips usually cost more". Splitting a line across two shots is not offered.
Checked: 17 unit tests, including one that runs the real rough cut planner on the same lines and checks the classification agrees (slowed or played again); typecheck; in the app (dev server) with 34 sample shots on a model with free lengths: the exact sentence above, the list of 5, "Use 10 s clips" changing the Seconds setting and the sentence, "Edit the line" opening the Storyboard on shot 12, light and dark at 1024 wide with no overflow.
Not checked: a real recording's length (the sample shots used the planned length), the packaged app, a model with one fixed length (the suggestion stays hidden there by design, not run).

## Stage 3: music bed that dips under the narration in "Assemble rough cut" (APP-556)

1. Pure `duckUnder(voiceSpans, base, dip, fade)` giving volume points for the music clip; the Timeline's `handleAutoDuck` keeps its behaviour and shares the maths.
2. The tick option in the Narrator panel feeds the existing `options.music`; where the music comes from (a Media Bin file, or the soundtrack built from the music cues) is a small picker. Today the level is a constant 0.25 (`musicVolume`); with the tick it dips while the narrator speaks and returns between lines.
3. Tests for the dipping and for the placement; a live look with a sample project and a stand-in music file.
4. Gate: typecheck, `npm test`, the rough cut seen on the Timeline.

### Stage 3 result (2026-12-09)

Built: `duckMusic` option of the rough cut (`roughCut.ts`): the music bed is placed as before (one bed, repeated, one clip per piece) and, with the option, gets volume keyframes from the app's existing `duckKeyframes` (`voiceDuck.ts`, also used by the Reel Maker) under each narration line: base level 0.5 between lines, dipping to 0.075 (15% of the base) with a 0.15 s fade down and a 0.35 s fade up; `ApplyResult.musicDucked` and a changed notice ("a music bed that dips under the narration"). In the Narrator panel (`NarratorPanel.tsx`): the tick "Add music and lower it under the narration" (on by default when a shot has a music cue and the Media Bin has music) and a picker of the Media Bin's music files (the narration recordings are left out).
Changed from the plan: the Timeline's `handleAutoDuck` was not touched and is not shared. It lowers every audio clip under any video clip, a different job from lowering music under the narrator; the existing `voiceDuck.ts` was the right thing to reuse. The music source is the Media Bin (a file you added, or the soundtrack built from the cues once it is there), not a separate "from the cues" mode.
Worth knowing: the rough cut leaves 0.4 s after each line and the dip joins lines closer than 0.5 s, so in a film that is narrated all the way through the music stays low for the whole narration and comes back only after the last line or in a scene with no narration. In the app run, three lines 0.4 s apart gave one dip from 0 to 10.8 s with the music back up for the last 0.4 s.
Checked: unit tests (the dip on a bed that loops, the level, the same behaviour as before without the option, nothing to dip when no narration is placed); typecheck; in the app (dev server) with three recorded sample lines and a music file: the tick on by default, the narration recordings left out of the list, the rough cut placing the narration and three music pieces with the dips on a third track, and the new notice. Not checked: how it sounds (no one listened), a real project's clips and music, the packaged app, the Timeline's drawing of the keyframes (the window was too small to see the music track).

## Stage 4: first narrator voice (APP-557)

1. `suggestNarratorVoice` with tests (Hindi man, Gujarati woman, language with no free voice, no desktop app). The language is read from the narrated lines' writing; the narrator's type from `resolveVoiceType` on the narrator character. No new saved field unless the owner asks.
2. The Narrator panel shows "Suggested: Edge · Madhur (Hindi, man)" with a Use button; for a new narrated project with no narrator chosen, it is pre-selected and says so in one line. Without the desktop app (no Edge voices) it keeps today's default and says why.
3. Gate: typecheck, `npm test`, seen in the packaged app (Edge works there).

### Stage 4 result (2026-12-09)

Built: `src/services/narratorSuggestion.ts` (`detectScriptLanguage`, `suggestNarratorVoice`, `describeSuggestion`) and, in `NarratorPanel.tsx`, the suggestion line with a "Use it" button. The language is read from the writing of the narrated lines (the script with the most letters when it holds a third of them; Latin letters mean English); the type from the narrator character (`resolveVoiceType` on its voice type, voice notes or description; a character with `voiceOnly`, else one named like a narrator). A boy or a girl gets the adult voice and the line says no free child voice exists; no type means a man's voice, said to be assumed. A film with no narrator and no recordings starts with the suggestion, once per visit to the page, saved as the narrator's own Edge voice; a film that already has a narrator or recordings is only offered it. No new saved field. Without the desktop app (no Edge list) nothing is suggested and nothing changes.
Checked: 5 unit tests; typecheck; the real Edge voice list fetched in Node through the app's own `edge-tts.js` (315 voices): all 18 favourite voices by name exist, and the suggestion code gave sensible voices for Hindi, Gujarati, Tamil, Telugu and English (man, woman, no type, girl); in the app (dev server) with a stand-in for the desktop bridge: Hindi lines with a "man" narrator started with Madhur and said so; a film with a recording was only offered it, and "Use it" saved it; no bridge showed nothing and saved nothing.
Not checked: the packaged app with the real bridge (the dev server used a stand-in, the voice list was real data from Node), a real recording with the suggested voice, Marathi and Nepali (Devanagari is read as Hindi), Punjabi (Edge has no voice), what happens when the narrator is removed on purpose and the page is visited again (the suggestion is applied again if there is still no narrator and no recording).

## Stage 5: release

Changelog, the next free patch version from `origin/main`, tracker rows set to Completed with how each was checked, `npm run tasks`, an owner row for the checks that need keys (a real video model with ambience only; a real narrator recording with music). Tags stay local until the owner says to push.

## Stage 5 result (2026-12-09)

Merged `origin/main` (3.2.230); its rows APP-551 to APP-553 clashed with this plan's, so the four rows became **APP-554 to APP-557** and this file was renumbered. Version **3.2.231** (the next free one: `origin/main` was 3.2.230, no 3.2.231 tag or branch), changelog section written, rows APP-554 to APP-557 set to Completed with how each was checked. New rows: **APP-558** (silent clips for models with no sound switch: strip the sound after the save; Pending), **L-29** (the Python Script Generator folder's own sound-policy list), **O-71** (the checks that need real clips, listening and the packaged app).
Not done on purpose: packaging, the `v3.2.231` tag, any push or pull request. The same checks as every release (typecheck, the full suite) were run on this branch after the merge.

## Risks

- Models differ in whether they obey "no music". Stage 0 finds out; a model that ignores it should be listed in the choice as "Silent only".
- Other sessions edit the main folder and take tracker ids: work in a worktree, recheck ids and the version against `origin/main` before the release step.
- The Hub phase files are large copies of shared code; change the shared code once.

## Not in this plan

- **On-screen speakers** (a character the viewer sees speaking): feeding the recording to models that accept one, or changing the model's voice afterwards. A separate plan.
- Describing the voice in words for a speaking model from the locked voice (man, woman, boy or girl and the voice notes). A small separate item.
- Cloning or designing voices (already on the Voice page).
