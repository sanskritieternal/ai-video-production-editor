# 10d - Library, Shot presets (read from the app) and Music styles (new, editable)

Decided 2026-11-27:
- Camera, lens, camera movement, shot type and lighting lists come straight from the app's code
  (`src/data/shotPresetIds.ts`, which the shot editor, the importer and the agent tools already read).
  The page only shows them, plus what a change would affect. Changing a preset is a normal app change.
  `PRESET_IDS.md` on D: is no longer needed; a button exports a current copy for the Claude Code route.
- Music style is a new list. It is editable on this page. Each shot's Sound field gets a music style
  dropdown; choosing one writes its text into the music cue (still editable by hand). The wizard also suggests
  styles from the niche.
- When a preset is removed but runs or projects still use its id: the checker warns on those shots, and the
  page lists them with a Replace button. Nothing changes until you apply it.

```
+--------------------------------------------------------------------------------------+
| Script Generator > Library > Shot presets    Source: the app (live)   [Export ids .md]|
| [Camera] [Lens] [Camera movement] [Shot type] [Lighting] [Music style  NEW]          |
+----------------------+---------------------------------------------------------------+
| CAMERA MOVEMENT (16) | Zoom In                                                       |
|  none      No Move.  | Id      zoom-in           (what the shot files hold)          |
| >zoom-in   Zoom In   | Label   Zoom In                                               |
|  zoom-out  Zoom Out  | Adds to the prompt:  "slow zoom in"                           |
|  pan-left  Pan Left  | Used in runs: 04 Juno (3 shots), 02 Ekadashi (1 shot)         |
|  pan-right ...       | Status  Active                                                |
|  dolly-in  Dolly In  |                                                               |
|  orbit     Orbit     | The wizard shot editor offers exactly this list.              |
|  handheld  ...       | The AI prompt lists exactly these ids.                        |
|  camera-shake        | The checker accepts exactly these ids.                        |
+----------------------+---------------------------------------------------------------+
```

Example: you remove "Camera Shake" in the app

```
+--------------------------------------------------------------------------------------+
| ! Camera movement "camera-shake" no longer exists in the app.                        |
|   Used in 2 runs (04 Juno: shot 9, 05 Agni: shot 4, shot 11).                        |
|   Wizard dropdown: removed.   AI prompt: removed.   Checker: warns on those shots.   |
|   [ Replace with ... v ]  [ Apply to the 3 shots ]                                   |
+--------------------------------------------------------------------------------------+
```

Music style tab (the list does not exist in the app yet; the shot editor change comes first)

```
+----------------------+---------------------------------------------------------------+
| MUSIC STYLES    [ + ]| Soft flute                       [ Duplicate ] [ Delete ] [Save]|
|  Soft flute          | Id [ soft-flute ]   Group [ Indian traditional v ]            |
|  Epic orchestral     | Text added to the music cue  [ soft bamboo flute, slow,    ]  |
|  Lo-fi beat          |                              [ warm, no vocals            ]   |
|  ...                 | Suggested for niches [ Sanatan x ] [ Ayurveda x ] [ + ]       |
+----------------------+---------------------------------------------------------------+
```

On a shot (wizard step 4 and the app's shot editor)

```
|  Sound   Music style [ Soft flute v ]   Music cue [ soft bamboo flute, slow, warm ]   |
|          SFX / ambience [ wind, crowd ]                                              |
```

Notes
- Today a shot only has free-text `musicCue` and `sfxCue` (`src/types.ts`). A music style list, the dropdown
  and the importer reading it are app changes. Whether the shot also stores the style id, or only the filled-in
  text, is not decided.
- Export ids .md writes the same label-to-id tables that `PRESET_IDS.md` holds today, generated from the app's
  lists, so it cannot go out of date.
- The existing test (`shotPresetIds.test.ts`) keeps these lists equal to the editor's own; the wizard needs no
  second copy to test.
