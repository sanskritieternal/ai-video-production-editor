# Script Generator, phase 2, fourth part: step 4, first half, the script (2026-11-27)

Branch `feat/script-generator-library`, on top of the bible step. Not released, no version bump, no tag. Tracker row APP-123.
Step 4 is cut into three parts as proposed: the script (this one), then the shots, then the chapter ranges, marketing rows and registry fill-in. Still no real model has been tried on any step.

## What was built

| Part | Where |
|---|---|
| Script types: chapters (title, beat, summary, banner sentence), scenes (slugline, action, place, characters, facts, narrated shots 1 to 3, spoken lines) and the title-card sentence; an optional `script` on a run | `src/scriptgen/types.ts` |
| The shot budget from the brief and the structure (cards come off the total, the rest is shared by the beats' shares, the growing beat may have several chapters), the cards each scene carries (title card, chapter banners, end card), the text of `4_Script.txt` with the spoken card lines, the checks, the prompts for the chapter plan and for each chapter, and the strict reading of the answers | `src/scriptgen/script.ts` |
| Step 4 screen: shot budget, chapters table (title, summary, banner sentence, shots written against planned), a screen of scenes for each chapter (slugline, place, narrated shots, facts, who is in frame, action, spoken lines), add, move and remove, draft the plan or one chapter with AI, checks, approve, reopen, copy and download | `src/workspaces/script-generator/ScriptStep.tsx` |
| Step 4 opens once the bible is approved; the bible's chapter table (section 13) is filled from the script's scenes (`Chapter 3: The Sun Turns | 3–3`) as the generator's step 4d asks, and is left blank until there are scenes | `bible.ts` (`extrasOf`), `WizardWorkspace.tsx` |
| Reopening the brief, the research or the bible reopens the script (its scenes are kept) | `brief.ts`, `research.ts`, `bible.ts` |

How the answers are read:

- The chapter slots come from the structure; the model fills their titles, summaries and banner sentences and can never add or remove a chapter. "Chapter 3:" is stripped from a title (a title is about the content).
- A slugline is normalised to the generator's form (`EXT. OLD CITY ROOFTOP - DAWN`, capitals, " - " before the time, 90 characters at most) or the scene is left out and reported.
- A place that is not in the bible is cleared, a code that is not in the bible is removed, a fact id that is not in the research is dropped; shots are held to 1 to 3. The speaker "narrator" becomes `NARRATOR (V.O.)`, a character's name is capitalised.
- A chapter answer replaces only that chapter's scenes, and an answer with nothing usable never wipes what is there.

## Unit-tested (node test runner)

- `script.test.ts` (12 tests): chapters from the structure and growth; the shot budget and the cards; changing the growing chapters keeps what you wrote and moves its scenes; the cards on the right scenes; the text (cards, spoken cards, no markdown, `cardNarration: off`); the screen's checks (slugline, length, place, code, shots, speaker, fact, narration too long for the shot, a plan that is off, a missing chapter); slugline normalising; the prompts; the plan and chapter answers; one round trip and its failures; approve and reopen in every direction.
- `bible.test.ts` (1 new test): a film long enough for a frame (128 s, with a structure) can approve its bible before the script exists; the chapter table is filled from the script once it has scenes; a chapter without a scene is reported once there is a script.
- `npx tsc -p tsconfig.build.json --noEmit`: clean. Full `npm test`: see the end of this file.

## Found while testing live (and fixed)

My first unit tests used a film under 90 seconds, which has no frame, so they missed this: for a longer film with a structure, the generator's own checker (run on the bible) demanded chapter scene ranges that cannot exist before the script, so **a bible could never be approved**. The live run showed "structure 'Story_Arc' has 8 beats, so it needs at least 8 chapters; found 0". Fixed in two ways, with a test: those chapter-range lines are not shown until the script has scenes, and then the table is filled from the script.

## Seen working live (browser pane, dev server of the worktree)

Canned model answers (no key here), with the Sanatan niche and its real Story arc structure (8 beats), 128 seconds.

| Check | Result |
|---|---|
| The brief, the research and the bible approve; Step 4 opens | Yes |
| Shot budget "16 shots planned: 6 cards and 10 narrated shots"; 8 chapters from the structure | Yes |
| Draft chapter plan: 8 titles, the banner sentences and the title-card sentence fill in | Yes |
| Draft each of the 8 chapters: 8 scenes; lowercase "ext. old city rooftop – dawn" became `EXT. OLD CITY ROOFTOP - DAWN`; codes in lowercase were matched; "narrator" became `NARRATOR (V.O.)` | Yes |
| The text has the title card note and its spoken line, the chapter banners and their spoken lines, no markdown | Yes |
| Honest warning: "The scenes take 8 narrated shots but the plan has 10 ... The film will run shorter than the brief asks." | Yes |
| Approve, reload, the Wizard opens on the approved script; Reopen keeps the 8 scenes | Yes |
| The bible's chapter table shows the script's ranges (`1–1` ... `8–8`) and the bible has no error | Yes |

## Not checked

- A real model: whether it writes sluglines, lengths and facts as asked, how well its narration fits eight seconds a shot, and whether it keeps to the facts.
- A film under 90 seconds (no frame) live (unit-tested), a growing beat with several chapters live (unit-tested), a scene with two or three shots, two speakers in a scene, moving scenes, narrow windows, the Runs list's new label, and Copy and Download in the desktop app.
- The shots (`5_Shots.md`) are the next release: the 28 fields, the preset ids from the app's lists, the locks repeated in every prompt, the cards with their `CARD:` lines, and the registry's first-appearance column and marketing rows.

## Full test run

`npm test` (2026-11-27): 2303 tests, 2302 pass, 0 fail, 1 skipped (not a new test). Typecheck clean.
