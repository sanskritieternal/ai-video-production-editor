# Music, sound-effect and transition fields on the shot card

Status: Built and completed in 3.2.31 (APP-052). Unit-tested; see the tracker row for what was seen live.

Priority: Priority 1 (small, safe first step)
Size: Step 1 small. Steps 2 and 3 medium; test on a real timeline.

## What was seen
Shots now keep `musicCue`, `sfxCue` and `plannedTransition` as notes (added in the 3.2.31 work), filled from section 16 of the shots file. The shot card in the Storyboard does not show or edit them, and nothing acts on them.

## Idea
- Show the three fields on each shot card and make them editable.
- Button "Build soundtrack from cues": one music track for the film and sound-effect clips per shot, using the generators the app already has (sound_generate_music, sound_generate_sfx). Needs a music provider key.
- Button "Apply planned transitions": set the cross fades on the Timeline from the planned transitions.

## Done when
The fields are visible and editable on the card. The two buttons produce clips and transitions on a real timeline, checked by hand.
