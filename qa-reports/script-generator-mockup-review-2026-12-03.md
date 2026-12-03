# Script Generator: the 17 mockup files against the app (2026-12-03)

Mockups: `mockups/script-generator/` (README, 00 to 11, ten pages). Built: main at 3.2.184 (`c08afc5`), the Library arrives filled.

This is the review the owner asked for under APP-147 ("review, then build gaps"). It replaces the old comparison `15_SCRIPT_GENERATOR_MOCKUP_COMPARISON.md` (version 3.2.161), which is stale for most of the wizard and the Library.

## How it was done, and what was not seen

- Three read-only reviewers each compared a group of mockup files with the source (every claim cited with a file and line). I re-checked by hand the claims that decide what to build: `approvalMode` has no reader, `lookLineFor` ignores the 900 written lines, the check context is built from the live Library in six places, the wizard opens a run at step 4 at most, and the shipped preset lists. All of them held.
- The running app was looked at in the dev build (`/studio.html`, Pro mode, new run with the Sanatan niche): Runs page, New run form, step 1 with its Check and "What the choices mean" panels, the Library loaded with 27 niche choices. Steps 2 to 7 and the Library tabs were compared from the source, not screenshotted in this pass; the existing live reports 7 to 14 and the tracker rows APP-220 to 235 cover them.
- Nothing here was run in a packaged app. "Built" means found in the source.

## The three open questions of APP-147

### (a) Does a shot store the music style id? No, only the text.

- `ShotDraft.music` is a string (`src/scriptgen/types.ts:309`). It is written on the first shot of each scene (`shots.ts:199`) as `Sound — Music cue` of `5_Shots.md` (`shots.ts:218`) and read by the importer as `musicCue` (`projectPackage.ts:453`); the app's own shot has only `musicCue?: string` (`src/types.ts:1743`).
- The Music style dropdown of step 4 writes the style's words into the cue. The dropdown shows a style only when the text equals its words (`music.ts` `musicStyleOfCue`). Edit the words and it shows "Write my own". Renaming a style or changing its words later leaves old shots with the old words and no style.
- Decision to record: keep the text only. A stored id would need a new field in the app's shot, in the package format and in the importer, for a list that has no other reader. Nothing is lost by the text, because the words are what the music tools read.

### (b) How are the 900 style variations mapped? Fully, 100 x 9, and the Library shows them, but the brief did not use them (fixed under APP-243).

Run today over the real folder with the app's importer (`parseStyles`):

| Check | Result |
|---|---|
| Base styles read | 100 (VS-01 to VS-100) |
| Variation types read | 20 (Dawn Pastel, Golden Dusk, Moonlit Night, ...) |
| Written-out look lines | 900 (VS-101 to VS-1000), every one non-empty |
| Lines per base style | exactly 9 for all 100 styles |
| `variationIds` against the lines that were read | equal for all 100 styles |
| Use counts per type | the same as the "Used by" column of `STYLES_101_to_1000.md` (for example Dawn Pastel 73) |

So the mockup's guess (five option types) was wrong and the corrected design (20 types, nine offered per style) is exactly what the data holds. The two gaps found:

1. The Library page shows the written line for a style plus variation (`libraryUse.ts` `variationOptions`), but the brief writes the base line plus the variation's words (`brief.ts` `lookLineFor`, used by the wizard and by `briefAi.ts`). Only 36 of the 900 written lines equal base plus words, so the brief and the Library disagree for the other 864. Example, VS-01 plus Dawn Pastel: the Library shows "...fine ink outlines, patterned borders, pale dawn palette ..."; the brief got "...flat jewel colours, saffron, deep blue and gold, patterned borders, soft golden light, pale dawn palette ..." (the old saffron and gold words stay beside the new pale palette). APP-243.
2. A profile that was seeded before 3.2.175 keeps its styles without `variationLines` (`seed.ts` skips the snapshot once any import record exists), so the 900 lines never reach the owner's own Library. APP-243 adds a button that fills the missing lines without touching a style the user edited.

### (c) What the old Python checker covers that the TypeScript one does not

