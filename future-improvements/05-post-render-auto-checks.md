# Automatic checks after each render

Status: Built and completed in 3.2.31 (APP-056); the frame check needs a Gemini key.

Priority: Priority 3
Size: Medium to large. Uses a vision model; costs credits.

## What was seen
All checking in this QA was done by eye: banner words, the Seeker's age, props, loud peaks, extra sound on silent shots.

## Idea
- Compare any quoted banner words with the text found in the frame; flag extra text.
- Flag a character who looks far from the stated age.
- Flag audio that peaks at 0 dB, and clips that have sound but no narration.
- Show the results as a small badge on each shot.

## Done when
Each frame and clip gets a pass or a flag with the reason, without opening it.
