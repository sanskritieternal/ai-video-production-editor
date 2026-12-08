# One narrator voice across every clip

Status: Open, blocked (key): built but waiting on a valid ElevenLabs key for the live check (APP-054, O-30).

Priority: Priority 2
Size: Medium. Needs a provider key and about 2 hours of re-rendering for this project.

## What was seen
With "Video model speaks" each clip is generated alone, so the voice changed from S03-03 on. The prompt now carries a fixed voice profile, which narrows the change but cannot remove it. No text-to-speech provider was connected (Gemini and ElevenLabs both off).

## Idea
- Connect one TTS provider and switch the project to Recorded voiceover: one voice for all narrated lines, clips filmed silent.
- Show a warning on the Filming page when "Video model speaks" is chosen for more than a few clips: the voice can differ from clip to clip.
- Try passing the first clip's voice as a reference where a video model supports an audio reference.

## Done when
All 31 narrated lines are in one voice, and a listener hears no change between clips.
