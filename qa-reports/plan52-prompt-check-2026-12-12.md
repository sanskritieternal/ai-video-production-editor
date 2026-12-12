# Plan 52: does the fixed video prompt hold the cartoon style? (VEO Studio, 2026-12-12)

What this is: a prompt-level check of plan 52 step 4 on VEO Studio (`veo-3.1-lite`, 720p, 4 s, hosted). It is **not** a run of the editor: the editor's own VEO endpoints and keys are the owner's, so the prompts were built with the branch's own functions (`adaptPromptForModel`, `filmingLooksLine`, `continuityAnchorSentence` on `claude/plan52-step4`) from the saved project "The Jar That Lied" (style "Bright 2D cartoon, rounded shapes, clean outlines, warm pond colours, friendly animal characters, soft even light"), and sent through the VEO Studio tools. The storyboard frames of the project could not be uploaded, so cartoon start frames were made on VEO Studio from the shot's storyboard text (`nano-banana-lite`).

"Old" = what the code before the fix sent (motion prompt + "Keep the same people, place and objects as in the reference images" + audio line, no art style). "New" = what the fixed code sends (art style first and last, "Looks to keep" line from the Concept references, "characters" not "people").

## Result 1: with a cartoon start frame (shots 1 and 2): the style held with BOTH prompts

`with-start-frame.jpg`: rows are shot 1 old, shot 1 new, shot 2 old, shot 2 new; columns are the first frame, the middle and the last frame. All four clips stay a 2D cartoon. So when the start frame is sent, the old prompt did not drift in this test.

## Result 2: text only, no start frame (shots 1 and 5): the old prompt drifted to photoreal, the new one held

`text-only.jpg`: rows are shot 1 old, shot 1 new, shot 5 old, shot 5 new.

| Row | Prompt | What came out |
|---|---|---|
| 1 | old | A real night-market food stall with two real people (photoreal). No cartoon at all. |
| 2 | new | A cartoon market stall by a pond with two cartoon characters (a girl with round glasses and a green scarf, a boy in a red cap). It is a rounded, shaded 3D-cartoon look, not flat 2D. |
| 3 | old | A real man in a silver jacket in a neon city street (photoreal). No tortoise, no stall. |
| 4 | new | A cartoon tortoise with a gold-patterned shell and a long grey beard in front of thatched market stalls by a pond: the described character and place. |

## What this says

- Plan 52 step 3's decision: the drift happens when the start frame is not sent (the original cause, found in the plan: the saved Custom JSON endpoints dropped it) and the prompt does not name the medium. With the start frame sent, VEO kept the style even with the old prompt.
- The step 4 fix matters most for that text-only case, and there it changed the result from photoreal to the right cartoon with the right characters. It also protects any model or endpoint that drops the picture.
- A caution: "Bright 2D cartoon" came out as a rounded, shaded cartoon in row 2, not as flat 2D line art. The words are in the prompt twice; whether a flatter look needs stronger words is for the owner to judge.

## Not done (needs the owner)

- Steps 3, 5 and 6 as written in the plan (film the project's own shots through the editor and review the clips in the app, then re-film about 20 clips and decide on the 12 realistic ones, O4). The editor was not run with the owner's endpoints, and the project's storyboard frames and clips were not touched.
- No change was made to the project folder `F:\cartoon-test-2min`.
- Credits used: 5 pictures (one unused) and 8 clips of 4 s on VEO Studio.