- Equality today: the working-tree `tools/check_project.py` and the TypeScript checker give the same errors and the same warnings on all six real projects (01 Makar, 02 Ekadashi, 03 Ayurveda, 04 Juno, 05 Agni with 6 errors, 06 Krishna Bhajan), compared as sets of lines.
- Rule by rule: the Python file has 163 places that write an error or a warning. For every one, the longest fixed piece of its text is present in the TypeScript checker; and the frozen comparison data (6 projects plus 834 breakages) produces a matching line for all but five of them. Those five: the helper `err` itself, three messages that have their own tests since they came later (lock states "needs the form 'lock = locked | flexible | scene-dependent | not applicable'", relationships "needs the form 'Name: kind (note)'" and "who is not a character of this bible"; `lockstates.test.ts`, `relationships.test.ts`), and one with no TypeScript twin on purpose: "Structures/<name>.md has no beats table the checker can read" (the app reads beats from the Library, where a structure cannot lack its table).
- Where the two disagree, not by a missing rule but by data:
  1. **Preset id lists.** The Python file on the generator's main branch has 11 lenses, 50 camera movements and 20 shot types; the app has 19, 73 and 34 (cameras 9 and lighting 39 are equal). The TypeScript checker reads the app's lists, so a project that uses `20mm` or `orbit-clockwise` passes it and gets a warning from Python. The sync exists as the local generator commit `00b3594` on branch `gen-042-new-ids` (GEN-042), not merged, and the generator's working tree holds uncommitted edits besides. Left alone here; recorded.
  2. **Niche and structure source.** Python reads `Niches/*.md` and `Structures/<name>.md` of the folder; the TypeScript checker reads the live Library, and does so even for an approved run whose structure was frozen at brief approval (APP-242, a bug).
  3. **Extra limits.** Both hard-code the YouTube limits; the Library's Extras tab shows editable limits that no check reads (APP-247).
  4. The Python file prints at most 60 errors and 40 warnings; the app shows all.
- Conclusion: nothing in the Python checker is missing from the TypeScript one. The Python checker may be retired as the mockup decided, once the folder's own `check_project.py` (still used by the generator's agent rules, `CLAUDE.md`) is kept as a reference. APP-239 item 1 extends both with the same film look rules.

## What matches (no gap)

00: group between Project and Create with Runs, Wizard, Library, Generator settings; seven step tabs (Import added by decision). 01: topic, niche, approval, Start; search, niche and state filters, Check and Imported columns, Duplicate. 02 to 07: forms and file views for every step; "What the choices mean" and beats panels; sources must be opened and ticked; bible in five parts with the app's fields; script then shots; preset dropdowns read from the app (9, 19, 73, 34, 39); Fix and Fix all; "What the checker looks at"; Package box and Export as folder; YouTube extras with calculated chapters; Publishing view in the project. 08: Update or create new project, Scene Wall status, buttons after the import. 09: AI route (App model or MCP agent), bridge test, Export everything, Import a backup, Export a run, backup before Redo all, folder import. 10a to 10e: Niches, Structures with live checks and Used by, Visual styles with 20 types, written lines and pictures, Shot presets with Replace, Music styles, Extras with limits and built-in checks. 11: runs keep a frozen copy of niche, structure and style (see APP-242 for what does not follow it).

## Gaps by mockup file

Severity: high = breaks a decision of the owner or gives a wrong result; medium = visible missing part; low = wording or looks. "Row" is the tracker row that covers it; `none` rows got a new one (APP-242 to APP-253).

### 00 Sidebar and shell

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| Status bar: Library counts, runs (drafts, imported), AI route, queue | not built; the counts are only on Generator settings | missing | medium | APP-245 |
| One `SCRIPT_GENERATOR` id and file | four `SCRIPT_GEN_*` ids | structure only, no user effect | none | none |
| Library item description lists music styles; Generator settings description mentions the AI route | descriptions omit both | wording | low | APP-245 |

