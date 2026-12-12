# Plan 70: Where a shot's music comes from, and building the soundtrack right after filming

Status: all five stages built and released in 3.2.254 (PR 477 and 478, tag v3.2.254 pushed, QA copy updated; APP-728, APP-729, APP-727 Completed). Not checked: real Lyria music (O-86). Date: 2026-12-12.
Tracker: APP-728. Owner row: O-86 (needs a paid key for the real check).
Each stage ends with a gate: the next stage starts only when its gate passes.

## Why

Found in a live test of the Cue Plan on 2026-12-12 (3.2.253, isolated copy, three real VEO Studio clips):

- A shot's `musicCue`, `sfxCue` and `plannedTransition` are notes. They are not sent to the video model.
- The soundtrack is built afterwards, by "Build soundtrack from cues" on Filming. It needs the clips to be on the Timeline first, because the length and place of each piece come from where the clip sits.
- Video models such as Veo make their own sound (speech, room sound, sometimes music). A soundtrack built on top of it plays double. Today the only help is a warning and the button "Remove clip sound".
- VEO Studio (hosted) has no music or sound-effect tool. The only music source in the app today is Lyria 2 through Replicate (`generateMusicWithLyria2`, paid, needs a Replicate key).

## What the owner decided (2026-12-12)

1. Keep what works today (cue notes, Cue Plan panel, the buttons). Add on top.
2. A new **Music** dropdown next to Sound policy, at film, scene and shot level.
3. **Sound effects follow the same rule as music** (one setting for both).
4. If a clip already has the model's music and the mode is "Build from my cues": **ask each time**, in one list of shots, not one question per shot.
5. When the mode is chosen, the soundtrack is built **automatically after filming**. Picking the mode and the music source in the dropdown is the consent.

## Answered question

Answered 2026-12-12: the recommendation was taken. The tick is built and off by default.

(The original question, kept for the record:)

Should the automatic step also put the filmed clips on the Timeline by itself? The soundtrack cannot be built until the clips are there, and today the owner presses Export to Timeline or Assemble rough cut first.

Recommendation: a separate tick, "Put the clips on the Timeline when filming finishes", off by default. With it off, the soundtrack waits and a notice says "Put the clips on the Timeline to build the soundtrack". Stage 4 below is written for this answer; change it if the owner says otherwise.

## The Music dropdown

Three choices, set for the whole film, for a scene or for one shot. The shot beats the scene, the scene beats the film, the same order as Sound policy (`resolveAudioPolicy` in `src/services/audioPolicy.ts`).

| Choice | What happens |
|---|---|
| Model's own music (default, today's behaviour) | Nothing is built. The clip keeps whatever the video model made. |
| Build from my cues | The cue becomes a generated piece. The model is told not to make music (see below). |
| No music | No music from the model and none built. Effects still follow the Sound effects rule. |

Under "Build from my cues" the owner also picks the **music source**: today only "Lyria 2 (Replicate)". The list is read from the model registry, so a local or other hosted music model appears there once one exists. VEO Studio is not listed, because it makes no music.

