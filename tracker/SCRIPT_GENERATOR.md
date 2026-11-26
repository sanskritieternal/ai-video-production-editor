# Script generator and script content: bugs, issues and improvements

What is wrong with, or could be better in, the script generator (`D:\AI Video Production Editor Script Generator Main Files`) and in the scripts it writes. Its own lists are `APP_CODE_ISSUES.md`, `CONTENT_SIDE_CHANGES.md` and `QA_LESSONS.md` in that folder.

Statuses: Completed, Pending, Blocked (key), Needs you, On hold, Closed. Types: Bug, Issue, Improvement, Suggestion. Add new rows at the bottom of the table and never reuse an ID. After a change, run `python tracker/build_master.py`. See [README.md](README.md).

| ID | Type | Title | Status | Done in / Needs | Source | Detail |
|---|---|---|---|---|---|---|
| GEN-001 | Issue | Narrator voice gender missing from the bible | Completed | 3.2.42 (Voice setting) and the generator | 2_SCRIPT_CONTENT_QA missing 1 | In the Juno test the app read woman, girl and boy from voiceNotes. Keep writing the gender. |
| GEN-002 | Issue | Look style ids, shotTypePresetId and lightingPresetId not set on shots | Pending | Optional; add when wanted | 2_SCRIPT_CONTENT_QA missing 2 | PRESET_IDS.md lists the ids; the importer reads them. |
| GEN-003 | Issue | cameraPresetId and lensPresetId not set on shots | Pending | Optional | 2_SCRIPT_CONTENT_QA missing 3 |  |
| GEN-004 | Issue | cameraMovementPreset blank on some shots, "none" on others | Completed | Generator | 2_SCRIPT_CONTENT_QA missing 4 | "none" is read as no movement; keep writing none explicitly. |
| GEN-005 | Improvement | Music cue, SFX and ambience per shot | Completed | Generator and 3.2.31 | 2_SCRIPT_CONTENT_QA missing 5 | The importer reads Sound - Music cue and SFX / ambience; the Juno film showed 9 cues, 15 SFX and 15 transitions. |
| GEN-006 | Issue | ElevenLabs voice id, model and format for the Narrator | Blocked (key) | ElevenLabs key | 2_SCRIPT_CONTENT_QA missing 6 | Not used now, as agreed. |
| GEN-007 | Improvement | Moodboard text fields (14) in the package | Completed | Generator and 3.2.31 | 2_SCRIPT_CONTENT_QA missing 7 | Imported as sticky notes; 12 to 14 notes arrived in the newer packages. |
| GEN-008 | Issue | A "shots total" line in 5_Shots.md caused the false warning | Completed | 3.2.31 | 2_SCRIPT_CONTENT_QA missing 8 | Not needed; the importer count is exact. |
| GEN-009 | Issue | Character age: baseAge versus the text | Completed | Generator and 3.2.31 | 2_SCRIPT_CONTENT_QA missing 9 | Use one number everywhere (see APP-004). |
| GEN-010 | Issue | Where the Narrator is attached to shots as a cast member | Pending | Decide | 2_SCRIPT_CONTENT_QA missing 10 | The voice is set per shot. |
| GEN-011 | Issue | Title and chapter cards say "wide, locked" but the motion prompt pushes in | Pending | Script side | 2_SCRIPT_CONTENT_QA section 2 | Write locked and none for cards that must hold still. |
| GEN-012 | Issue | Banner prompts printed extra words ("flame and water studio", "chapter") | Completed | Generator (QA-14 and later) | 2_SCRIPT_CONTENT_QA section 2 | Say only that the exact words are the only text; the app draws cards (APP-043, APP-045). |
| GEN-013 | Issue | The title shot already shows the title and Place text cards draws it again | Completed | 3.2.37 | 2_SCRIPT_CONTENT_QA update | The app asks before drawing; best to choose one. |
| GEN-014 | Issue | Shot 33: a hand turns the page with no person named | Closed | Script side | 2_SCRIPT_CONTENT_QA section 2 | Say "no hands visible" or name whose hand. |
| GEN-015 | Suggestion | Say what an unseen presence must not look like (horror shots 17 and 23) | Completed | Generator lessons | 3_TWO_NEW_FILMS_QA script 13 | Add limits such as "no coat, no boots, no face visible". |
| GEN-016 | Suggestion | Keep a locked description of a character in every shot prompt (a blue gem on Pip) | Pending | Script side | 3_TWO_NEW_FILMS_QA lessons 3 |  |
| GEN-017 | Suggestion | Plan shots at 8 s; clips run 7.85 s, so a 3-minute film exports at 3:00.57 | Closed | Known | 3_TWO_NEW_FILMS_QA lessons 6 |  |
| GEN-018 | Bug | The checker cannot fit a short film: seven beats need 7 chapters but each chapter needs at least 10 s for YouTube | Pending | Decide: keep both rules and use 14 or more shots | 4_GENERATOR_TEST_JUNO generator 8 | Not changed in the checker. |
| GEN-019 | Bug | The doubled-title warning ignored drawn: | Completed | Generator, 2026-11-25 | 4_GENERATOR_TEST_JUNO generator 9 | QA-23 to QA-28. |
| GEN-020 | Bug | Structure share warnings could not be met on a short film | Completed | Generator, 2026-11-25 | 4_GENERATOR_TEST_JUNO generator 10 | One-shot beats are tolerated. |
| GEN-021 | Issue | Narrated shots on invented story lines "cite no source" | Completed | Generator, 2026-11-25 | 4_GENERATOR_TEST_JUNO generator 11 | Canon S0 is accepted for fiction. |
| GEN-022 | Improvement | Prop prompts: the object only (12 to 30 words); look notes and genre without "family" or text lines; leaveOut column | Completed | Generator, 2026-11-26 | 4_GENERATOR_TEST_JUNO prop pictures | QA-31; the checker warns with reasons; the Juno project was updated. |
| GEN-023 | Suggestion | Put the generator folder under version control | Completed | Local git, commit 35399bb | Generator folder | Local only by your choice. |
| GEN-024 | Suggestion | Keep a second copy of the generator folder (another drive or cloud folder) | Pending | You: copy it | Generator folder | Protects against a disk failure; git history is on the same disk. |
| GEN-025 | Improvement | Review the generator folder lists APP_CODE_ISSUES.md and CONTENT_SIDE_CHANGES.md and link their open items here | Completed | 2026-11-26: APP-073 to APP-095 and GEN-026 to GEN-035 | Generator folder | Written 18 November 2026; their statuses were not copied here yet. |
| GEN-026 | Improvement | Camera, lens and movement written as preset ids (PRESET_IDS.md; checker stops a label with an error) | Completed | Generator, 18 Nov 2026 | CONTENT_SIDE_CHANGES.md (generator folder) 1 and 2 | Checked on a re-import of Ekadashi. |
| GEN-027 | Issue | Chapter names stay "Chapter N: Title"; the Scene Wall must be on before import | Completed | Generator PUSH_RULES.md | CONTENT_SIDE_CHANGES.md (generator folder) 3 | The name was never the cause (see APP-078). |
| GEN-028 | Improvement | speechStyle is 2 to 4 descriptors; speaking rules go to doDontRules | Completed | Generator, 18 Nov 2026 | CONTENT_SIDE_CHANGES.md (generator folder) 5 |  |
| GEN-029 | Improvement | project.json is never built by hand | Completed | Generator PUSH_RULES.md | CONTENT_SIDE_CHANGES.md (generator folder) 6 |  |
| GEN-030 | Suggestion | Move 6_Push_Report.md into a reports subfolder (removes one harmless "skipped" warning per project) | Needs you | Needs you: say if you want it | CONTENT_SIDE_CHANGES.md (generator folder) 4 | The old copies would have to be deleted by you. |
| GEN-031 | Issue | The hand-built Projects\02_Ekadashi\AppProject from 17 November still holds labels | Needs you | Needs you: decide whether to import over it | CONTENT_SIDE_CHANGES.md (generator folder) 3 | Importing 02_Ekadashi over it brings in the ids and keeps its images; only tested on a scratch project. |
| GEN-032 | Issue | Colours named in a character prompt can drift toward the project palette | Closed | Known; put exact colours in consistencyLocks | CONTENT_SIDE_CHANGES.md (generator folder) 5 |  |
| GEN-033 | Issue | Per-shot "Sources cited" lines are not imported (the app has no per-shot source field) | Closed | Known; they stay in the generator files | CONTENT_SIDE_CHANGES.md (generator folder) 5 |  |
| GEN-034 | Suggestion | Test: adding a niche through the agent, a project in one of the 23 newer niches, a wrong niche name | Pending | Not yet tested | CONTENT_SIDE_CHANGES.md (generator folder) not yet tested |  |
| GEN-035 | Suggestion | Test: replaceShots on import | Pending | Not yet tested | CONTENT_SIDE_CHANGES.md (generator folder) not yet tested |  |
| GEN-036 | Suggestion | Do not write Universe rules that name a creature or thing ("No shot shows danger to the birds"); the app sends them as an Avoid list and the image model can draw what they name | Pending | Add a checker warning and a line in Reference section 4 | 2026-11-26 re-check (latest main 3.2.102, test editor on a copy of the settings): | See APP-105. 2026-11-26 live check (second editor, real image service): the app now drops such rules from picture prompts (APP-105), so the harm is gone; the checker warning is still worth adding. |
