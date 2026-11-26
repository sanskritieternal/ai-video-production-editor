# App: bugs, issues and improvements

What is wrong with, or could be better in, the AI Video Production Editor app. Written from the QA reports in `qa-reports/` and the plans in `future-improvements/` on 2026-11-26.

Statuses: Completed, Pending, Blocked (key), Needs you, On hold, Closed. Types: Bug, Issue, Improvement, Suggestion. Add new rows at the bottom of the table and never reuse an ID. After a change, run `python tracker/build_master.py`. See [README.md](README.md).

| ID | Type | Title | Status | Done in / Needs | Source | Detail |
|---|---|---|---|---|---|---|
| APP-001 | Bug | Values written over several lines in the bible were cut to the first line | Completed | 3.2.31 | 1_APP_SYSTEM_QA bug 1 | Indented continuation lines are folded in; test added. |
| APP-002 | Bug | False warning "The shots file says 1 shots but 38 were found" | Completed | 3.2.31 | 1_APP_SYSTEM_QA bug 2 | Not tried again live; the Juno import showed no warning. |
| APP-003 | Bug | A comma list ending "no people, no text" was sent as an Avoid list; 10 of 13 reference pictures wrong | Completed | 3.2.30 | 1_APP_SYSTEM_QA bug 3 | Verified: all 11 pictures made again matched. |
| APP-004 | Bug | The character baseAge was ignored (the Seeker looked 55 to 60) | Completed | 3.2.31 | 1_APP_SYSTEM_QA bug 4 | Verified live 2026-11-26: the prompt has "looks about 8 years old, not older"; the Juno picture is a child of about 8. |
| APP-005 | Bug | The image model added text that is in no file on banner cards ("FLAME & WATER STUDIO") | Completed | 3.2.31, 3.2.96 | 1_APP_SYSTEM_QA bug 5 | Prompt fix in 3.2.31; a second clean-up pass for card plates in 3.2.96 (APP-045). |
| APP-006 | Bug | A prop was attached to a title-card shot that lists no products | Completed | 3.2.31, 3.2.92 | 1_APP_SYSTEM_QA bug 6 | Cards with quoted words no longer pull props from free text; matching reworked in 3.2.92 (APP-041). |
| APP-007 | Bug | Universe rules, genre, era and lore terms never reached a frame prompt | Completed | 3.2.31 | 1_APP_SYSTEM_QA bug 7 | "No ..." items go to the never-show list; short genre, tone and era labels join the look. Lore terms are not sent, on purpose. |
| APP-008 | Bug | Music, SFX and transition cues were dropped by the importer | Completed | 3.2.31 | 1_APP_SYSTEM_QA bug 8 | Kept as notes, with fields and buttons (APP-052). Real music and effects need the Replicate / Lyria key (APP-062). |
| APP-009 | Bug | The video model added ambience or speech on clips with no narration | Completed | 3.2.31 | 1_APP_SYSTEM_QA bug 9 | Verified live 2026-11-26: prompt "Audio: quiet natural ambience only. Avoid: movement, speech, music"; the new clip has no speech, level about -37 dBFS. Not judged by ear. |
| APP-010 | Issue | About 15 clips peak at 0 dB | Completed | 3.2.31, 3.2.32 | 1_APP_SYSTEM_QA bug 10 | Raw model output. Remove clip sound and a peak limiter were built (APP-061); checked on copies of real clips. |
| APP-011 | Issue | A hand appears in shot 33 although no person is named | Closed | Model behaviour | 1_APP_SYSTEM_QA bug 11 | Script side: say "no hands visible" (GEN-014). |
| APP-012 | Bug | The narrator voice differs from clip to clip | Blocked (key) | ElevenLabs key (or Gemini voice) | 1_APP_SYSTEM_QA bug 12 | Reduced: every narrated clip carries one fixed voice profile. The machine check found one narrator pitch over four clips. The real fix is a recorded voiceover from one voice. Not heard by ear. |
| APP-013 | Bug | The Concept page did not follow the work (a reference rendering on another tab) | Completed | 3.2.31 | 1_APP_SYSTEM_QA observations |  |
| APP-014 | Bug | The Scene Wall message always said "off" | Completed | 3.2.31 | 1_APP_SYSTEM_QA observations | Now says "on but has no scenes yet" or "off" correctly. |
| APP-015 | Bug | A reference picture was lost on forced close | Completed | 3.2.31 | 1_APP_SYSTEM_QA observations | The project is saved right after each reference, frame or video render. |
| APP-016 | Bug | project_open said "Editor unreachable: ECONNRESET" while the project reloaded | Completed | 3.2.31 | 1_APP_SYSTEM_QA observations | The message now says the call probably went through. |
| APP-017 | Bug | A cancelled job still listed shots as "rendering" | Completed | 3.2.31 | 1_APP_SYSTEM_QA observations |  |
| APP-018 | Issue | Video model badge "Fixture verified": confirm the custom video mapping points at the VEO Studio API | Needs you | You: check Settings | 1_APP_SYSTEM_QA observations |  |
| APP-019 | Issue | Shot 7 frame saved as PNG | Closed | Harmless | 1_APP_SYSTEM_QA observations |  |
| APP-020 | Improvement | Lore term types: a "Concept or idea" type (Vata, Pitta, Kapha, Agni) | Completed | 3.2.31 | 1_APP_SYSTEM_QA gaps |  |
| APP-021 | Improvement | Documentary and real-world chips and a "Real-World Documentary" template | Completed | 3.2.31 | 1_APP_SYSTEM_QA gaps |  |
| APP-022 | Improvement | Moodboard: 14 categories with imported sticky notes | Completed | 3.2.31 | 1_APP_SYSTEM_QA gaps | Page checked 2026-11-26: 14 categories plus Uncategorized, imported notes present. |
| APP-023 | Improvement | YouTube extras: a place (Publish details) and an import from the Extras file | Completed | 3.2.31 | 1_APP_SYSTEM_QA gaps | The thumbnail prompt import was checked live on the horror project. |
| APP-024 | Suggestion | Lore form asks for details, on-screen look and an example line that a plain glossary lacks | Closed | Left as is (optional fields) | 1_APP_SYSTEM_QA gaps |  |
| APP-025 | Improvement | Look tab: checked in the app | Completed | 2026-11-26 | 1_APP_SYSTEM_QA gaps | Opens under World rules and lore; 150 library looks in 12 categories; up to 4 can be picked. |
| APP-026 | Bug | No text provider worked unless Codex, Gemini or a local server was set up | Completed | 3.2.40, 3.2.42 | 3_TWO_NEW_FILMS_QA app 1 | Claude Code can be chosen as the text provider; any chosen CLI agent is accepted. |
| APP-027 | Bug | A signed-out text provider failed slowly and the reason was off-screen | Completed | 3.2.41 | 3_TWO_NEW_FILMS_QA app 2 | Fails at once with how to sign in; the page scrolls to the banner. |
| APP-028 | Bug | A transition the export cannot draw stopped the whole export ("Dip to White") | Completed | 3.2.38 | 3_TWO_NEW_FILMS_QA app 3 | Exports as a Cross Fade of the same length, with a note. |
| APP-029 | Bug | The Export page kept the range and file name of another project | Completed | 3.2.40 | 3_TWO_NEW_FILMS_QA app 4 | Opening a different project resets them. |
| APP-030 | Bug | "Who speaks the narration?" appeared even after Voice was set to "No voice" | Completed | 3.2.42 | 3_TWO_NEW_FILMS_QA app 5 | Checked live. |
| APP-031 | Bug | Marketing: linked concepts and shots incomplete; thumbnail brief empty after import | Completed | 3.2.41 | 3_TWO_NEW_FILMS_QA app 6 | All 16 concepts and 23 shots listed. The thumbnail prompt is copied on import (unit tests; projects imported before the fix were not changed). |
| APP-032 | Bug | Character reference pictures held bystanders | Completed | 3.2.42 | 3_TWO_NEW_FILMS_QA app 7 | One-character rule; checked live on Elias. |
| APP-033 | Issue | Continuity drift between clips is not flagged (a blue gem on Pip, Bolt changing shape) | Blocked (key) | Gemini key (continuity review) | 3_TWO_NEW_FILMS_QA app 8; 4_GENERATOR_TEST_JUNO app 2 | Bolt differed in Juno shots 5, 10, 11 and 13. Needs the Gemini continuity review. |
| APP-034 | Bug | Check sound and Export failed on every freshly filmed clip until the project was reopened | Completed | 3.2.39 | 3_TWO_NEW_FILMS_QA app 9 | Checked live on the Juno film. |
| APP-035 | Bug | Autosave left changes unsaved for a minute or more | Completed | 3.2.41 | 3_TWO_NEW_FILMS_QA app 10 | A save that came too soon now retries; checked live. |
| APP-036 | Issue | The package import noted "Continuity context" as lost 23 times | Completed | 3.2.42 | 3_TWO_NEW_FILMS_QA app 11 | "Auto" is no longer reported. |
| APP-037 | Bug | A prop picture held people | Completed | 3.2.91, 3.2.98 | 4_GENERATOR_TEST_JUNO app 1 | Several word fixes failed; 3.2.98 builds the prop prompt like the character prompt. Verified live 2026-11-26: bell, nest and handbell twice each, all one object on a plain backdrop. |
| APP-038 | Bug | Extra pigeons in the bell-room frames (shots 5 to 7) | Pending | Recheck after 3.2.98 | 4_GENERATOR_TEST_JUNO app 4 | Not asked for by the prompts. The never-show list named birds; 3.2.98 changed how that list is used for objects. The frames were not made again. |
| APP-039 | Issue | A "1 failed" label in the page header after references and frames | Closed | Could not be reproduced | 4_GENERATOR_TEST_JUNO app 5 | Reopen if seen again. |
| APP-040 | Bug | Shot descriptions kept "STATUS: Planned, unrendered." after filming | Completed | 3.2.92 | 4_GENERATOR_TEST_JUNO app 6 | Dropped on import; checked live. |
| APP-041 | Bug | A reference was attached to a shot by shared description or style words | Completed | 3.2.92 | 4_GENERATOR_TEST_JUNO app 3 and 12 | Matching by name or tags only; checked live on shot 2. |
| APP-042 | Bug | The Export file name came from the folder name | Completed | 3.2.92 | 4_GENERATOR_TEST_JUNO app 7 | Now the project title; checked live. |
| APP-043 | Bug | "Place text cards" found no card in a generated project | Completed | 3.2.92 | 4_GENERATOR_TEST_JUNO app 13 | The CARD: line and its drawn: value are read on import; checked live. |
| APP-044 | Bug | "Generate again" reused the old picture | Completed | 3.2.92 | 4_GENERATOR_TEST_JUNO app 14 | New "Start over from the text" in the card menu. |
| APP-045 | Bug | The model painted lettering on a card plate | Completed | 3.2.96 | 4_GENERATOR_TEST_JUNO app 15 | A second pass takes every word out of the plate; checked live. |
| APP-046 | Bug | Export to Timeline added the clips again instead of replacing them | Completed | 3.2.96 | 4_GENERATOR_TEST_JUNO app 16 | Asks "Replace those clips / Add after"; checked live. |
| APP-047 | Bug | An app card did not warn when the picture was not made as a plate | Completed | 3.2.96 | 4_GENERATOR_TEST_JUNO app 17 | Unit-tested; the live shot had a plate so no question appeared. |
| APP-048 | Bug | The export used the first clip of a shot filmed again | Completed | 3.2.96 | 4_GENERATOR_TEST_JUNO fixed afterwards | The numbered file (shot_NN_video_vN) is used now; checked live. |
| APP-049 | Improvement | Leave out field and exact-prompt panel on prop and product cards | Completed | 3.2.98 | 4_GENERATOR_TEST_JUNO prop pictures | The Leave out field was only unit-tested (APP-050). |
| APP-050 | Issue | Prop pictures: other styles and image services, the Leave out field live, a project with many props | Pending | Test when convenient | 4_GENERATOR_TEST_JUNO not covered | Only the Juno look and VEO Studio were tried. |
| APP-051 | Issue | The 47 older looks (3.2.90) were not rendered in a project | Pending | Test when convenient | future-improvements/26-look-render-test | Only Nature Documentary Wide and Cold War Spy Grain were rendered. |
| APP-052 | Improvement | Music, sound-effect and transition fields on the shot card (01) | Completed | 3.2.31 | future-improvements/01-shot-card-cue-fields | Real music and effects not made (key, APP-062). |
| APP-053 | Improvement | Title and chapter cards drawn by the app (02) | Completed | 3.2.31 to 3.2.96 | future-improvements/02-text-cards-drawn-by-app | Place text cards checked live; see APP-043 to APP-047. |
| APP-054 | Improvement | One narrator voice across every clip (03) | Blocked (key) | ElevenLabs or Gemini voice key | future-improvements/03-single-narrator-voice | Panel and warning built; recording not tried. |
| APP-055 | Improvement | An import report that lists what was not read (04) | Completed | 3.2.31 | future-improvements/04-import-skipped-report | Unit-tested only; the import has no screen. |
| APP-056 | Improvement | Automatic checks after each render (05) | Completed | 3.2.31 | future-improvements/05-post-render-auto-checks | Check sound works. Check frames needs a Gemini key (APP-062). |
| APP-057 | Improvement | A job page with a thumbnail per shot (06) | Completed | 3.2.31 | future-improvements/06-job-page | Running-batch states were not seen on the first check. |
| APP-058 | Improvement | Cost and time estimate before a big batch (07) | Completed | 3.2.31 | future-improvements/07-cost-time-estimate | A later run estimated 1 h 18 min for a film that took 2 h 20 min (report 3): the estimate is optimistic. |
| APP-059 | Improvement | Disk-space warning before long renders (08) | Completed | 3.2.31 | future-improvements/08-disk-space-warning | Unit-tested only. |
| APP-060 | Improvement | Contact-sheet view and frame-versus-video compare (09) | Completed | 3.2.31 | future-improvements/09-contact-sheet-view |  |
| APP-061 | Improvement | Per-clip audio switch and a loudness limiter (10) | Completed | 3.2.32 | future-improvements/10-per-clip-audio-and-limiter |  |
| APP-062 | Issue | Features that cannot be tested without keys: real music and effects, Record narrator, Check frames, the Gemini continuity review, Marketing images | Blocked (key) | Gemini, ElevenLabs, Replicate / Lyria keys | 3_TWO_NEW_FILMS_QA not tested | See APP-012, APP-033, APP-054. |
| APP-063 | Improvement | Moodboard text fields (11) and a YouTube upload details page (12) | Completed | 3.2.31 | future-improvements/11-moodboard-text-fields | See APP-022 and APP-023. |
| APP-064 | Improvement | Keep the editor awake during batches (13) | Completed | 3.2.31 | future-improvements/13-keep-awake-during-batches | Unit-tested only. |
| APP-065 | Improvement | Voice from clips: one locked voice per character (14) | On hold | On hold (your choice) | future-improvements/14-voice-from-clips-character-voices |  |
| APP-066 | Improvement | Deeper Genre, Tone, Era and Technology chips (15 to 18) | Completed | 3.2.88 | future-improvements/15-deeper-world-genre-chips |  |
| APP-067 | Improvement | More world templates, region, faction and place presets (19 to 23) | Completed | 3.2.89 | future-improvements/19-more-world-templates |  |
| APP-068 | Improvement | More visual looks with groups and search (24, 25) | Completed | 3.2.90, 3.2.93, 3.2.94 | future-improvements/24-visual-look-library | Pictures for the looks in 3.2.93; look fixes in 3.2.95. |
| APP-069 | Improvement | Generate buttons for the character sheet Look tab (27) | Completed | 3.2.100 | future-improvements/27-character-sheet-generate-buttons | Character sheet pictures no longer bloat the project file. |
| APP-070 | Suggestion | Listen to the Juno film by ear (the machine check heard every narrated line, but not whether a voice stays the same person) | Needs you | You: listen | 4_GENERATOR_TEST_JUNO listening check |  |
| APP-071 | Issue | Tags v3.2.50 to v3.2.84 do not exist (built before the tag-every-build rule) | Closed | Not added after the fact | RELEASE_PROCESS.md | Tags v3.2.88, v3.2.89 and v3.2.97 mark release commits that were never packaged; their messages say so. |
| APP-072 | Suggestion | Remove old worktrees of broken builds (ai-video-build-3.2.26, 3.2.90, 3.2.93) | Pending | Housekeeping; ask first | git worktree list | 3.2.90 and 3.2.93 were broken packages (see the corrected tags). |