Sound effects use the same choice (Model's own / Build from my cues / None). The cue text is `sfxCue`.

### How it meets Sound policy

Sound policy already says what the video model may make (`audioPolicyEffects` has `allowModelAudio`, `music` and a `promptSuffix` such as "No music, no score."). The two must not fight:

- **Build from my cues** adds "No music, no score." to the shot's prompt, the same sentence the existing policies use. This lowers how often model music appears, so the question in stage 3 is rare.
- If Sound policy is "Silent" or "Narration only", the model makes no sound at all. Music mode "Build from my cues" still works; nothing needs removing.
- If Sound policy is "Model sound on" and Music is "Build from my cues", the dropdown shows a one-line note: the model may still add some music; you will be asked before it is replaced.
- Sound policy keeps its own list. Nothing is removed from it.

### Where it is saved

Same places as Sound policy: a project field and a scene map, plus one optional key on the shot.

- Project: `musicSource` (and `sfxSource`, or one shared key if the owner keeps "same rule").
- Scene map: like `sceneAudioPolicies`.
- Shot: one optional key on `ShotPrompt` in `src/types.ts`.

Rule in CLAUDE.md: a new saved key of Project work needs a decision in `src/scriptgen/fieldGuide.ts` in the same pull request (`written`, `planned` or `skipped`). Decided in stage 1: `skipped` (`set-in-app`). The field guide test allows no `planned` entry, and the choice decides whether credits are spent after filming, so it is made on the Filming page, not in the script. `audioPolicy` is `written`; this one is not.

## Stage 1: the dropdown and the saved choice

- New `src/services/musicSource.ts`: the three choices, `resolveMusicSource(shot, project)`, normalise and store, same shape as `audioPolicy.ts`.
- New panel next to `AudioPolicyPanel.tsx` on Filming, with the film, scene and shot levels. The music source picker appears only for "Build from my cues".
- `applyAudioPolicyToPrompt` gets the "No music, no score." sentence when the resolved choice is "Build from my cues" or "No music".
- The MCP tools that read or set Sound policy get the same for Music (the agent tools list is read from the app; follow how `audioPolicy` is exposed).
- Page guide `docs/pages/` for the page that shows it: update in the same pull request. Colours from tokens; look at it in dark and light, 1600 and 1024 wide.

Gate: unit tests for resolve order and the prompt sentence pass; the dropdown is seen in the packaged app; a saved project reopens with the choice kept.

Stage 1 result (2026-12-12): built and seen in the app from the source build (the dropdown, the saved choice in `moduleExtras`, reopening). The prompt sentence is unit-tested only; it was not read from a real video request. The music source picker was left out because there is only one source. Found on the way: a new project starts with the old project's film-level sound settings (APP-729).

## Stage 2: which shots already have model music

The app cannot tell music from room sound in a clip. `Check sound` (`shotChecks.ts`, `AudioStats`) only knows "has audio" and a loudness. So "this clip has model music" is decided by rule, not by listening:

- A shot may have model music when its clip has an audio track, it was not stripped (`audioRemoved` is not true), and its resolved Sound policy allows music (`audioPolicyEffects(...).music`).
- Shots filmed with "No music" in the prompt are treated as having none (the model can still ignore the sentence; say so in the notice).

Gate: unit tests over the rule with the six policies and `audioRemoved` on and off.

## Stage 3: ask once, in one list

When the soundtrack is about to be built and one or more shots with Music = "Build from my cues" may have model music:

- One dialog lists those shots (number, scene, a short cue). Each line has two choices: **Keep the model's music, skip my cue** or **Replace it with my cue**. Two buttons set all lines at once.
- "Replace" means: strip that clip's sound (the existing `stripClipAudio`, which keeps the original as `.with-audio`), then build.
- The answers are saved on the shot so the same question is not asked again (stage 1's shot key, set to "Model's own music" for kept shots, left alone for replaced ones).
- With nothing to ask, nothing is shown.

Gate: a live check with real clips (stage 5).

## Stage 4: build after filming

When the last clip of a filming run finishes and at least one shot resolves to "Build from my cues":

1. If the clips are not on the Timeline and the owner's tick is off: show the notice "Put the clips on the Timeline to build the soundtrack" with a button, and stop. If the tick is on: export them first (the same code as Export to Timeline).
2. Run the stage 3 list if needed.
3. Show the cost line before anything is spent: how many music pieces and effects, from `planSoundItems` (`src/services/cuePlan.ts`), and a notice with a **Stop** button while it runs. The first time the owner turns the mode on, a one-time confirm says how many pieces and that each one spends credits.
4. Build and place with the existing code (`CuePlanPanel.tsx` `buildSoundtrack` moves into `src/services/cueBuild.ts` so the page and this step share it; `placeSounds` in `cueTimeline.ts` is unchanged).
5. Apply the planned transitions (`applyPlannedTransitions`; free).
6. A failed piece does not stop the others; the end notice says how many were made and how many failed.

Rules:
- Only when the mode is on. Nothing is spent for a project whose Music stays "Model's own".
- A run is skipped if the Timeline already has the soundtrack for those shots (match by the clip names "Music · shot…" and "SFX · shot…") so filming one more shot does not build everything again. The cost line says "N new pieces".
- "Build soundtrack from cues" stays as a button for a manual run.

Gate: unit tests for the trigger and the skip rule; the manual button is unchanged.

## Stage 5: live checks

Free parts, with real VEO Studio clips (the owner authorised VEO Studio credits for checks):

- The dropdown at film, scene and shot level and the saved result.
- The prompt sentence reaches the model request ("No music, no score." in the VEO request).
- The list in stage 3 with clips that carry audio, both choices.
- The notice, the cost line and Stop.

Paid part (needs a Replicate key, owner row O-86): one real run of 1 music piece and 1 effect, then listen to the result on the Timeline. Until then the build was only seen with a stand-in (as in the 2026-12-12 test), and the plan says so.

## Not in scope

- Music inside the video model (choosing its style): no video model takes a music prompt we can rely on.
- A new music model. If one is added to the registry later it shows in the source list.
- Mixing and ducking the built music under narration. `sound_studio_duck_music` exists in the Sound page; this plan places the pieces only.

## Checks (what "done" looks like)

- `npm test` and `npx tsc -p tsconfig.build.json --noEmit` pass.
- The packaged app shows the dropdown and keeps the choice after reopening.
- With Music = "Model's own", filming and the Timeline behave exactly as in 3.2.253.
- With "Build from my cues" and the stand-in, the soundtrack appears on the Timeline after filming with no button pressed.
- A real Lyria run is either done or listed as not checked.

## Size

Medium. Stage 1 small, stage 2 small, stage 3 medium, stage 4 medium. About four pull requests.

## Results (2026-12-12)

Seen in the app (source build run in an isolated profile, with a stand-in for Gemini video that returned a real VEO Studio clip and a stand-in for Lyria that returned a tone):

- Stage 1: the Music panel, the saved choice, reopening. The real video request ends with "No music, no score." for all three shots.
- Stage 4: after "Film remaining", the clips were put on the Timeline (tick on), 1 music piece and 3 sound effects were made and placed on three audio tracks, and the transitions were set, with no button pressed. Pieces already on the Timeline are skipped on a second run (unit test).
- Stage 3: with clips that have sound, the list showed the shots with a music cue. Replace on shot 1 removed its clip sound (the original kept as `.with-audio`); Keep on shot 2 saved it as the model's own music and skipped its cues. Only shot 1's music and the sound effects of shots 1 and 3 were made.
- Stage 2 is the rule in `src/services/musicDetection.ts`, unit-tested only; its effect is what the list in stage 3 shows. A clip filmed after the setting records `filmedNoMusic` and is not asked about.

Bugs found while building, both fixed: the transitions step wrote the old clip list back over the new audio clips (the Timeline is React state that lands late); the doubling warning counted clips whose sound had just been removed. APP-729 (a new project kept the old film-level sound settings) is fixed too.

Later the same day: dark and light at 1600 and 1024 wide were looked at for the Music panel and the keep-or-replace list (nothing cut off, text readable). Two real VEO Studio clips of the same scene, with and without the sentence, were measured: with it the sound was much quieter (-35.1 against -19.3 LUFS) and its spectrogram had no sustained tones, which a score would show. That is a measurement, not listening. The New project button opens a folder dialog of the operating system, so only the tool path was run; both paths call the same closing function. APP-727 (stale warnings) was fixed with notice keys.

Not checked: real Lyria music (needs a key), the packaged app, the sentence in a request from the editor to the real video model.
