# 00 - Sidebar group and shell

New group "Script Generator" in `src/config/workspaceNav.ts`, between Project and Create (suggested).
Four items. The five wizard steps are tabs inside "Wizard", not sidebar items.

```
+--------------------------------------------------------------------------------------+
| [=] AI Video Production Editor      Project: (none)             [Saved v] [Settings] |
+------------------+-------------------------------------------------------------------+
| PROJECT          |                                                                   |
|  Dashboard       |                                                                   |
|  Projects        |                                                                   |
|  Project work    |                                                                   |
|  Moodboard       |                    (page content, see files 01 to 10)             |
|  Research        |                                                                   |
|                  |                                                                   |
| SCRIPT GENERATOR |                                                                   |
|  > Runs          |                                                                   |
|    Wizard        |                                                                   |
|    Library       |                                                                   |
|    Generator     |                                                                   |
|    settings      |                                                                   |
|                  |                                                                   |
| CREATE           |                                                                   |
|  Images          |                                                                   |
|  Video ...       |                                                                   |
+------------------+-------------------------------------------------------------------+
| status: Library 27 niches, 22 structures, 100 styles       runs: 1 draft, 5 imported |
|         AI route: App model (Gemini 3.1 Pro)                 queue: 0 running        |
+--------------------------------------------------------------------------------------+
```

## Sidebar items

| Item | Opens | Page |
|---|---|---|
| Runs | list of past and open runs | 01 |
| Wizard | the five steps (and extras) for the open run | 02 to 08 |
| Library | niches, structures, visual styles, shot presets, music styles, extras (managed in the app) | 10a to 10e |
| Generator settings | AI route, storage, one-time import from D: | 09 |

## Shell notes

- The status bar shows what the Library holds and the state of runs.
- Before the one-time import from D: is done, the Library is empty and the Wizard offers "Import from D:" or
  "Add your first niche".
- A new `Workspace` id (e.g. `SCRIPT_GENERATOR`) is added in `src/types.ts`; one workspace file under `src/workspaces/`.
