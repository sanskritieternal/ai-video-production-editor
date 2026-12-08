# Per-clip audio switch and a loudness limiter

Status: Built and completed in 3.2.32 (APP-061).

Priority: Useful
Size: Small to medium.

## What was seen
The video model added ambience or speech on clips with no narration (6, 18, 32, 38), and about 15 clips peaked at 0 dB. A prompt line now asks for no speech or music, but there is no switch.

## Idea
- A per-clip "no added sound" toggle that also strips the audio track.
- A peak limiter or normalisation on export, using the Sound workspace's mastering.

## Done when
A silent shot has a silent track, and no clip clips on export.
