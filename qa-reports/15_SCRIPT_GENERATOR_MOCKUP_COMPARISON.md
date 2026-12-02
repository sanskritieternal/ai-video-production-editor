# Script Generator: the built pages against the 16 mockups (2026-12-02)

Mockups: `F:\ai-video-script-generator-page\mockups\script-generator\` (00 to 11). Built: main 3.2.161 (the Library arrives filled).

How it was checked: the dev server (`/studio.html`, Pro mode, an empty browser database so the built-in Library loaded) with one complete sample run (steps 1 to 6 approved, made from the test fixture), every page read as text and the Library and wizard seen in a screenshot. Not the packaged app. No real model was run. The mockups are pictures, so "differs" below means a part of the picture that is not on the built page.

## What matches

| Mockup | Built |
|---|---|
| 00 Sidebar group | Group "Script Generator" with Runs, Wizard, Library, Generator settings, between Project and Create |
| 01 New run | Topic, niche (27 choices now), approval mode, "Stop after each step" / "Run all" |
| 02 to 07 | Seven step tabs with ticks (the seventh, Import, was added later by decision); the form fields, the shot-count warning, research sources and facts, the bible, script then shots, checker errors and warnings, YouTube extras with calculated chapters; every step shows its file ("Show as text" is the inline file with Copy and Download) |
| 04, 05 | Preset dropdowns read from the app (camera 9, lens 19, movement 73, shot type 34, lighting 39) |
| 10a to 10e | Library tabs Niches, Structures, Visual styles, Shot presets, Extras; master and detail layout; niche rules (use when, must, never, research, bible); beats table with shares, chapters and card; frame rules; "also suggested for"; look line and keep-out; limits with a checked-on date; sections with rules |
| 09 | Generator settings: "In the Library now" counts, folder import, earlier imports |
| 11 | Runs keep their own copy of the rules (seen in the run data); the Library is the one place to change |

## What differs, by page

### Runs (01)
- Columns are Run, Niche, Planned, Where it is, Changed. The mockup has #, Name, Niche, Step reached, **Check (errors and warnings)** and **Imported**.
- No search, niche filter or state filter.
- No "Import from D:" button, and no right-click menu (open folder, duplicate, export as folder).
- The intro text still says the final check, the extras and the import "come in the next releases". They are built.

### Shell (00)
- The status bar line (Library counts, runs, AI route, queue) is not built.

### Wizard, all steps (02 to 07)
- The mockups use two or three columns (form with a "what the choices mean" panel; sources, facts and niche rules; sections, editor and niche bible rules; shot list, shot and beats panel). Steps 1 to 4 and step 6 are one long column; steps 5 and 6 have a side column (corrected 2026-12-02: the first version said every step was one column).
- The "AI: App model" selector is a line of text; the model is changed in the app's Settings.
- No "Redo shot", "Redo section" or "Redo all" per item; the built buttons are "Draft ... with AI" per chapter, part or step.

### Step 1, Brief (02)
- No panel that shows the niche's rules, the structure's beats and the look line beside the form.
- The shot-count warning is a sentence; the three buttons (drop the YouTube extra, use a 5-beat structure, keep as is) are not there.
- Look is a dropdown of the Library styles, but the variation choices (dusk, clear ...) are not offered.

### Step 2, Research (03)
- No niche research rules beside the sources.
- No "Search the web" button and no import of notes from the Research page.

### Step 3, Bible (04)
- The sections are tabs (World, Direction, Places, Characters, Props) without the "completeness 7 of 8" list or the niche bible rules beside each section.

### Step 4, Script and shots (05)
- No shot list on the left with a beats panel (shots against the plan); the plan appears as "2 of 1" in the chapter table.
- No live line "14 shots x 8 s = 112 s".
- No Music style dropdown (the mockup marks the list as later work).

### Step 5, Check and package (06)
- No [Fix] and [Fix all] buttons (the AI repairs one item and re-checks).
- No "What the checker looks at" list.
- No Package box ("things to set by hand": Scene Wall on, check the look picture) and no "Export as folder".
- Preset warnings still name the old file ("is not in PRESET_IDS.md"). The mockup checks the ids against the app's lists.

### Step 6, Extras (07)
- No left list of extras (only YouTube is built, shown as one form).
- "Save" does not attach the extra to the project: the project has no Publishing tab (10e).

### Step 7, Import (08)
- By decision on 2026-11-29 it merges into the open project. The mockup's "New project / Update project" choice, the "Scene Wall is on" check and the buttons after the import (Open Project work, Open Storyboard, Open Publishing, Back to Runs) are not built.

### Generator settings (09)
- No "Where the AI runs" section (App model or MCP agent, bridge test, cheaper model for fixes).
- No Storage section (Export everything, Export a run as folder, back up before "Redo all").
- The import has no tick boxes per kind, no "Runs (as finished)" and the folder is chosen with a button instead of a path box.
- Added beyond the mockup: "Check a project folder".

### Library (10a to 10e)
- Niches: no "Used by runs"; no "Import from D:" button on the tab (it is in Generator settings).
- Structures: no "Used as default by" list, no live checks (shares add to 100%, one "1+" beat); rows move with arrows (the mockup also drags).
- Visual styles: no variation options (time of day, weather, colour scheme, detail, framing) and no variation types page; no "Works well for / Fails for", "Suggested for niches", "Used by runs"; no Generate or Upload sample picture; no "Mine only" filter. Only 20 variations were read from the style file (it describes 900).
- Shot presets: no Music style tab, no "Used in runs" and no replace flow for a removed preset; "Copy all ids as text" instead of "Export ids .md"; no search.
- Extras: no "built in" checks list; the add-section dialog has no kind choice; no 90-day reminder wording (it shows "14 days ago").

## Order I would take them in

1. Runs page: Check and Imported columns, filters, the stale intro (small).
2. Step 5: Fix buttons, the checker list and the package box; the PRESET_IDS.md wording.
3. Step 1 side panel (niche rules, structure beats, look line) and the same panel idea for steps 2 and 3.
4. Generator settings: Storage (export everything, export a run as folder) and the AI route section.
5. Library: variation options for styles, "Used by runs", live checks for structures.
6. Publishing tab on the project and the extras list in step 6 (an app change).
7. Music styles (needs the shot editor change first, as the mockup says).
