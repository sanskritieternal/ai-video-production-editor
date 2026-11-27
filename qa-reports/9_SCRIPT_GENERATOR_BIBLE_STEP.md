# Script Generator, phase 2, third part: step 3, the production bible (2026-11-27)

Branch `feat/script-generator-library`, on top of the research step. Not released, no version bump, no tag. Tracker row APP-123.
Taken as agreed earlier: one step per release; the AI follows the app's text-model setting and answers in JSON; you try the brief and the research with a real model when you can
(not done yet, so nothing here has met a real model either).

## What was built

| Part | Where |
|---|---|
| Bible types (basics, moodboard, universe, glossary, map note, places, characters, props, look, Creative DNA) and an optional `bible` on a run | `src/scriptgen/types.ts` |
| The fields and their allowed values (the bible's keys, the 24 character fields, the seven DNA lists, times of day, the pre-push checklist) | `src/scriptgen/bibleFields.ts` |
| `3_Production_Bible.md` in the generator's layout (sections 3 to 15, fenced character blocks, tables, the chapter plan from the structure, section 14 from the research sources you opened, the registry) | `src/scriptgen/bible.ts` (`bibleToText`) |
| The checks: the generator's own checker (the TypeScript port) run on the rendered brief, research and bible, every line about the bible shown; plus the narrator's voice rule and a warning for anything the research said to show that has no block | `bible.ts` (`bibleIssues`) |
| Four prompts and answer shapes, one for each part: world and direction, places, characters, props; a strict reading of each answer; the narrator is made by the app from the brief | `bible.ts` |
| Step 3 screen with five tabs (World, Direction, Places, Characters, Props), a draft button for each part, add and remove, the checks, approve and reopen, copy and download | `src/workspaces/script-generator/BibleStep.tsx` |
| Step 3 opens once the research is approved; the Runs list says "Bible approved" | `WizardWorkspace.tsx`, `RunsWorkspace.tsx` |

How the answers are read:

- The app gives out every reference code from the name (`CH-MEERA`, `DV-SURYA` for a deity, `ENV-OLD-CITY-ROOFTOP`, `PROP-THE-KITE`) and keeps them unique; a name already used by another reference is left out and reported.
- Values that must come from a list (the seven Creative DNA values, the time of day, prop type) are matched to the list, ignoring case, or left out and reported. Age is reduced to its number and tags to lowercase with hyphens.
- A part that is a list (places, characters, props) is replaced by the answer, but an answer with nothing usable never wipes what is there. The narrator is kept as it was.
- A world answer with no glossary leaves the glossary alone (a first version wiped it; the tests found that).

## Unit-tested (node test runner)

- `bible.test.ts` (11 tests): the layout and fences; the generator's checker finds no error in a complete bible (and reports "bible source not in the research" when the research is missing); the checker's errors and warnings reach the screen (empty DNA value, a value not allowed, a duplicate name, a prop prompt with people, a place and a "no" rule);
  the narrator rule (present, the brief's voice word first, in the description too, none when only characters speak); the research's "things to show" are matched by name; codes; the prompts carry the brief, the niche's bible rules, the research and the allowed lists; each part is read strictly;
  one round trip and its failures; approve only after the brief and research, and reopen.
- `npx tsc -p tsconfig.build.json --noEmit`: clean. Full `npm test`: see the end of this file.

## Seen working live (browser pane, dev server of the worktree)

Canned model answers were used (no key here): one for each of the four parts.

| Check | Result |
|---|---|
| The Bible step stays closed while the research is not approved, and opens after it is | Yes |
| The default bible has the narrator (`CH-NARRATOR`, voice word "Woman" from the brief) | Yes |
| Draft each part: Places (2), Characters (3: narrator, Meera, Surya), Props (1); the world and direction fill in | Yes |
| Codes from names (`CH-MEERA`, `DV-SURYA`, `ENV-OLD-CITY-ROOFTOP`, `ENV-RIVER-GHAT`, `PROP-THE-KITE`); "about 9" became `9`; "Tender" became `tender`; tags lowercase | Yes |
| The text has the registry (7 rows) and section 14 (the one source I opened); no errors and no warnings from the checker | Yes |
| Empty one DNA value: the checker's error "'directorMode' is empty" shows and Approve is blocked; restore it and both go | Yes |
| Approve: step 3 marked done and everything locked | Yes |
| After a full reload the Wizard opens on Step 3, approved, with its counts; Reopen unlocks it and keeps the content | Yes |

## Not checked

- A real model: whether it follows the prompts (one character per prompt, the voice word, locked details), how much it invents, and whether it gives usable places and props from the research. The canned answers were written to be good.
- Per-part Redo after editing by hand (it asks first), a made-up story with a deity-heavy niche, the niche's own bible rules in a live prompt (General niche was used live; a unit test covers it), narrow windows, Copy and Download in the desktop app.
- The chapter ranges, marketing rows and the registry's first-appearance column are left for step 4 (they need the scenes); a run with no structure has no chapter plan.

## Full test run

`npm test` (2026-11-27): 2290 tests, 2289 pass, 0 fail, 1 skipped (not a new test). Typecheck clean.
