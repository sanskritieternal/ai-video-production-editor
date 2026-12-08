# Voice from clips: one locked voice per character

Status: Open, on hold by the owner's choice (APP-065); not started.

Priority: On hold by the user's choice (2026-11-20), to be done later
Size: Large (three stages)

## Why

With "Video model speaks" every clip is generated on its own, so the narrator's voice changes from clip to clip (reported from S03-03 on in the Ayurveda test). Words in the prompt narrow the change but cannot remove it. A recorded voiceover fixes it, but it needs a voice. This idea makes a voice from clips the film already has, one per speaking character, and records every line with it.

## What was discussed and decided (2026-11-20)

| Question | Decision |
| --- | --- |
| Can a clip's voice be reused directly by the video model? | No. The video model cannot be told "use the voice from clip 1". The workaround is cloning: take speech from good clips, make a saved voice, then record every line with it and film the other clips silent. |
| Several speakers | **One locked voice per character**, each from its own clips. Lines with no locked voice fall back to the Narrator voice, and the app says which. |
| The user's design | Adopted. The **character sheet gets a Voice section**: a fixed voice prompt, 2 or more sample clips, a lock and a test line. A clip card gets an "Add as voice sample" button. |
| Engine | The user asked for a **local engine first** (their own, not a cloud one). "Build" means connecting a ready-made open model through a small local voice server, not training a model. A cloud engine (ElevenLabs, MiniMax) plugs into the same slot later. |
| Autonomous mode | If the automatic check on the first clips fails, **pause and wait for the user** (the autonomous list shows "needs you"). |
| Start | The user chose to hold this plan and do it later. Nothing is built. |

## The plan

**Stage 1: the workflow and the engine slot**
- Character sheet, Voice section: voice prompt (age, timbre, accent, pace; extends the fixed voice profile already sent with every narrated clip), sample list (2 or more clips or uploaded audio), engine choice, status, lock, test line.
- "Add as voice sample" on each clip card; choose which character.
- An engine slot: one interface (make a voice from samples, speak a line with a voice, list languages) that any engine fills.
- Record all lines with each character's voice, set the project to recorded voiceover, film the other clips silent, lay the recordings on the Timeline. The Narrator panel built in this round already does the recording and placing for one voice.
- The user hears a test line and approves before anything is recorded.

**Stage 2: the first local engine**
- A small local voice server started by the app, wrapped around **OpenVoice v2** (my first choice for this computer; check its licence and language list first, it is believed to be MIT-licensed and to cover English, Spanish, French, Chinese, Japanese and Korean, not Hindi or Gujarati).
- Stem separation (the app already has Demucs) to take speech out of clips that carry ambience or music.
- Measure real speed and quality on this machine before promising anything.

**Stage 3: autonomous runs**
- The first 2 or 3 clips where each character speaks are filmed with the video model speaking.
- Automatic check on the extracted speech: long enough, clean, no music bleeding in, the words match.
- If it passes: lock the voice, strip the model's sound from those clips, record every line, film the rest silent, add a "voice review" item the user can approve or redo.
- If it fails: **pause and wait for the user**.

**Later**
- A cloud engine (ElevenLabs cloning) once the key is supplied. Needed for Hindi and Gujarati.
- A saved voice per project, reusable across projects.

## This computer (checked 2026-11-20)

- NVIDIA GTX 1050 Ti, 4 GB video memory; 24 GB RAM; Python 3.11.9.
- F: about 36 GB free, C: about 11 GB free. A local engine needs several GB for Python packages and model files.
- Newer cloning models (Chatterbox, CosyVoice 2) want about 6 GB or more of video memory, so they would run only on the CPU here, slowly. OpenVoice v2 is light enough to try.
- Expected cost: for about 31 lines (roughly 4 minutes of speech), minutes to tens of minutes on this machine. Not measured yet.

## Cautions

- A single 8-second clip may be too short or too noisy to clone well. Join several clips of the same speaker and separate the speech first.
- Open voice models differ in licence; several well-known ones (XTTS-v2, F5-TTS, Fish-Speech) are non-commercial. Read the licence before shipping one.
- Hindi and Gujarati are weak or missing in open engines. Check each engine's current language list.
- Clone only synthetic voices (made by the video model), the user's own voice, or voices with consent.
- Nothing here has been checked against a real engine yet.

## Open items

- Confirm OpenVoice v2's licence and languages, and measure speed on the GTX 1050 Ti.
- Decide the automatic check thresholds (minimum speech length, noise limit) after hearing real samples.
- Decide where the saved voices live (in the project, or in a shared library).

## Related

- `03-single-narrator-voice.md` (the recorded-narrator flow, built in this round).
- `../future-improve/voice-source-choice-proposal.md` (track 25) and `../future-improve/multi-language-voice-proposal.md` (track 24).
- The Narrator panel (`src/components/NarratorPanel.tsx`) and the fixed voice profile (`src/services/videoNarrationPrompt.ts`).

## Done when

A character with 2 or more sample clips gets a locked voice, a test line plays, every line of that character is recorded with it and sounds like the same speaker in every shot, and an autonomous run pauses with "needs you" when the automatic check fails.