### 01 Runs

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| "Run all, no stops" | stored in the run (`brief.ts:184`) and read by nothing: every step still waits for you | the control promises what it does not do | high | APP-244 (control made honest); the build needs the owner (the sources tick conflicts with "no stops") |
| Row click opens the Wizard at the step reached | the wizard opens at step 4 at most (`WizardWorkspace.tsx:52`), so a run at Check, Extras or Import opens at step 4 | wrong step | medium | APP-244 |
| Niche column shows the name | shows the id (`Nature_Earth_Environment`) | wording | low | APP-244 |
| "#" column, "waiting for approval" state, "Yes (v3)" | list sorted by change, no number; draft shown as "Brief (draft)"; "Yes, in <project>" | cosmetic | low | none |
| [Import from D:], right-click menu, "open folder" | not built (row buttons Open, Duplicate, Delete instead; runs are no longer folders, the mockup contradicts itself) | left out by APP-220 | low | APP-251 |
| New run as a dialog with [x], "Start brief" | inline card, "Start the brief" | form | low | none |

### 02 Step 1, Brief

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| Look picker with variation list | style select plus ONE variation select; the line written is base plus words | see (b) | high | APP-243 |
| Run keeps a copy "as it was when it started" | the copy follows the Library until "Approve the brief", then freezes (`brief.ts:207`); the checker ignores it | see APP-242 | high | APP-242 |
| Extras checkboxes driven by the Library | select `none, youtube`, fixed | a new extra can never be asked for | medium | APP-247 |
| Shot-count warning with three buttons | side card; buttons Drop the YouTube extra, Use a shorter structure, Raise the length (no "Keep as is") | third button differs | low | none |
| "AI: App model v" selector | a line of text; the model is changed in Settings | no per-page choice | low | none |
| Aspect as radios, "Show as text" as a button, grey "(default)" | select with 4:5 added, always-visible file card, italic | cosmetic | low | none |

### 03 Step 2, Research

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| Search the web (greyed with a reason when the route cannot browse) | not built | missing | medium | APP-250 |
| Import notes from the app's Research page | not built | missing | medium | APP-250 |
| Disputed points each with its own source | one text line each | weaker | low | APP-250 |
| Fact without source flagged inline `[!]` | listed in the Check card | place | low | none |

### 04 Step 3, Bible

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| Sections with "ok" marks and "Completeness 7 of 8 done" | five tabs, counts only; Chapters and Sources are made from script and research, not editable | missing marks and list | medium | APP-249 |
| Checks while editing: voice gender, one age, colour drift | one Check card; voice and age checks exist; the colour-drift check does not exist | missing | medium | APP-249 |
| Niche bible rules beside each section | one card of all bible rules on every tab | not per section | low | none |
| Redo section | per-part drafts (world and direction, places, characters, props); no per-character redo | coarser | low | APP-249 |
| New app bible field appears by itself | `bibleFields.ts` is a copy | the mockup itself says "to be confirmed" | low | none |
| Look: film look keys | none (APP-239 item 1 adds them) | missing | medium | APP-239 |

### 05 Step 4, Script and shots

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| SCRIPT / SHOTS tabs, left shot list, one shot editor "Shot 3 of 14" | shots are cards in one column under the script, no list, no count | layout | medium | APP-248 |
| Live count "14 shots x 8 s = 112 s (7.85 s real clip)" | "N of M narrated shots"; no seconds total | missing | medium | APP-248 |
| Redo shot, Redo all | only "Draft these shots with AI" per chapter | missing | medium | APP-248 |
| Cast chips and Voice per shot, "Leave out" field | cast is the scene's "In frame"; voice read-only; no leave-out field | missing | medium | APP-248 |
| Music style once per shot | once per scene, on its first shot | by design of the importer | low | none |
| Script tab as a screenplay | editable scene cards plus a `4_Script.txt` card | no screenplay view | low | none |
| Music styles suggested from the niche | `musicForNiche` exists, the dropdown lists all styles flat | not wired | low | APP-252 |

### 06 Step 5, Check and package

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| [Fix] on the three drawn warnings (locks not repeated, card moves, no source) | Fix exists for five other kinds | drawn examples uncovered | medium | APP-221 (open part) |
| The checker "reads the run's own copy" of structure and niche | reads the live Library (six places) | an edit or delete in the Library changes an approved run's check and the Runs-list column | high | APP-242 |
| Extras: "each extra's limits" | hard-coded in `checker/youtube.ts` | editing a limit changes nothing | high | APP-247 |
| Re-run check, Open report | the check is live; no report | low | low | none |
| Preset wording of the old file ("PRESET_IDS.md", "not a file in Structures/") | rewritten only in step 5's Check card; raw in steps 3, 4 and 6 | wording | low | APP-221 (wording part) |

