# 11 - What happens when something changes

Redrawn 2026-11-27. Everything the generator uses now lives in the app, so there is one place to change each
thing and the wizard, the AI prompt and the checker all read it. There is no second copy to keep in step.

## A. Changes you make in the app's Library (no release needed)

| You change | Where | Effect |
|---|---|---|
| Add a niche | Library > Niches (10a) | Appears in the brief's Niche dropdown; new runs use its rules |
| Edit a niche's rules | Library > Niches | New runs only; old runs keep their copy |
| Add or edit a structure | Library > Structures (10b) | In the Structure dropdown; beats and "needs N shots" recalculated |
| Add a visual style or a variation type | Library > Visual styles (10c) | In the Look picker, on the Look page and in the wizard |
| Add a music style | Library > Music styles (10d) | In the shot's Sound dropdown (after the app change that adds the dropdown) |
| Add or edit an extra | Library > Extras (10e) | New item in step 6; limits and rules used by the checker |
| Update a platform limit | Extras > limits | Used at once; the "checked on" date resets |

## B. Changes that are app changes (a release)

| You change | What follows by itself | What still needs work |
|---|---|---|
| Remove a camera movement (or lens, shot type, lighting) | Wizard dropdown, AI prompt and checker stop offering it | Runs that still use it get a warning and a Replace button (10d) |
| Add a camera movement | Appears in dropdown, prompt and checker | Prompt text and preview picture for the shot editor, as today |
| Add a new bible or shot field | Intended to appear in the wizard form and the prompt (to be confirmed when built) | Importer and checker rule for it |
| Add a new kind of built-in extra check | Available in the extras builder menu | The check's code |

```
 Change made once in the app
          |
          +--> wizard form and dropdowns   (read from the same tables)
          +--> AI prompt                   (built from the same tables)
          +--> checker                     (reads the same tables)
          +--> MCP tools for the agent     (return the same tables)
          +--> importer                    (only if the file format itself changed)
```

## C. What does not change by itself

- Runs already made keep a copy of the niche, structure and style they started with.
- Projects already imported are untouched by Library edits.
- A removed preset is never silently replaced; you choose a replacement and apply it.

## D. Who owns what

| Owner | Content |
|---|---|
| The app (Library) | niches, structures and frame rules, visual styles and variation types, music styles, extras |
| The app's code | camera, lens, camera movement, shot type, lighting, bible and shot fields, importer, checker |
| The old D: folder | read once for the import, then only a reference and a backup |

## E. Tracker and release (CLAUDE.md rules, applied to this work)

- Each phase: a row in `tracker/APP.md`, `python tracker/build_master.py`, own patch version, `## [X.Y.Z]` in
  CHANGELOG, annotated tag, report in `qa-reports/`.
- Report what was checked live (in the running desktop app) and what was only unit-tested.
- The generator's own lists (`APP_CODE_ISSUES.md`, `CONTENT_SIDE_CHANGES.md`) stop being needed for content that
  now lives in the app; open items in them are carried into the tracker before the D: folder is retired.
