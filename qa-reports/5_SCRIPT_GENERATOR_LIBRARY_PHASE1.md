# Script Generator, phase 1: sidebar group, Library, one-time import (2026-11-27)

Branch `feat/script-generator-library` (from origin/main at 3.2.111). Not released, no version bump, no tag. Tracker row APP-141.
Plan and pages: `mockups/script-generator/`.

## What was built

| Part | Where |
|---|---|
| Two new workspace ids and a "Script Generator" sidebar group (Advanced and Pro modes) | `src/types.ts`, `src/config/workspaceNav.ts`, `src/config/uiModes.ts`, `src/App.tsx` |
| Library data types, the store (browser database; a Map in tests) | `src/scriptgen/types.ts`, `store.ts`, `idbBackend.ts` |
| Parsers for the old markdown (niches, structures and their list, styles, variations, extras) and the import | `src/scriptgen/importers.ts`, `folderImport.ts` |
| Library page: Niches, Structures (+ frame rules), Visual styles (+ variation types), Shot presets (read-only), Extras | `src/workspaces/script-generator/` |
| Generator settings: counts, one-time import with preview, import history | `SettingsWorkspace.tsx` |

## Unit-tested (node test runner)

- `importers.test.ts` (10 tests) and `store.test.ts` (8 tests): all pass.
- The parser test also reads the real generator folder when this PC has it. Result: 25 niches, 21 structures, 100 styles, 20 variations, 1 extra, no warnings; every niche has a default structure; every style has a look line and nine variations; no structure has two `1+` beats.
- Importing twice leaves an item edited in the app alone; overwrite replaces it.
- `npx tsc -p tsconfig.build.json --noEmit`: clean.
- Related existing tests (`assistantWorkspace`, `shotPresetIds`): pass. Full `npm test`: 2238 of 2239 pass, 1 skipped, 0 fail (details at the end).

## Seen working live (browser pane, dev server of the worktree, not the packaged app)

The browser has no folder bridge, so the real folder's text was turned into an import bundle in Node with the same parsers and written through the app's own store and browser database.

| Check | Result |
|---|---|
| Sidebar shows the "Script Generator" group with Library and Generator settings in Pro mode | Yes |
| Empty Library shows the "import or add by hand" notice | Yes |
| After loading the real data: Niches 25, Structures 21, Visual styles 100, Extras 1; Generator settings shows 25 / 21 / 100 / 20 variations / 1 | Yes |
| Niche page: sections as boxes, default structure dropdown lists the 21 structures by name | Yes |
| Change a niche's default structure and Save: notice "Saved", list shows the new value, note says edited in the app, database holds `edited: true` | Yes |
| Data survives a page reload | Yes |
| Structures: beats table, live checks (shares, one `1+`, chapters), "default for" list, also-suggested list | Yes |
| Styles: grouped list, look line, notes, the nine variations of VS-01 ticked, preview with Golden Dusk adds its words to the look line | Yes |
| Shot presets: 9 cameras, 11 lenses, 16 movements, 20 shot types, 19 lighting presets, copied from the app's list | Yes |
| Extras: YouTube metadata with 6 limits, "checked 18-11-2026, 9 days ago", sections and form | Yes |

## Not checked

- The Choose folder button and the real folder read in the **desktop app** (`mediaBrowse.listDir` / `project.readFile` / `project.selectFolder`). Same calls as the script package import, but not run here.
- The packaged app, the Simple and Standard modes (the group is not listed there), Delete and Duplicate, New item dialogs, the Frame rules and Variation types panels' Save, the extras limits editor's Save, narrow windows.
- Nothing reads the Library yet: the Look page's style picker still uses the app's own list.

## Findings and fixes made while testing

1. The real style data differs from the mockup. There are 20 named variations, each style offers nine, not five option types. The page was built to the real data and mockup 10c was corrected.
2. The Settings counts showed "0" for a moment while loading. They show "…" until the Library has loaded.
3. Structures' beats table was too narrow to read and squeezed to three rows; fixed with column widths and no-shrink in the editor.
4. Styles sorted by name put "VS-10 2D Storybook" before VS-01; they now sort by id.
5. The counts quoted earlier ("27 niches, 22 structures") included the niche template and how-to file and the structures README. The real numbers are 25 and 21.

## Full test run

`npm test` (2026-11-27): 2239 tests, 2238 pass, 0 fail, 1 skipped (not one of the new tests). Exit code 0.
