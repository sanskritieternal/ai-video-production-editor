# Script Generator, phase 2, eighth part: step 7, import into the open project (2026-11-29)

Branch `feat/script-generator-import` (from main 3.2.128 plus PR #106). Released as 3.2.132 (version bumped, packaged and tagged v3.2.132 locally; first numbered 3.2.130, which the Reel Maker branch had already taken). Tracker row APP-147.

## What was built

| Part | Where |
|---|---|
| The record a run keeps of its import (when, which project, shots, scenes, references, words of script) | `types.ts` (`ProjectImport`, `Run.projectImport`) |
| The preview (the package read the way the folder import reads it, set against the open project), the import itself (the app's own `applyProjectPackage`, merge by shot number and name), approve and reopen of step 7 | `importStep.ts` |
| The open project as the wizard sees it: its name, the four parts an import changes, and a way to write them back (and a save right away) | `projectLink.ts`, `App.tsx` |
| The Step 7 screen: what it will do, what it replaces, a confirmation when the project already has content, Import, Reopen | `ImportStep.tsx`, `WizardWorkspace.tsx` |
| Runs list says "Package approved, import next" / "Imported into a project" | `RunsWorkspace.tsx` |

Step 7 opens once the package (step 5) is approved; the extras (step 6) are optional. Nothing is written to disk: the files come straight from the run. Reopening step 5 or 6 (or any earlier step) takes the step 7 approval back; the project keeps what was imported, and a second import merges into it.

Decided with you on 2026-11-29: a new step 7, and merge (ask before replacing) rather than a choice of a new project.

## Unit-tested (`shots.test.ts`, 6 new tests)

The preview on an empty project (all shots new, nothing replaced, the YouTube details read); the import writing shots, references, script and title into the state; a second import merging by shot number and name (nothing doubles, the preview says 0 new and all updated); a project with another title and script being told what is replaced; approve, reopen and the earlier reopens taking step 7 back; refusing a run whose package is not approved.

## Seen working live (browser pane, dev server, Pro mode)

A run with steps 1 to 6 approved (made from the test fixture and put into the browser database): the sidebar group Script Generator shows in Pro mode, step 7 opens, the preview says "9 shots in 4 scenes (9 new), 2 characters, 2 places, 1 props, 4 chapters, YouTube publish details" for the empty project. Import: the toast says 9 shots and 5 references, step 7 gets a tick and the run keeps the record; the project header takes the title "Why Kites Fly"; the Project work page shows Production 0/9 and the Storyboard lists S01-01 to S04-02; Concept & Casting lists the characters with "4 references". Reopen: the preview now says "0 new, 9 updated" and Import asks "already has content" first; Cancel changes nothing.

## Not checked

The packaged app (nothing started from a build); a real model for the earlier steps; a project with pictures already made (the merge keeps them by the importer's rules, which the folder import's tests cover, but I did not look at one); a project with a saved folder; narrow windows; the second project "start a new project" option (not built, as decided).

## Full test run

`npm test` (2026-11-29, after merging main 3.2.129, on a disk with free space): 2625 tests, 2622 pass, 2 fail. The two failures are the ones in GEN-040 (they read the real generator folder on D: and fail the same way on main). Typecheck for the build clean.