### 07 Step 6, Extras

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| Left list of extras, each defined in the Library | one YouTube row with a status chip; fixed form | no builder | medium | APP-225 / APP-247 |
| Only shown when YouTube is on | tab always opens after step 5 | low | low | none |
| "Make picture later in Images" button | prompt is stored, no button | low | low | none |

### 08 Import

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| "Sound notes 9 cues, 15 SFX, 3 transitions", "Moodboard notes 14" | the preview does not count them although the import applies them (`projectPackage.ts:453,690`) | missing | medium | APP-253 |
| "Scene Wall must be on" as a gate | status line only, never blocks | decided as status | low | APP-225 |
| Cancel and auto-open after import | one button; the project is not auto-opened | low | low | none |

### 09 Generator settings

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| Choose the model on this page; "cheaper model for fixes and redo one shot; Pro for bible" | only "Now: provider, model" and "Test the model" | missing | medium | APP-223 |
| Tick boxes per kind (Niches, Structures, Visual styles, Extras, Runs as finished), "Found: ... 5 runs" | always imports all four kinds; no runs | missing | medium | APP-251 |
| Import the five old runs once | the importer reads Niches, Structures, Visual_Styles and Extras only (`folderImport.ts:59`); an old run cannot reach the Runs list | missing | high for the mockup, low for the owner (the five films are already projects) | APP-251 (needs you) |
| Path box with Browse | button only | low | low | none |
| Two routes: the app starts "Do step 3 for run 06" in the agent | no hand-off; the user asks the agent to call `script_generator_get_run` | medium | medium | APP-234 note |
| The user approves in the app | `approve_step` lets the agent approve (held back only by wording) | not enforced | medium | APP-234 |

### 10a Niches

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| [Import from D:] on the tab; "+ add rule"; bible rules per section | import only in Settings; one text box per section; bible rules as one box | form | low | APP-252 |
| Import asks before overwriting an edited niche | edited items are skipped unless "Overwrite" is ticked | form | low | none |
| "27 niches" | 26 (the 27th file in the folder is a how-to page) | none | none | none |

### 10b Structures

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| Live checks "enforce" (one `1+` beat) | the checks show but Save is never blocked; only the importer warns | not enforced | medium | APP-252 |
| "Also suggested for" chips | one text box labelled "niche names" that holds niche ids; a display name never links | wrong label, no picker | medium | APP-252 |
| Frame rules: wording and "one card = N shots" editable | only `minSeconds` is read by anything; wording and shots per card are stored and ignored | editable but inert | medium | APP-252 |
| Checker judges by the run's own structure | live Library | see APP-242 | high | APP-242 |
| Drag to reorder | arrows only | low | low | none |

### 10c Visual styles

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| "One list. The Look page and the wizard read the same list" | the wizard reads the Library; the Look page, the pickers and the project agent read `STYLE_PRESETS` (`styleData.ts`); two lists, two shapes; the run's style reaches a project only as free text | decision not built | high | APP-246 |
| Result preview = what the brief gets | preview shows the written line; brief used base plus words | see (b) | high | APP-243 |
| "Keep out of the picture" | edited but empty in all 100 seeded styles and read by no prompt | inert | medium | APP-246 |
| Group dropdown, Mine only, Duplicate, "Offered by" column | group text box, no filter, no Duplicate; the column prints the variation's own id | low | low | APP-252 |
| Sample pictures, variation types, used by runs | built | none | none | APP-224 |

### 10d Shot presets and music

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| "Used in runs: 04 Juno (3 shots)" per preset | only for ids the app lacks | missing | medium | APP-252 |
| Removal banner with "Apply to the 3 shots" | alias table; runs unchanged; checker warns on four fields and errors on movement | inconsistent level, no apply | medium | APP-224 |
| Music dropdown in the app's own shot editor | not built; nothing outside the wizard reads the music store | missing | medium | APP-252 |
| "Export ids .md" | "Copy all ids as text" | low | low | none |

