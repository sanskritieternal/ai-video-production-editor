# 06 - Wizard, step 5: Check and package

Redrawn 2026-11-27. One checker, built into the app (TypeScript). It reads the app's data: the run's own copy of
the structure and niche, the app's preset lists, the frame rules, the extras definitions. The Python checker
(`check_project.py`) is retired and stays in the old D: folder as a reference. There is no "two checkers must
match" test any more.

```
+--------------------------------------------------------------------------------------+
| Wizard: Why kites fly on Makar Sankranti                        AI: App model v      |
| [1 Brief]--[2 Research]--[3 Bible]--[4 Script+Shots]--[5 Check]--[6 Extras]          |
+--------------------------------------------------------------------------------------+
|  Result:   0 errors     3 warnings                                   [ Re-run check ]|
+--------------------------------------------------------------------------------------+
| ERRORS (must be 0 to import)                                                         |
|   (none)                                                                             |
|                                                                                      |
| WARNINGS                                                                             |
|  ! Character "Pip": shot prompts 4, 9 repeat none of its consistencyLocks   [Fix]   |
|  ! Shot 12 (chapter card) moves; use locked camera and none                 [Fix]   |
|  ! 2 shots name no source for a narrated fact (shots 6, 7)                  [Fix]   |
|                                                                                      |
| [Fix] = ask the AI to repair that one item, then re-check. [Fix all] does all three. |
+--------------------------------------------------------------------------------------+
| WHAT THE CHECKER LOOKS AT                                                            |
|   Fields and formats ... preset ids exist in the app (10d), no labels written        |
|   Structure ........... shot shares per beat, one chapter per beat, card shots (10b) |
|   Characters ......... locks repeated, voice gender, one age number                  |
|   Sources ............ every narrated fact has a source                              |
|   Extras ............. each extra's limits and built-in checks (10e)                 |
+--------------------------------------------------------------------------------------+
| PACKAGE                                                                              |
|   Run 06 Why_Kites_Fly   stored in the app                                           |
|   Things to set by hand in the app (the old push report):                            |
|     - Switch the Scene Wall on before import                                         |
|     - Check the look picture on the Look page                                        |
|   [ Export as folder ]  writes the files the importer reads, for backup or Claude Code|
+--------------------------------------------------------------------------------------+
|            [ Open report ]   [ Approve -> 6 Extras / Import ]                        |
+--------------------------------------------------------------------------------------+
```

Notes
- Import stays blocked while there is any error. Warnings do not block.
- Extras (step 6) start only after a clean check, as before.
- Export as folder is the only place files are written. `project.json` is never built by hand (GEN-029).
- Checks tied to the old Python file that are not yet listed here must be walked through before the Python
  checker is retired (to do when building phase 4: compare its list of errors and warnings with the app's).
