# Script Generator, phase 2, second part: step 2, the research (2026-11-27)

Branch `feat/script-generator-library`, on top of Runs and the brief. Not released, no version bump, no tag. Tracker row APP-141.
Decisions taken with you before building: the AI drafts, and every source is flagged "unchecked" until you open it and tick it; one step per
release (research, then bible, then script and shots, then the MCP route); you try the brief with a real model when you can.

## What was built

| Part | Where |
|---|---|
| Research types (sources, facts, terms, things to show) and an optional `research` on a run (runs made earlier read as empty research) | `src/scriptgen/types.ts` |
| The research text (`2_Research.md`, in the generator's table style), the checks the screen shows, the prompt, the strict reading of the model's answer, approve and reopen | `src/scriptgen/research.ts` |
| Step 2 screen: question, sources with "I opened it" ticks and Open links, facts with source ids and confidence, canon facts, the lists, terms, things to show, checks, approve and reopen, copy and download | `src/workspaces/script-generator/ResearchStep.tsx` |
| Clickable steps bar (step 2 opens once the brief is approved); the Runs list says how far a run is | `WizardWorkspace.tsx`, `RunsWorkspace.tsx` |
| Reopening the brief now reopens every step after it | `brief.ts` |

How the rule you chose works:

- A source with a link starts unchecked. A fact may rest on a source only when that source is ticked ("I opened it"); a source that is not used by any fact only gives a warning.
- The model's links are checked for looking real (a site name, http or https, not `example.com`, no spaces). A link that does not is dropped, and the drop is reported.
- The app, not the model, gives out the ids (S1…, F1…, C1… for the story's own canon), so a cited number cannot point at the wrong thing. A fact with no valid source is left out and reported.
- Canon facts (a made-up story's own facts) rest on source S0, which the text adds by itself; at least one real fact (F) is still needed, as in the generator's checker.

## Unit-tested (node test runner)

- `research.test.ts` (11 tests): the text has the tables and the generator's own checker finds no `2_Research.md` error or warning in it (and reports "fact F1 cites no source" when
  one is removed); the canon row; pipes and line breaks cannot break a row; the screen blocks an unopened source and names the facts; the other checks; what a real-looking link is;
  the prompt (no guessed links, the niche's research rules, one fact for every two shots); the strict reading of an answer; one round trip and its failures; approve only after the brief, and reopening.
- `brief.test.ts` (updated): reopening the brief clears every approval.
- `npx tsc -p tsconfig.build.json --noEmit`: clean. Full `npm test`: see the end of this file.

## Seen working live (browser pane, dev server of the worktree)

A canned model answer was used (no key here), with three sources (one real-looking link, one `example.com` link, one with no link) and four facts (one with a source number that does not exist).

| Check | Result |
|---|---|
| New run, Fill empty fields with AI, Approve the brief: the Research step opens | Yes |
| Draft research with AI: 3 sources (1 with a link), 3 facts; the fake link and the unsupported fact were left out and the message says so | Yes |
| Approve is blocked: "Open S1 and tick "I opened it": F1 rests on it." Ticking it clears the error | Yes |
| Warnings that stay: two sources with no link, "F1 is rated high but rests on one source that is not primary" | Yes |
| Approve the research: step 2 marked done, every field locked, the text shows `\| S2 \| \| A page ...` with the empty link written as the generator writes it | Yes |
| After a full reload the Wizard opens on Step 2, approved and locked, with its 3 facts; Reopen unlocks it and keeps them | Yes |

## Not checked

- A real model. Whether it follows "never guess a link", how many of its links are real, and whether the fact count and ratings are sensible were not tried; the drop of a link that does not look real
  catches only the obvious fakes, not a plausible address that leads nowhere. That is what the tick is for.
- The Open link in the desktop app (it is an ordinary link that opens in a new window), Download and Copy there, Redo of the draft (it asks before replacing), editing sources and facts by hand beyond the ticks,
  and narrow windows.
- Nothing yet reads the research: the bible step that turns "things to show" into characters, places and props is the next release.

## Full test run

`npm test` (2026-11-27): 2279 tests, 2278 pass, 0 fail, 1 skipped (not a new test). Typecheck clean.
