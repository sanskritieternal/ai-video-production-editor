# 09 - Generator settings: AI route, import from D:, storage

Redrawn 2026-11-27. There is no "generator folder path" and no live reading of D: any more. The D: folder is
only a one-time source of existing content.

```
+--------------------------------------------------------------------------------------+
| Script Generator > Generator settings                                                |
+--------------------------------------------------------------------------------------+
| WHERE THE AI RUNS                                                                    |
|   (o) App model       Use the model chosen in the app          [ Gemini 3.1 Pro  v ] |
|   ( ) MCP agent       Claude Code does the steps. It calls tools the app offers      |
|                       (see below). The app shows progress and your approvals.        |
|                       Bridge: [ not reachable ]  [ Test connection ]                 |
|                                                                                      |
|   Use a cheaper model for:  [x] fixes  [x] redo one shot       Pro model for: bible  |
|                                                                                      |
| STORAGE                                                                              |
|   Runs and Library are saved in the app's data on this PC.                           |
|   [ Export everything ]   [ Export a run as folder ]   [x] Back up a run before      |
|                                                          "Redo all"                  |
|                                                                                      |
| IMPORT FROM THE OLD FOLDER (one time)                                                |
|   Folder  [ D:\AI Video Production Editor Script Generator Main Files ] [ Browse ]   |
|   Found: 27 niches, 22 structures, 100 base styles, 1 extra, 5 runs                  |
|   [x] Niches  [x] Structures  [x] Visual styles  [x] Extras  [ ] Runs (as finished)  |
|   Already edited in the app are skipped unless you tick "Overwrite".   [ Import ]    |
+--------------------------------------------------------------------------------------+
|                                                              [ Save settings ]       |
+--------------------------------------------------------------------------------------+
```

## The two AI routes in plain words

```
 APP MODEL                                MCP AGENT
 ---------                                ---------
 Wizard builds the prompt from the        Wizard hands a task to Claude Code:
 Library data (niche, structure,          "Do step 3 for run 06".
 styles, preset ids, extras).                    |
        |                                        v
        v                                 Claude Code calls the app's tools:
 App calls the selected model.            get_niche, get_structure, get_presets,
        |                                 get_run, save_step, run_check ...
        v                                        |
 Wizard saves the step, shows it.                v
        |                                 The app saves each step and shows it.
        v                                        |
 You approve / edit / redo.               You approve / edit / redo in the app.
```

- App model: works with any model the app supports, nothing else to install; one answer per step.
- MCP agent: better for research (it can browse) and for large fixes; needs the editor's MCP bridge running
  (it was not reachable when this was drawn). The agent never reads files for rules: it asks the app, so there
  is nothing to go out of date.
- Both routes save the same data, so you can switch route between steps.

Notes
- The tool names above are a sketch, not a final list. Tools to be added as an app change in phase 3.
- The import reads the old folder once. After that, edit in the app; the D: files are not read again.
