# 05 - Wizard, step 4: Script and shots

Redrawn 2026-11-27. Stored with the run. The beat guide comes from the chosen structure (10b), the dropdowns from
the app's shot presets (10d) and music styles (10d). Preset ids are never typed; the AI prompt lists exactly the
ids the app offers, so a removed preset cannot be written.

```
+--------------------------------------------------------------------------------------+
| Wizard: Why kites fly on Makar Sankranti                        AI: App model v      |
| [1 Brief]--[2 Research]--[3 Bible]--[4 Script+Shots]--[5 Check]--[6 Extras]          |
+---------------------+----------------------------------------------------------------+
| SCRIPT | SHOTS (14) | Shot 3 of 14        Chapter 1: The wind          8 s    [..]   |
|---------------------|                                                                |
|  1 Title card   8s  | Shot prompt                                                    |
|  2 Rooftop      8s  | [ Wide golden hour, rooftop, Pip lifts a kite, blue gem on   ] |
| >3 Kites rise   8s  | [ left lapel, red scarf ... ]                                  |
|  4 Narrator     8s  |                                                                |
|  5 ...              | Motion prompt   [ Slow push in, kite rises ]                   |
|                     | Camera [wide v]  Lens [35mm v]  Move [dolly-in v]              |
| BEATS (Festival)    | Shot type [wide v]  Lighting [golden v]   (from the app)       |
|  Hook         2/2   | Cast [Pip] [Narrator]            Voice [Narrator v]            |
|  What & when  2/2   | Narration  "Makar Sankranti par ..."          source [S2]      |
|  Story behind 4/3 ! | Sound   Music style [Soft flute v] cue [soft bamboo flute ]   |
|  Observed     3/3   |         SFX / ambience [ wind, crowd ]   Transition [cut v]    |
|  Meaning      2/2   | Leave out [no text, no logo]                                   |
|  Close        1/1   |                                                                |
+---------------------+----------------------------------------------------------------+
| Live count: 14 shots x 8 s = 112 s   (7.85 s real clip: exports about 1:50)          |
| Card shots follow the frame rules (10b): title after the hook, banner per chapter,   |
| end card last, locked camera, no movement.                              ok           |
+--------------------------------------------------------------------------------------+
|              [ Redo shot ]  [ Redo all ]  [ Show as text ]  [ Approve -> 5 Check ]   |
+--------------------------------------------------------------------------------------+
```

Script tab (the other half)

```
+--------------------------------------------------------------------------------------+
| SCRIPT view: the screenplay, scenes as the app will read them                        |
|  SCENE 1  EXT. ROOFTOP - SUNRISE                                                     |
|   Pip lifts a kite.            NARRATOR (V.O.): Makar Sankranti par ...              |
+--------------------------------------------------------------------------------------+
```

Notes
- "Beats 4/3 !" means the beat has 4 shots against a plan of 3, outside its share range (a warning, not an error).
- Dropdown lists are live from the app: a removed camera movement disappears here at the next build, and runs that
  still use it get a Replace prompt (10d).
- Music style fills the music cue text; you can still edit the text.
- Cards: cameraMovementPreset `none` and "Locked camera, no movement" in the motion prompt (GEN-011).
- "Redo shot" rewrites one shot and keeps the rest, then re-runs the live checks.
