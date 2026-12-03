# Film look in the Script Generator's production bible: optional section 9a (APP-239 item 1), 2026-12-03

Branch `feat/film-look-generator-239`, built and checked in a source build (not a packaged app). The generator folder is `D:\AI Video Production Editor Script Generator Main Files` (own git repo, no remote).

## What was built

**The format (decided by the owner: an optional section, no section number shifts).** In the generator's own numbering the project-wide look is section 9 (the app's format document calls the same part section 6, so "6a"). The new part is therefore `### 9a. Film look (optional)`, a fenced block of the seven keys right after the section 9 block:

```
filmLook: Amber
filmLookSecondary:
filmLookSecondaryShare:
filmLookLayers: Mist; Light Leak
filmLookIntensity: 60
filmLookLocked: no
filmLookSceneAdapt: no
```

It is written only when the brief asks for a film look (new optional brief line `filmLook:` after `visualStyle:`); otherwise there is no 9a at all and nothing is reported. On a shot, an optional `filmLookOverride:` line (`off | flashback`, `strength 90 | night`).

**Generator folder (two local commits, nothing pushed):** `34dfccd` commits the earlier uncommitted state of 2026-11-28 to 11-30 (lock separators, lock states, relationships, preset tables; the files were modified but never committed), `48cf14d` is the film look work: `PRODUCTION_BIBLE_REFERENCE.md` (9a and the shot key), `PRODUCTION_BIBLE_WORKBOOK.md`, `PRODUCTION_BIBLE_EXAMPLE.md`, `PRESET_IDS.md` (new "Film looks" tables: 79 looks, generated from the app's library), `workflow/1_Brief.md`, `3_Bible.md`, `4_Script_and_Shots.md`, `5_Check_and_Package.md`, `PUSH_RULES.md`, `CLAUDE.md` (rule 12), `TEST_CHECKLIST.md` (part F, tests F1 to F8, results left empty), `CHANGELOG.md`, and `tools/check_project.py`. Backups of every changed file: `_backup_2026-12-03/*.before_film_look.*` (git-ignored, as the folder's other backups).

**Checkers (Python and TypeScript equal):** every finding is a warning, prefixed `3_Production_Bible.md §9a: ` and worded as the app's importer words it: a name that is not a complete look (`filmLook`, `filmLookSecondary`), a secondary without a primary, a layer that is not a layer look, an intensity that is not a number 0 to 100, a share outside 10 to 50 or without a secondary, a lock or scene value that is not yes or no, and a shot's `filmLookOverride` the importer does not understand. A blank value or `none / n/a / nil / null / -` is absent. `filmLookOverride` is now a known shot field. The TypeScript checker calls the importer's own reader (`src/services/filmLookPackage.ts`), so the two cannot disagree; the Python file holds a copy of the 79 names (`FILM_LOOKS`).

**The app:** the importer reads the film look keys from every fenced block of section 9 (a filled key of a later block wins, a blank one keeps the earlier value); the wizard has an optional Film look line in the brief, the seven keys in the bible step, writes the 9a block only when a key is filled, the AI draft of the world and direction fills the keys from the brief's wish using only the app's names (a draft with any unknown name or number out of range is left out whole and said so), and each shot has an optional film look field. `docs/PRODUCTION_BIBLE_FORMAT.md` says the generator now writes these keys.

## What was checked

| Check | Result |
|---|---|
| Python against TypeScript checker, 52 frozen cases (`checker/filmLookCases.ts`, answers made by running `check_project.py`: `checker/filmLookFreeze.mts` to `frozen/filmlook.json`) | equal on all 52 (valid, by id, any case, blank, placeholders, every wrong name and number, JavaScript-style numbers such as `1e2`, `0x10`, `1_0`, first-block and later-block keys, shot override forms) |
| The Python copy of the film look names against the app's library | equal, in the app's order (test, runs when the generator folder is there) |
| Python and TypeScript on the six real projects | equal, no regression (errors and warnings as sets) |
| Importer reads the 9a block, blank block, later-block-wins, wrong names reported | unit tests in `projectPackage.test.ts` |
| Wizard text: no 9a without a key, 9a between sections 9 and 10, brief line, AI prompt only when the brief asks, AI answer accepted or refused as a whole | `scriptgen/filmlookWizard.test.ts` (7 tests) |
| Scriptgen, checker, importer and MCP tests | 311 pass; `tsc -p tsconfig.build.json --noEmit` clean |

