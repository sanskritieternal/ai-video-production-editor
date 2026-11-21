# Voice source choice: proposal

Recorded: 2026-11-19, against 3.2.16 (branch `feat/veo-studio-integration`).
Status: **stages 1 and 3 built on 2026-11-20** (voice source for the project and per shot; more video models speak the line). Stages 2, 4 and 5 are still proposals. Track 25 in the [main index](README.md).

What was built differs from the text below in two ways. The setting has a fourth value, "Automatic", which keeps the earlier behaviour and is the default, so open question 1 is settled for existing and new projects alike. "Recorded voiceover" without a recording does not block filming; the clip is filmed without speech and the shot gets a note. The newly covered models were checked only by the prompt that is sent, not by listening to a real clip.

Related: [Multi-language voice proposal](multi-language-voice-proposal.md) (track 24) covers languages and new voice providers. This track is about **choosing who speaks the line** for a shot or a whole project.

## What the user asked for

On 2026-11-19, after videos from VEO Studio came back without a voice, the user asked for an easy way to choose where the voice comes from: the video model itself (VEO Studio or Veo), or a specific voice from ElevenLabs or any other voice provider.

## Current state in 3.2.16 (read from the code)

There are two ways a shot gets a voice, and no control that chooses between them.

| Way | How it happens | Voice |
| --- | --- | --- |
| The video model speaks | When filming with VEO Studio (`custom-video` with the `veo-studio` protocol) or a `veo-*` model, the shot's `voiceoverText` is added to the prompt that is sent (`src/services/videoNarrationPrompt.ts`, called from `handleGenerateShotVideo` in `ProjectHubWorkspace.tsx`). | Made by the model. Only described in words, from the character's voice notes. Can differ from clip to clip. |
| A recorded voiceover | The shot's "generate voiceover" button calls `generateSpeechWithElevenLabs` with the voice id saved on the character, and stores the audio as `voiceoverUrl` on the shot. | The chosen ElevenLabs voice, the same in every shot. |

How the editor decides today: a shot that has a recorded voiceover is filmed without the line in the prompt; a shot without one gets the line. The user cannot see or change this.

Gaps:

- No setting says which source a project or a shot uses.
- The storyboard voiceover button only knows ElevenLabs. Gemini TTS and MiniMax exist elsewhere in the app but cannot be chosen here.
- Only VEO Studio and Veo receive the line. Kling, Seedance, LTX and Grok also make their own audio and are not covered.
- With a recorded voiceover, the video model is not told to stay silent, so it may still add speech-like sound.
- Not checked: whether a recorded voiceover is placed under the clip on the timeline automatically.
- Not verified with real output: whether VEO Studio speaks the line as written. Only the submitted prompt was verified (fake-server test, 2026-11-19).

## Proposed stages

Each stage is usable on its own.

1. **One "Voice source" setting (S).** A project default in the Storyboard/Filming settings, with a per-shot override beside the voiceover text:
   - *Video model*: the model speaks the line (today's behaviour for VEO Studio and Veo).
   - *Voice provider*: a recorded voiceover is used; the video is filmed with "no speech" in the prompt.
   - *None*: no voice; ambience and music only.
   The film step shows which one applies before generating, and blocks with a clear reason when the choice cannot work (for example, *Voice provider* chosen but no recording yet).
2. **Choose the voice provider (M).** A provider and voice picker on the character sheet and on the shot: ElevenLabs, Gemini TTS, MiniMax, and later the custom voice server from track 24 stage 2. One shared function generates the recording, so every provider saves to the same `voiceoverUrl` field.
3. **More video models speak (S).** Extend `modelSpeaksFromPrompt` to the other models that generate audio, one model at a time, each checked with a real clip before it is switched on. Models that accept an audio file (LTX audio-to-video, Seedance Omni) get the recording instead of the text.
4. **Recorded voice under the clip (M).** When the source is *Voice provider*, place the recording on the timeline under the filmed clip and lower the clip's own audio, so the result plays as one shot without manual work.
5. **Batch actions (S).** "Generate all voiceovers" and "Film all with voice source X" for a scene or the whole project, with a cost note before large runs.

## Open questions for the user

1. Should the default for new projects be *Video model* (free with the clip, voice may vary) or *Voice provider* (same voice in every shot, costs voice credits)?
2. When a recorded voiceover is used, should the clip keep the model's ambience and music, or be filmed silent?
3. Which voice providers matter first after ElevenLabs?

## To check before building

- A real VEO Studio clip with the narration prompt: is the line spoken in full, in the described voice, without subtitles?
- How long a line fits in an 8-second clip. Shots already store `voiceoverDurationSeconds`; a line longer than the clip should warn.
- Which other video models speak a quoted line reliably.

## Acceptance (stage 1)

- A project and a shot each show the voice source in use, and changing it changes what is sent on the next film run.
- *Video model*: the submitted prompt contains the line. *Voice provider* and *None*: it does not, and it asks for no speech.
- Existing projects open with the behaviour they have today (recording present = voice provider, otherwise video model).
- The saved motion prompt is never changed by the voice source.
