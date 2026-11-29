# Script Generator, phase 2, seventh part: step 6, extras (2026-11-28)

Branch `feat/script-generator-check`. Not released, no version bump, no tag, not committed. Tracker row APP-147.

## What was built

| Part | Where |
|---|---|
| The YouTube extra as data (three titles, recommended, intro, covers, caution, AI line, hashtags, tags, thumbnail, pinned comment, upload settings, by-hand notes) kept on the run | `types.ts` |
| Chapter times calculated from the shots and the bible's chapters, the description built in the generator's order (sources from the opened bible sources), the text of `Extras/YouTube_Metadata.md`, the checks (the generator's checker with the file added), the prompt and the strict reading of the model's answer, approve and reopen | `extras.ts` |
| The package of step 5 carries the YouTube file when it is written | `package.ts` |
| The Step 6 screen: the form, the checks, the calculated chapters and description, copy and download, Draft with AI, Approve, Skip the extras | `ExtrasStep.tsx`, `WizardWorkspace.tsx` |

The extras are optional: with `extras: none` in the brief the screen offers "Write YouTube metadata" or "Skip the extras and finish". The Library's YouTube extra shows its checked-on date, with a note when it is more than 90 days old.

## Unit-tested (`shots.test.ts`, 4 new tests)

Chapter times and the description; the file layout and that the generator's checker finds no error; its rules showing on the screen (title over 100 characters, a thumbnail shot that does not exist, an empty thumbnail text, 61 hashtags, a link not in the bible, no draft yet); reading an answer (two titles are not three, hashtags put in form, tags lower-cased and deduplicated, unknown codes and shots dropped, yes/no and the disclosure from their lists); one round trip and its failures; approve and reopen; the package carries the file. `npm test` and the typecheck: see the end of this file.

## Seen working live (browser pane, dev server)

Run "Two speakers" (step 5 approved): Step 6 opens; "Write YouTube metadata", then Draft with AI with a canned answer: the unknown code CH-NOBODY is dropped and reported, the description shows the intro, covers, calculated chapters (00:00, 00:16, 00:40, 01:44), the source link, the AI line and the hashtags, there is no error and Approve is enabled; after approving, step 6 has a tick and Step 5 lists `Extras/YouTube_Metadata.md` (74 lines) among the files.

## Not checked

A real model; the title and tag counts at narrow widths; Download in the desktop app; the Library's limits are shown but the checker still uses the limits written in the generator's checker; extras other than YouTube.

## Full test run

`npm test` (2026-11-28): 2533 tests, 2532 pass, 0 fail, 1 skipped (not a new test). Typecheck clean.