### Live run with a real model (source build in an isolated editor, own profile and connection file, no paid key)

The editor was started from this branch's build with the text route set to the Codex agent (`pipeline_text_provider_v2 = codex-agent`), the real Codex CLI 0.167.0 answering. Run "Why kites fly on Makar Sankranti", niche Sanatan, structure Question_Answer, 64 s, 8 shots:

1. Brief: the real model filled 13 fields in 18 s; the film look line was typed by hand: `warm Amber with a little mist and a light leak, strength 60`. Approved.
2. Research (real model, 43 s): 3 sources, one with a link; I ticked "I opened it" on that source without opening the page (same as the earlier real-model QA), because the aim here is the film look. Approved.
3. Bible (real model): the world and direction draft (35 s) turned the wish into exactly `filmLook: Amber`, `filmLookLayers: Mist; Light Leak`, `filmLookIntensity: 60`, `filmLookLocked: no`, `filmLookSceneAdapt: no`; places, characters, props drafted (18, 22, 12 s). Approved.
4. Script (chapter plan and five chapters) and shots (five chapters) by the real model; two over-long prompts were repaired with the "AI Fix" link (real model). Approved. Step 5: 8 shots in 8 scenes, 0 errors, 3 warnings (none about the film look). Package approved.
5. The five files (made by the app's own package code from the stored run; the page's bible card was identical to the file, 15,038 characters) carry the `### 9a. Film look (optional)` block exactly as above. `5_Shots.md` has no `filmLookOverride` (the model was not asked for one).
6. `python tools/check_project.py` on the folder: 8 shots in 8 scenes, 0 errors, 4 warnings, none about the film look. The TypeScript checker: 0 errors, 3 warnings, none about the film look (see the one difference below).
7. In the isolated editor: `project_import_package` preview (no apply): `filmLook: "Amber + Mist + Light Leak (Balanced)"`, `warnings: []`. Then `apply: true`: 8 shots, 8 new references. `project_get_film_look`: `{primaryId: amber, layerIds: [atmosphere-mist, optical-light-leak], intensity: 60}`, description "Amber + Mist + Light Leak (Balanced)", with the prompt text. The project's Film look panel (Script phase, Story Bible, Film look tab) shows Primary Amber, Layers Mist and Light Leak, Strength 60% Balanced (`film-look-9a-live-panel-2026-12-03.png`).

One difference seen live between the two checkers, not a film look rule: Python warned `S03-01: shotTypePresetId 'insert' is not in PRESET_IDS.md` and the TypeScript checker did not. `insert` is a shot type of the app (34 of them) that the generator's main branch does not list (its Python file has 20). This is the older sync GEN-042 (local branch `gen-042-new-ids`, commit `00b3594`, not merged): Python main also has 11 lenses and 50 movements against the app's 19 and 73. Left alone here; it is the one place where the two checkers still disagree.

## Not checked

- A packaged app (source build only), the native folder picker of "Export as folder" (the files were made with the app's package function), the YouTube extras step.
- A model writing `filmLookOverride` (the AI does not write it; the field and the importer's reading are unit-tested, the field was not typed into in the live run).
- A project whose film look is locked in the app (the importer's rule is older and has its own test; not repeated live).
- Whether the picture of a film look made by a model looks right: not part of this item (APP-150 checked it).

## Needs you

- The name: I used `9a` because the generator's look section is section 9. If you wanted the text "6a" in the files, say so (it is a heading only; nothing reads it).
- The generator folder holds untracked files (Mockups, Other Docs, Projects 05 and 06, Song_Bhajan) and a branch `gen-042-new-ids` that is not merged; I did not touch them.
