# Script Generator, phase 3: the checker in TypeScript (2026-11-27)

Branch `feat/script-generator-library`, on top of phase 1. Not released, no version bump, no tag. Tracker row APP-147.
The Python checker (`tools/check_project.py`, 990 lines, in the generator folder) was read in full, run on real projects and used as the
reference. It is not changed or deleted; the app no longer needs it.

## What was built

| Part | Where |
|---|---|
| The checker: brief, research, bible, shots, planned length, chapters, script; the app-QA warnings; structure and frame; the YouTube extra | `src/scriptgen/checker/` (`core.ts`, `appQa.ts`, `structure.ts`, `youtube.ts`, `text.ts`) |
| Helpers that make JavaScript behave like the Python (word boundaries on Devanagari, `:g` and `:.0f` number formatting, `splitlines`, `float()`) | `src/scriptgen/checker/py.ts` |
| Library link: niches and structures come from the Library, the preset lists from the app (`shotPresetIds.ts`), the frame length from the frame rules | `src/scriptgen/checker/index.ts` (`contextFromLibrary`) |
| "Check a project folder" on Generator settings (reads a folder, shows errors and warnings) | `src/workspaces/script-generator/CheckFolderCard.tsx`, `readProjectFolder` in `folderImport.ts` |

## How it was proved equal to the Python

1. The seven real projects in the generator folder (five films and the two test projects `_chapter_test` and `_frame_preview`) were run through
   the Python once and the complete output frozen (`frozen/python-output.json`; the tool's own print cap hides most of it).
2. 819 deliberate breakages of two real projects (Juno, with a structure, cards, narrator voice and the YouTube extra; Makar Sankranti) were
   generated: every shot field deleted, emptied and set to a placeholder; about sixty wrong values; every bible section removed; character,
   prop, source and chapter faults; card and structure faults with all 21 structures; every YouTube section and limit. The Python was run on
   each and what it added or removed compared with the unbroken project was frozen (`frozen/mutations.json`, with the two project copies in
   `fixtures/`).
3. Python's own line coverage over those 819 runs plus the seven projects: every statement of `check_project.py` ran except the
   "a project file is missing" branch and the "structure file has no beats table" branch. Both are tested directly in TypeScript.
4. The TypeScript checker gives the same lines in all of them (errors, warnings, shot and scene counts).
5. The comparison can fail: one character was changed in one message on purpose, and 4 of the 819 breakages reported a difference.

## Result

| Test | Result |
|---|---|
| 7 real projects, same errors and warnings as the frozen Python (including 188 errors in `_chapter_test`, 37 warnings in `_frame_preview`) | All 7 equal |
| The two unbroken fixture projects | Equal |
| 819 breakages | All equal; on 2 the Python itself crashes (see below) and the port does not |
| Python-style regex, number formatting, line splitting | Tested |
| `tsc -p tsconfig.build.json` | Clean |
| 32 tests in the four checker and Library test files | 32 pass |
| Full `npm test` | See the end of this file |

## Seen working live (browser pane, dev server of the worktree)

The desktop folder bridge was replaced by a small stand-in that serves two project folders, with the Library already holding the imported
structures. On Generator settings, "Check a project folder":

| Folder | Result in the page | Same as Python |
|---|---|---|
| Juno (15 shots) | 15 shots in 9 scenes, 0 errors, 1 warning (beat "Attempts" 20% against 30–38%) | Yes |
| `_chapter_test` (75 shots) | 75 shots in 75 scenes, 188 errors, 21 warnings, first error the same | Yes |

## Not the same as the Python, on purpose or by limit

- **Python crashes, the port does not.** With a YouTube sheet present and no "## 14. Research sources" in the bible, `check_project.py` stops with a
  TypeError (`re.findall` on `None`). The port treats the section as empty. Not reported as an error because the bible check already reports the missing section.
- **Order of some lines.** Some Python loops walk a set, whose order changes from run to run, so the tests compare the same lines, not their order.
- **YouTube limits are the Python's numbers** (100, 5,000, 500, 60 and so on), written in `youtube.ts`. They are not yet read from the Library's extra
  definition; that comes with the extras step.
- **Structure shares** come from the Library's saved beats. For all 21 real structures that equals what the Python parsed.
- **A file with a byte-order mark**, Python `float()` forms such as `1_0`, `inf`, and slices that cut an emoji in half were not reproduced and not tested.

## Not checked

- The real desktop folder bridge (`selectFolder`, `listDir`, `readFile`) was not run; the page was driven through the stand-in.
- No packaged app. Nothing in the wizard uses the checker yet (the wizard is a later step).

## Full test run

`npm test` (2026-11-27): 2253 tests, 2252 pass, 0 fail, 1 skipped (not a new test). The first full run failed once: the existing source check in
`appDialogs.test.ts` (no native `prompt(`) matched the words "shot prompt(s)" in a warning message. The message text is unchanged; one word is
now written as a template value so the check does not read it as a call.
