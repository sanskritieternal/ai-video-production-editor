# Script Generator, a fresh real-model run to see what APP-230 still has (2026-12-04)

One full run of the generator on a real model, to see which of the things the 2026-12-02 run (APP-230) had to fix by hand still happen. Source build of main after PR #290 (3.2.205 and the merged rows APP-246, 248, 250, 252), run as an isolated editor (own profile, own connection file, own debug port 39571; the owner's editor was closed and was not touched). The text model was the **real Codex CLI** (Settings route "Codex CLI", `codex-cli 0.167.0`, signed in), no paid provider, no key entered.

- Topic "Why the Iron Pillar of Delhi does not rust", niche History and Archaeology, 600 s, 8 s per shot (the same size as the earlier run: 75 shots planned), approval "Run all".
- Driven through the page's own buttons over CDP (New run, Run all the steps, Approve the bible, Draft props with AI). The numbers below were read from the run stored by the editor (IndexedDB `ai-video-script-generator`) and from the page's step 5.

## What happened

| Phase | Result |
|---|---|
| Brief and research (Run all) | about 2 minutes. The research draft gave 5 sources, 38 facts, 7 things to show. Run all stopped at the sources: **4 of the 5 had no link** (only S4 had one), the same as 2026-12-02 (the model cannot browse; the bible accepts only sources with a link). **Test shortcut:** I typed four existing Wikipedia addresses as stand-in links and ticked "I opened it" on all five without opening them. Real use needs the owner's Brave search or typed links. |
| Bible (Run all) | world and places drafted in about 1.5 minutes (1 place: the Qutb complex). **Run all then stopped at the characters section: "The model could not do bible:characters: The model's answer had nothing usable for this section".** The film has no character besides the narrator, so the model's empty answer was right. Approving the bible by hand with only the narrator worked ("The bible is approved"). Props were drafted with the section's own button: 6 props. This is APP-289. |
| Script, shots, check, extras (Run all, after the hand approval) | about 11 minutes in all. 8 chapters, 69 scenes, **75 shots in 69 scenes, 74 with narration**, 2984 words of script, 600 s. Steps 1 to 6 done. |

## Against the list of APP-230

| Item of the 2026-12-02 run | Now |
|---|---|
| (1) sources without links | **still happens**, by design (4 of 5). |
| (2) research tags with spaces | **gone**: 0 sources with a space in a tag. |
| (3) the model renamed bible entries; one very long prop id | **not seen**: all 7 research items carry the same name in the bible (0 of 7 renamed); longest id `PROP-PROTECTIVE-LAYER-CROSS-SECTION` (35 characters, the old one was 39). One id is cut in the middle of a phrase: `PROP-SANSKRIT-INSCRIPTION-ON-THE` (for "Sanskrit inscription on the pillar"). |
| (4) 40 shots for 75 planned | **gone**: 75 of 75. |
| (5) two shot prompts over 40 words | **gone**: 69 prompts, the longest is 40 words, none over. |
| (6) places and props never used | no warning; the one place is the environment of scenes, and all 6 props are in the scenes' lists. Only 2 of the 6 prop names are found as words in a shot prompt (the others are described in other words), so "used" is not proven by this. |
| 2026-12-03: spoken lines with a speaker label inside | **not seen**: 0 of the scene lines. |

Step 5 of this run: **0 errors, 15 warnings**: 2 source titles over 10 words, 1 glossary meaning over 25 words, 5 chapter title cards whose preview line "has narration but cites no source" (S05-01, S10-01, S32-01, S42-01, S58-01; the checker asks for the sources or "No factual claim"), 1 card text of 7 words (six or fewer draws more reliably), and 4 narrated shots with both the music cue and the SFX cue blank (S60-01, S61-01, S63-01, S64-01). The Check page showed "Go to step ..." for these and no Fix button. This is APP-290. The step 5 page itself was read as text; no screenshot of it was kept.

## A page jump seen during the run (APP-228)

Screenshot taken just after the first jump: `script-generator-real-run-2026-12-04-page-jump.png` (the editor on Scene Map while the run was open in the wizard).

The editor left the wizard three times while I was not clicking in the sidebar. diagnostics.log of the test profile names each:

- 07:46:06 UTC `SCRIPT_GEN_WIZARD -> SCENE_MAP by a manual page switch`, then 07:46:31 `SCENE_MAP -> SET_DESIGN by a button on a page`.
- 08:01:38 UTC `SCRIPT_GEN_WIZARD -> PROJECT by a manual page switch`, during the last Run all, while the model was still working on a step.

"A manual page switch" is the sidebar's own click handler (`AppSidebar onSwitch`, App.tsx). For the third jump I had a recorder in the page (capture-phase click and key listeners): it logged the click on the sidebar item "Project work" at 08:01:38.154 with `isTrusted: true`. Every click my scripts made was logged with `isTrusted: false`, and my scripts never use the CDP input commands. The test editor's window was **minimized** the whole time, nobody was in front of it, and no other process was connected to its debug port when I looked afterwards. The app itself does not click its own sidebar (the only `sendInputEvent` in the app is the Midjourney helper's Enter key). The Run all loop kept going after the jump (the page was the Project page, the panel was gone) and finished the steps; pressing Run all again after going back to the wizard said "Steps 1 to 6 are done" at once.

**Not found:** who sent that click. The text model was the Codex CLI, which the app starts with `--ignore-user-config`, a read-only sandbox and no shell tool; the Codex config of this PC lists the Computer Use plugins, so I could not rule out a tool outside the app. Not checked: the same run on another text route (Claude Code, Gemini), and whether the jump happens with the window in front.

## Not checked

- Export as folder (the native folder picker) and step 7 (import into the open project): not part of this run.
- A real research with real links (the test used four stand-in links).
- The packaged app (source build only).
- A film with characters: this topic had none, so the characters section of Run all was only seen failing.

## Where the files are

Scratch files (scripts, the dumped run, screenshots, the test profile) are in `F:\ai-video-build-temp\sg230`; the test editor was stopped by its pid and nothing is left running.

## After the run: APP-289 fixed

The fix is on the branch `fix/run-all-no-characters-289` (see the APP-289 row). A second full Run all on the Codex CLI with the fixed build did not meet the case, because the model wrote a character (Smith) that time and went on by itself; the live check was therefore made through the app's own agent tools: before the answer the next step was `bible:characters`, an answer of `{"characters": []}` was accepted with the note, and the next step became `bible:props`. The page shows the note on the Characters tab (`app-289-no-characters-note.png`). That run then stopped at step 4 with "The shots still have errors": one of its 69 shot prompts had 41 words, over the limit of 40 (APP-291). So item (5) of APP-230, a prompt over 40 words, does still happen now and then; the first run had none.

## After the run: APP-291 fixed

Run all now repairs a refused approval before it stops (branch `fix/run-all-long-prompts-291`, see the APP-291 row). Live check with the real Codex CLI on a 64 s film: after the shots were reopened and one prompt was made 45 words, Run all said "Repairing what shots was refused for…", the model wrote a 35-word prompt, the shots were approved again and steps 1 to 6 were done within 7 seconds. The two later sessions (the APP-289 and APP-291 checks) showed no unexplained page change in diagnostics.log (APP-228).
