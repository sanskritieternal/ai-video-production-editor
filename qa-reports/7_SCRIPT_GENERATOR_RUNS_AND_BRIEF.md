# Script Generator, phase 2: Runs and Step 1, the brief (2026-11-27)

Branch `feat/script-generator-library`, on top of phases 1 and 3. Not released, no version bump, no tag. Tracker row APP-141.
Decisions taken with you before building: the wizard uses the app's existing text-model choice; each step asks for structured JSON; Runs and
Wizard are sidebar items; this release is the Runs list, run storage and Step 1 only.

## What was built

| Part | Where |
|---|---|
| A run (brief, defaults marked, approval, Library snapshots, frozen flag) stored in the app's browser database (database version 2, new `runs` store) | `src/scriptgen/types.ts`, `store.ts`, `idbBackend.ts` |
| The brief: its 24 fields in the order of `1_Brief.md`, the defaults of `workflow/1_Brief.md`, the brief text (read and write), planned shots, the form's errors and warnings, the YouTube shot-count rule, snapshots that follow the Library until approval, approve and reopen | `src/scriptgen/brief.ts` |
| Asking the model: the prompt (topic, niche rules, structure, allowed values, the list of looks), the JSON shape, a merge that accepts only allowed values and reports the rest | `src/scriptgen/briefAi.ts` |
| One structured-JSON helper that follows the app's text-model setting (Gemini, local server, Codex, Gemini CLI or Claude Code agent) | `askStructuredJson` in `src/services/geminiService.ts` |
| Runs page (list, new run, open, delete) and Wizard page (steps bar, Step 1 form, live `1_Brief.md`, checks, AI buttons, approve and reopen, copy and download) | `src/workspaces/script-generator/RunsWorkspace.tsx`, `WizardWorkspace.tsx`, `currentRun.ts` |
| Two sidebar items (Runs, Wizard) in the Script Generator group | `workspaceNav.ts`, `uiModes.ts`, `types.ts`, `App.tsx` |

## Unit-tested (node test runner)

- `brief.test.ts` (9 tests) and `briefAi.test.ts` (7 tests): defaults and the niche's own structure; the brief text round trip; the checker finds no
  `1_Brief.md` error in a complete brief; planned shots; form errors and warnings; the YouTube rule gives "at least 14 shots (112 seconds)" for the
  7-beat structure; a run follows the Library until approval and keeps its snapshots after; "(default)" marks; runs saved, listed, removed; which keys are
  asked for; the prompt content; the JSON shape; a good answer fills the form; disallowed values are ignored and reported; a code-fenced answer;
  a failed round trip changes nothing and says why.
- `npx tsc -p tsconfig.build.json --noEmit`: clean. Full `npm test`: see the end of this file.

## Seen working live (browser pane, dev server of the worktree)

| Check | Result |
|---|---|
| Sidebar group now lists Runs, Wizard, Library, Generator settings | Yes |
| New run with a topic and the niche Sanatan opens the Wizard on it; the Library holds the real imported data | Yes |
| Defaults filled (length 600, 8 s per shot, explainer, 16:9, man voice), Sanatan's own structure Story arc chosen, defaults shown with "(default)" | Yes |
| Empty required fields listed as errors; "Planned: 75 shots of 8 s." | Yes |
| Fill empty fields with AI, using a canned model answer (no API key here): one request with the niche rules, the structure and the looks in it and a response schema; 14 fields filled, errors cleared, your own topic and the structure kept; look line = VS-01 plus the Dawn Pastel words | Yes |
| YouTube extra on a 60-second run with Story arc (8 beats): warning "8 shots is too few ... at least 16 shots (128 seconds)", with "Drop the YouTube extra" and "Raise the length to fit"; Raise sets 128 and clears it | Yes |
| Approve: step 1 marked done, form locked, notice shown | Yes |
| After a full page reload the Runs list shows the run (Sanatan, 128 s, Brief approved); the database upgraded from version 1 to 2 without losing the Library | Yes |
| Delete run asks first, then removes the run | Yes |

## Not checked

- A real model: the answer was canned, so prompt quality and the real provider routes (Gemini key, local server, the three agents) were not tried.
  Only that the request goes out through the app's client, with the schema, and that its answer is merged.
- The desktop app. Download uses a browser download link; Copy uses the clipboard; neither was tried in the packaged app.
- Reopen brief, Redo all with AI, Duplicate run, a run made with the niche General, narrow windows.
- Steps 2 to 6 do not exist yet: the steps bar shows them disabled.

## Findings while testing

1. My first test clicked the row's Delete twice, which queued a second confirmation. That is how the test was driven, not the page; one
   confirmation per click is the app's normal behaviour.
2. `Export as folder` is not part of this release: a brief alone is not a project folder. Copy and Download give `1_Brief.md`.

## Full test run

`npm test` (2026-11-27): 2269 tests, 2268 pass, 0 fail, 1 skipped (not a new test). Exit code 0.
