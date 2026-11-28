# Script Generator, phase 2, sixth part: step 5, check and package (2026-11-28)

Branch `feat/script-generator-check`, on top of main (3.2.124). Not released, no version bump, no tag, not committed. Tracker row APP-147.

## What was built

| Part | Where |
|---|---|
| The five files of a run in the generator's names, the checker on all of them with each message put under its file, the importer's read-back (the app's own `parseProjectPackage` and `summarizeProjectPackage` on the five files), approve and reopen | `src/scriptgen/package.ts` |
| The Step 5 screen: the summary line, errors and warnings by file, what the importer reads, Download (one file or all), Approve the package | `src/workspaces/script-generator/CheckStep.tsx`, `WizardWorkspace.tsx` |

Step 5 opens once step 4 is approved. Reopening the shots, script, bible, research or brief reopens it.

## Unit-tested

- One new test in `shots.test.ts`: a fully written film makes five files, the checker finds no error on the whole package, the importer reads 8 shots in 4 scenes and the characters, the summary line, approve and reopen from step 4, and an error when a prompt is emptied. (The test fixture had to be completed with a logline, the Creative DNA values and a character description, which the whole-package check asks for.)

## Seen working live (browser pane, dev server)

Run "Two speakers" (128 s, 16 shots): Step 5 opens after approving the shots; the summary reads "16 shots in 4 scenes — 0 errors, 6 warnings"; the importer reads "Why Kites Fly, 16 shots in 4 scenes, 15 with narration, 2 characters, 1 places, 165 words of script, 4 chapters, 1 research sources"; Approve is enabled and step 5 shows a tick.

## Not checked

- Download and Download all in the desktop app (the browser pane starts a browser download).
- A real model; narrow windows.
- Writing the folder to disk and importing straight into the open project: the app has no file-writing call for this yet, so the files are downloaded and imported with the existing "Script package folder…" menu. A direct import is the next release.
