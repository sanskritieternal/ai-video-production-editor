# Title and chapter cards drawn by the app, not the image model

Status: Built and completed in 3.2.31 to 3.2.96 (APP-053); place text cards checked live.

Priority: Priority 2
Size: Medium.

## What was seen
Shots 12 and 18 came back with invented text ("FLAME & WATER STUDIO", "CHAPTER ONE"). In video the title faded or the camera moved on by the end of the clip. Six cards (shots 3, 6, 12, 18, 23, 32) had this risk.

## Idea
- Add a "text card" shot type: the image model makes only the background; the app draws your exact words as a typography layer.
- Hold the text for the whole clip, or render the card as a still held on the Timeline.
- A prompt-level fix is already made (the only text shown is exactly the quoted words); this is the permanent version.

## Done when
A title card shows exactly the words in the script, for the full length, in every render.
