# Script Generator page: ASCII mockups

Pictures only. No app code has been written. Read them in order, then say what to change.

Decided with you (2026-11-27):

| Question | Answer |
|---|---|
| Scope | All five phases: the full wizard (brief, research, bible, script and shots, check) plus the optional extras step and the import |
| Where the AI runs | The app's own model selection by default; an MCP route (an outside agent such as Claude Code drives the steps) as the second choice. See page 09 |
| Where the data comes from | CHANGED 2026-11-27: no markdown files. Niches (then structures, styles, extras) are managed inside the app with forms, saved in the app's data on this PC. The 27 niches and 22 structures on D: are imported once, then the app owns them. Every page below has now been redrawn for this |
| Sidebar | Its own group, "Script Generator" |

## Pages

| File | Page |
|---|---|
| [00_Sidebar_And_Shell.md](00_Sidebar_And_Shell.md) | The new sidebar group and the shell around every page |
| [01_Runs_Home.md](01_Runs_Home.md) | List of generator runs, start a new one |
| [02_Step1_Brief.md](02_Step1_Brief.md) | Step 1, brief form |
| [03_Step2_Research.md](03_Step2_Research.md) | Step 2, research and sources |
| [04_Step3_Bible.md](04_Step3_Bible.md) | Step 3, production bible |
| [05_Step4_Script_And_Shots.md](05_Step4_Script_And_Shots.md) | Step 4, script and shot list |
| [06_Step5_Check_And_Package.md](06_Step5_Check_And_Package.md) | Step 5, checker result and package |
| [07_Step6_Extras.md](07_Step6_Extras.md) | Optional step 6, YouTube and publishing extras |
| [08_Import_Result.md](08_Import_Result.md) | Import into a project and what you see after |
| [09_Settings_AI_And_Folder.md](09_Settings_AI_And_Folder.md) | AI route, storage, one-time import from D: (redrawn 2026-11-27) |
| [10a_Library_Niches.md](10a_Library_Niches.md) | Niches, managed in the app (redrawn 2026-11-27, approved) |
| [10b_Library_Structures.md](10b_Library_Structures.md) | Structures and frame rules, managed in the app (redrawn 2026-11-27) |
| [10c_Library_Visual_Styles.md](10c_Library_Visual_Styles.md) | Visual styles: one list, variation options, pictures on demand (redrawn 2026-11-27) |
| [10d_Library_Shot_Presets_And_Music.md](10d_Library_Shot_Presets_And_Music.md) | Camera, lens, movement, shot type, lighting (read from the app) and music styles (new, editable) (redrawn 2026-11-27) |
| [10e_Library_Extras.md](10e_Library_Extras.md) | Extras builder (YouTube first), limits with a checked-on date, a Publishing tab on the project (redrawn 2026-11-27) |
| [11_How_Changes_Flow.md](11_How_Changes_Flow.md) | What happens when you change the Library or the app (redrawn 2026-11-27) |

## How the build would be cut (five phases)

```
 Phase 1  Sidebar group, page shell, Library (niches, structures, styles, presets, music, extras)
          and the one-time import from D:                                  (00, 01, 09, 10a to 10e)
 Phase 2  Brief form and the step runner with approve / edit / redo         (02)
 Phase 3  Research, bible, script and shots, on the app model or the MCP route  (03, 04, 05)
 Phase 4  The checker in TypeScript; the Python one is retired              (06)
 Phase 5  Extras step, Publishing tab and one-click import into a project   (07, 08)
```

Each phase is its own branch and version, with a tracker row and a QA report, as CLAUDE.md requires.

## Decisions since the first draft (2026-11-27)

| Question | Answer |
|---|---|
| Run storage | In the app, with Export as folder |
| MCP agent route | The app offers tools the agent calls (no markdown for the agent to read) |
| Checker | One checker, in the app; the Python one is retired |
| Shot presets (camera, lens, movement, shot type, lighting) | Shown from the app's code; changed as app changes |
| Music style | New editable list; per-shot dropdown fills the music cue |

## Decisions for the wizard (2026-11-27)

| Question | Answer |
|---|---|
| Which AI | The app's existing text-model choice (Gemini API, local server, Codex, Gemini CLI or Claude Code agent) |
| Format of each step's answer | Structured JSON |
| Sidebar | Runs and Wizard as items in the group |
| First release | Runs list, run storage and step 1 (brief) |

## Open points

- Whether a shot stores the music style id or only the filled-in text.
- How well the 900 style variations map onto the five variation types (checked at import).
- Checker: done 2026-11-27. Every statement of check_project.py was exercised and the TypeScript checker equals it (qa-reports/6_SCRIPT_GENERATOR_CHECKER.md). The Python file stays in the old folder as a reference.
- The MCP bridge was not reachable when these were drawn; the MCP route needs it running.
- The tool names for the MCP route are a sketch.