### 10e Extras

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| Limits as numbers, "Limits above ... automatic" | free-text rows; checker hard-coded | broken decision | high | APP-247 |
| Sections builder with kind, limit, checks; Add-section dialog; step 6 built from the sections | name and rules text only; step 6 is a fixed YouTube form | builder missing | high | APP-247 |
| Publishing tab: run link, made date, check count, Open and Redo buttons | read-only view with Copy and Edit in Marketing | partial | medium | APP-225 |
| Checked-on date resets when a limit is changed | typed by hand | low | low | APP-247 |

### 11 How changes flow

| Drawn | Built | Difference | Sev | Row |
|---|---|---|---|---|
| A: a new style or variation type shows on the Look page | wizard only | see 10c | high | APP-246 |
| A: a new or edited extra reaches step 6 and the checker | neither | see 10e | high | APP-247 |
| A: a platform limit is used at once | not used | see 10e | high | APP-247 |
| C: runs keep their copy, Library edits do not change old runs | true for the brief, bible and script; false for the check and the Runs column | see APP-242 | high | APP-242 |
| B: removing a preset leaves a Replace | built as an alias | as 10d | low | APP-224 |

## Contradictions inside the tracker and code (corrected in the rows)

1. APP-147 still listed three questions as open and said the checker, the MCP route and the import were not built; all three questions are answered above and the rest is built.
2. APP-221, APP-223 and APP-225 are Pending but most of what their titles list is built (Fix, the checker list, Package box, AI route with a selectable MCP agent, Publishing tab, step 7 choice); their remaining parts are the cheaper-model choices (APP-223) and repairs for the three drawn warnings (APP-221). Left for the session that owns those rows.
3. APP-218 and APP-224 text still says the Library has no Music styles tab; it has.
4. `WizardWorkspace.tsx:231` says "Comes in a later release" for steps 3 to 7; all are built (APP-244).
5. Dead code: `publishing.ts` `importTarget` is used only by a test; the wizard uses `importTarget.ts`.

## New tracker rows from this review

| Row | What | Built in this round |
|---|---|---|
| APP-242 | A run's check reads the live Library, not the run's frozen copy | built and merged (PR 236) |
| APP-243 | The brief's look line ignores the 900 written lines; an old Library lacks them | built and merged (PR 236) |
| APP-244 | Wizard opens at step 4 at most; stale tooltip; niche ids in Runs; "Run all" does nothing | built and merged (PR 236) except "Run all" itself, which needs the owner (the control is shown disabled) |
| APP-245 | Status line of the group | built afterwards (branch feat/script-generator-status-line-245) |
| APP-246 | One style list for the Look page and the Library; "Keep out" unread | decision needed |
| APP-247 | Extras: the checker ignores the Library limits; no builder behind step 6 | built afterwards (branches feat/script-generator-extras-builder-247 and feat/script-generator-extras-builder-247b); the project's Publishing tab for these extras is APP-263 (built afterwards, branch feat/script-generator-extras-publishing-263) |
| APP-248 | Step 4: shot list, live seconds count, Redo shot and Redo all, cast, leave-out | pending |
| APP-249 | Step 3: completeness list, colour-drift check, per-section redo | pending |
| APP-250 | Step 2: Search the web, import notes from the Research page | pending |
| APP-251 | Import: tick boxes per kind, runs as finished, Runs page "Import from D:" | decision needed |
| APP-252 | Library: small gaps (chips with names, inert frame rule fields, unenforced live checks, Used in runs on presets, music in the app shot editor, Duplicate) | pending |
| APP-253 | Step 7 preview does not count sound notes and moodboard notes | pending |

The session that owns APP-221, 223, 224, 225 and 230 was not touched.

## Result of the build round (2026-12-03)

PR 235 (this report and the rows), PR 236 (APP-242, 243, 244: a run is checked by its own copy, the written look lines, the wizard opens on the step reached), PR 238 (APP-239 item 1, the film look section). Built afterwards: APP-245 (the status line, branch feat/script-generator-status-line-245, `qa-reports/script-generator-status-line-2026-12-03.jpg`). Not built: the rows that need a decision (APP-246, 247, 251) or are larger (APP-248, 249, 250, 252, 253), and the parts of APP-221, 223, 224, 225, 230 that another session owns.
