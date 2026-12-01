# D. AI_CHARACTER_SHEET_MASTER_FRAMEWORK.md: coverage tables

Source: `F:\AI video improvement\AI_CHARACTER_SHEET_MASTER_FRAMEWORK.md`, 24,033 bytes, 1,185 lines, 30 sections. The summary and the gaps are in the main report ([../reference-files-coverage-2026-12-01.md](../reference-files-coverage-2026-12-01.md)). This file holds only the generated tables: the totals per section (data items, then process items) and one row per item. "Not covered by decision" here means outside the plan that was approved (plan 31, item 7: skip the rest of the framework's 200-odd fields); it does not mean each field was rejected one by one. Every "reason" is read from the plan, the tracker or the code; nothing was run live.

| Section | Items | Covered | Covered differently | Not by decision | Not, no reason |
|---|---|---|---|---|---|
| 2. Character Identity | 19 | 3 | 4 | 12 | 0 |
| 3. Character Classification | 24 | 0 | 13 | 11 | 0 |
| 4. Physical Appearance | 34 | 2 | 14 | 18 | 0 |
| 5. Facial Identity | 36 | 0 | 4 | 32 | 0 |
| 6. Hair & Head Design | 22 | 0 | 0 | 22 | 0 |
| 7. Character Recognition Signature | 23 | 14 | 9 | 0 | 0 |
| 8. Personality & Psychology | 36 | 2 | 27 | 7 | 0 |
| 9. Voice & Speech Identity | 34 | 6 | 26 | 2 | 0 |
| 10. Clothing & Wardrobe System | 40 | 10 | 7 | 23 | 0 |
| 11. Accessories & Props | 28 | 7 | 19 | 2 | 0 |
| 12. Pose & Body Language | 31 | 13 | 18 | 0 | 0 |
| 13. Facial Expressions & Emotion Library | 41 | 32 | 5 | 4 | 0 |
| 14. Relationships & Social Network | 29 | 21 | 8 | 0 | 0 |
| 15. Background & History | 17 | 1 | 16 | 0 | 0 |
| 16. Skills, Abilities & Powers | 33 | 0 | 0 | 0 | 33 |
| 17. Environment & Habitat | 17 | 0 | 15 | 0 | 2 |
| 18. Character Behavior & Interaction Rules | 28 | 3 | 3 | 22 | 0 |
| 19. Visual Style & Art Direction | 40 | 21 | 15 | 4 | 0 |
| 20. Character Continuity & AI Generation Control | 51 | 30 | 13 | 2 | 6 |
| 21. Character Production & Management | 37 | 8 | 12 | 0 | 17 |
| 22. Character Sheet Visual Reference Pack | 28 | 11 | 14 | 0 | 3 |
| **Total, data items (sections 2 to 22)** | **648** | **184** | **242** | **161** | **61** | | Section | Items | Covered | Covered differently | Not by decision | Not, no reason |
|---|---|---|---|---|---|
| 1. Overview | 8 | 6 | 1 | 0 | 1 |
| 23. Recommended AI Character Architecture | 20 | 6 | 12 | 1 | 1 |
| 24. Five-Layer Character Intelligence Model | 5 | 2 | 3 | 0 | 0 |
| 25. Recommended Character Creation Workflow | 20 | 10 | 9 | 0 | 1 |
| 26. Recommended Character Sheet Minimum vs. Advanced | 33 | 13 | 14 | 5 | 1 |
| 27. Master Character Prompt Assembly | 19 | 12 | 6 | 0 | 1 |
| 28. Character Continuity Checklist | 14 | 4 | 9 | 1 | 0 |
| 29. Glossary | 14 | 9 | 5 | 0 | 0 |
| 30. Framework Summary | 17 | 7 | 8 | 1 | 1 |
| **Total, process and idea items** | **150** | **69** | **67** | **8** | **6** | | # | Item | Status | Where in app | Reason or note |
|---|---|---|---|---|
| 1 | [2.] Character ID | Covered | ReferenceItem.id, types.ts:1357 | Bible code CH-NAME / DV-NAME (bibleFields.ts). |
| 2 | [2.] Character Name | Covered | name, sheet title |  |
| 3 | [2.] Full Name | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 4 | [2.] Alternate Names | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 5 | [2.] Nickname | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 6 | [2.] Character Type | Not covered by decision | - | "Type" in the app means character, environment, product or prop (types.ts:1357), not human/robot/deity. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 7 | [2.] Species | Not covered by decision | - | Only a word hint: robot, alien, animal and similar words make the base picture wear the first outfit (OUTFIT_BASE_HINT_REGEX, PH:1724). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 8 | [2.] Gender Presentation | Covered differently | voiceType man/woman/boy/girl, types.ts:1412 | Voice only; the look is free text. |
| 9 | [2.] Age | Covered | baseAge (number), PH:18721; prompt line PH:1691 | "The person looks about N years old, not older"; age variants derive from it. |
| 10 | [2.] Date of Birth | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 11 | [2.] Place of Birth | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 12 | [2.] Nationality / Origin | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 13 | [2.] Cultural Background | Not covered by decision | - | Backstory exists; no cultural field. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 14 | [2.] Character Role | Not covered by decision | - | Only the voiceOnly flag (a narrator never shown), types.ts:1424. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 15 | [2.] Archetype | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 16 | [2.] Universe / World | Covered differently | worldbuilding.universeName, types.ts:1258 | Project-level world, not per character. |
| 17 | [2.] Project / Series | Covered differently | The project itself | No series or project link on the character. |
| 18 | [2.] Character Status | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 19 | [2.] Character Version | Covered differently | imageVersions and Change history, Versions tab PH:3959, 3998 | Picture versions and change entries; no character version number. |
| 20 | [3.1] Human | Not covered by decision | - | No picker; a person is the default assumption (peopleRuleFor, referencePromptRules.ts:23). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 21 | [3.1] Deity | Covered differently | Bible code prefix DV-, bibleFields.ts | Id prefix only. |
| 22 | [3.1] Mythological Character | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 23 | [3.1] Animal | Covered differently | Word hint only, PH:1724 | No type picker; the word in the text switches the base picture to "first outfit" mode. |
| 24 | [3.1] Anthropomorphic Animal | Covered differently | Word hint only, PH:1724 | No type picker; the word in the text switches the base picture to "first outfit" mode. |
| 25 | [3.1] Fantasy Creature | Covered differently | Word hint only, PH:1724 | No type picker; the word in the text switches the base picture to "first outfit" mode. |
| 26 | [3.1] Supernatural Entity | Covered differently | Word hint only, PH:1724 | No type picker; the word in the text switches the base picture to "first outfit" mode. |
| 27 | [3.1] Robot | Covered differently | Word hint only, PH:1724 | No type picker; the word in the text switches the base picture to "first outfit" mode. |
| 28 | [3.1] Android | Covered differently | Word hint only, PH:1724 | No type picker; the word in the text switches the base picture to "first outfit" mode. |
| 29 | [3.1] Alien | Covered differently | Word hint only, PH:1724 | No type picker; the word in the text switches the base picture to "first outfit" mode. |
| 30 | [3.1] Spirit | Covered differently | Word hint only, PH:1724 | No type picker; the word in the text switches the base picture to "first outfit" mode. |
| 31 | [3.1] Historical Character | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 32 | [3.1] Fictional Character | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 33 | [3.1] Nature Entity | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 34 | [3.1] Hybrid Character | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 35 | [3.1] Other | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 36 | [3.2] Primary Category | Covered differently | ReferenceItem.type, types.ts:1357 | Only character / environment / product / prop. |
| 37 | [3.2] Secondary Category | Covered differently | tags, types.ts | Free tags. |
| 38 | [3.2] Genre | Covered differently | Project genre (worldbuilding) | Project-level. |
| 39 | [3.2] Character Function | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 40 | [3.2] Narrative Importance | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 41 | [3.2] Main Character / Supporting Character / Antagonist / Background Character | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 42 | [3.2] Recurring / One-Time Character | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 43 | [3.2] Audience / Age Rating (project-level guidance, where applicable) | Covered differently | StoryBible.targetAudience, types.ts:1323 | Project-level. |
| 44 | [4.1] Height | Covered differently | scaleReferenceNote, Look tab PH:3501 | Scale notes (height, proportions, comparison object); makes a measuring picture. |
| 45 | [4.1] Weight (optional) | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 46 | [4.1] Body Type | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 47 | [4.1] Body Proportion | Covered differently | scaleReferenceNote, PH:3501 | Proportions written as notes. |
| 48 | [4.1] Shoulder Width | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 49 | [4.1] Torso Structure | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 50 | [4.1] Arm Length | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 51 | [4.1] Leg Length | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 52 | [4.1] Neck Length | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 53 | [4.1] Posture | Covered differently | gestureNotes ("posture"), PH:2910 |  |
| 54 | [4.1] Body Silhouette | Covered differently | designNotes ("silhouette"), PH:3012 |  |
| 55 | [4.1] Physical Build | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 56 | [4.1] Distinctive Body Features | Covered differently | Consistency locks (Body group), CL:19 | Written as a lock. |
| 57 | [4.2] Skin Tone | Not covered by decision | - | Only the Skin lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 58 | [4.2] Skin Undertone | Not covered by decision | - | Only the Skin lock group. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 59 | [4.2] Skin Texture | Not covered by decision | - | Only the Skin lock group. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 60 | [4.2] Freckles | Covered differently | Consistency locks (Skin group) | Written as a lock. |
| 61 | [4.2] Scars | Covered differently | Consistency locks | Tool example: "scar over left eyebrow" (projectAgentTools.ts). |
| 62 | [4.2] Birthmarks | Covered differently | Consistency locks |  |
| 63 | [4.2] Wrinkles | Not covered by decision | - | Only the Skin lock group. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 64 | [4.2] Beauty Marks | Covered differently | Consistency locks |  |
| 65 | [4.2] Other Distinctive Details | Covered differently | Consistency locks / signature |  |
| 66 | [4.2] Fur | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 67 | [4.2] Feathers | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 68 | [4.2] Scales | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 69 | [4.2] Shell | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 70 | [4.2] Metallic Surface | Covered differently | Material swatches, Look tab PH:3411 | Flat close-up per material (metal is in MATERIAL_WORDS). |
| 71 | [4.2] Stone Texture | Covered differently | Material swatches, PH:3411 | stone is in MATERIAL_WORDS. |
| 72 | [4.2] Magical Surface | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 73 | [4.2] Other | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 74 | [4.3] Stable body proportions | Covered | Body lock group + scale reference, CL:19, PH:3501 |  |
| 75 | [4.3] Stable defining marks | Covered | Consistency locks and notes, PH:3054 | Locks go into every picture prompt (PH:1699). |
| 76 | [4.3] Allowed age or physical changes | Covered differently | baseAge + age variants | Age change by generating variants; no allowed-change list. |
| 77 | [4.3] Changes requiring explicit approval | Covered differently | Change history scopes + lock states, characterHistory.ts, characterLocks.ts | No approval step. |
| 78 | [5.1] Face Shape | Not covered by decision | - | Only the Face lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 79 | [5.1] Forehead | Not covered by decision | - | Only the Face lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 80 | [5.1] Jawline | Not covered by decision | - | Only the Face lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 81 | [5.1] Chin | Not covered by decision | - | Only the Face lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 82 | [5.1] Cheekbones | Not covered by decision | - | Only the Face lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 83 | [5.1] Facial Proportions | Not covered by decision | - | Only the Face lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 84 | [5.1] Facial Symmetry | Not covered by decision | - | Only the Face lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 85 | [5.1] Distinctive Facial Features | Covered differently | Face lock + recognition signature |  |
| 86 | [5.2] Eye Shape | Not covered by decision | - | Only the Eyes lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 87 | [5.2] Eye Size | Not covered by decision | - | Only the Eyes lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 88 | [5.2] Eye Color | Not covered by decision | - | Only the Eyes lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 89 | [5.2] Iris Pattern | Not covered by decision | - | Only the Eyes lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 90 | [5.2] Pupil Shape | Not covered by decision | - | Only the Eyes lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 91 | [5.2] Eye Spacing | Not covered by decision | - | Only the Eyes lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 92 | [5.2] Eyelid Structure | Not covered by decision | - | Only the Eyes lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 93 | [5.2] Eyebrow Shape | Not covered by decision | - | Only the Eyes lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 94 | [5.2] Eyebrow Thickness | Not covered by decision | - | Only the Eyes lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 95 | [5.2] Gaze Characteristics | Not covered by decision | - | Only the Eyes lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 96 | [5.2] Eye Details | Covered differently | Eyes lock group, CL:19 |  |
| 97 | [5.3] Nose Shape | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 98 | [5.3] Nose Size | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 99 | [5.3] Bridge Shape | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 100 | [5.3] Tip Shape | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 101 | [5.3] Nostril Structure | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 102 | [5.4] Lip Shape | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 103 | [5.4] Lip Size | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 104 | [5.4] Lip Color | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 105 | [5.4] Mouth Proportion | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 106 | [5.4] Smile Characteristics | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 107 | [5.5] Facial Hair | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 108 | [5.5] Beard Style | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 109 | [5.5] Mustache | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 110 | [5.5] Sideburns | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 111 | [5.5] Teeth | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 112 | [5.5] Facial Marks | Covered differently | Consistency locks | Marks as a lock. |
| 113 | [5.5] Other Distinctive Details | Covered differently | Consistency locks / signature |  |
| 114 | [6.1] Hair Color | Not covered by decision | - | Only the Hair lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 115 | [6.1] Hair Length | Not covered by decision | - | Only the Hair lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 116 | [6.1] Hair Texture | Not covered by decision | - | Only the Hair lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 117 | [6.1] Hair Density | Not covered by decision | - | Only the Hair lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 118 | [6.1] Hair Style | Not covered by decision | - | Only the Hair lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 119 | [6.1] Hairline | Not covered by decision | - | Only the Hair lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 120 | [6.1] Parting | Not covered by decision | - | Only the Hair lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 121 | [6.1] Flyaway Hair | Not covered by decision | - | Only the Hair lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 122 | [6.1] Hair Accessories | Not covered by decision | - | Only the Hair lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 123 | [6.1] Hair Movement | Not covered by decision | - | Only the Hair lock group (CL:19). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 124 | [6.2] Fur Color / Pattern / Length | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 125 | [6.2] Ear Shape / Size / Position | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 126 | [6.2] Horns | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 127 | [6.2] Antlers | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 128 | [6.2] Crest | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 129 | [6.2] Mane | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 130 | [6.2] Whiskers | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 131 | [6.2] Tail | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 132 | [6.2] Head Shape | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 133 | [6.2] Head Ornamentation | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 134 | [6.2] Crown / Halo / Headgear | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 135 | [6.2] Other Species-Specific Features | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 136 | [7.1] Primary Recognition Feature | Covered | recognitionSignature, Look tab PH:3043; first in every picture prompt PH:1695 | Built 3.2.127. |
| 137 | [7.1] Secondary Recognition Feature | Covered differently | recognitionSignature, Look tab PH:3043 | One free line, not one field per item (plan 31 item 5: "One short field"). |
| 138 | [7.1] Signature Color | Covered differently | recognitionSignature, Look tab PH:3043 | Plus the "Signature colours" lock group. One free line, not one field per item (plan 31 item 5: "One short field"). |
| 139 | [7.1] Signature Accessory | Covered differently | recognitionSignature, Look tab PH:3043 | Plus the "Accessories" lock group. One free line, not one field per item (plan 31 item 5: "One short field"). |
| 140 | [7.1] Signature Clothing | Covered differently | recognitionSignature, Look tab PH:3043 | Plus the "Costume" lock group. One free line, not one field per item (plan 31 item 5: "One short field"). |
| 141 | [7.1] Signature Facial Feature | Covered differently | recognitionSignature, Look tab PH:3043 | Plus the "Face" lock group. One free line, not one field per item (plan 31 item 5: "One short field"). |
| 142 | [7.1] Signature Silhouette | Covered differently | recognitionSignature, Look tab PH:3043 | One free line, not one field per item (plan 31 item 5: "One short field"). |
| 143 | [7.1] Signature Pose | Covered differently | recognitionSignature, Look tab PH:3043 | One free line, not one field per item (plan 31 item 5: "One short field"). |
| 144 | [7.1] Signature Symbol | Covered differently | recognitionSignature, Look tab PH:3043 | One free line, not one field per item (plan 31 item 5: "One short field"). |
| 145 | [7.1] Unique Mark | Covered differently | recognitionSignature, Look tab PH:3043 | One free line, not one field per item (plan 31 item 5: "One short field"). |
| 146 | [7.2] Face | Covered | LOCK_GROUPS quick-add chip, CL:19, PH:3054 | Face |
| 147 | [7.2] Hair | Covered | LOCK_GROUPS quick-add chip, CL:19, PH:3054 | Hair |
| 148 | [7.2] Eyes | Covered | LOCK_GROUPS quick-add chip, CL:19, PH:3054 | Eyes |
| 149 | [7.2] Body | Covered | LOCK_GROUPS quick-add chip, CL:19, PH:3054 | Body |
| 150 | [7.2] Skin / Surface | Covered | LOCK_GROUPS quick-add chip, CL:19, PH:3054 | Skin (framework: Skin / Surface) |
| 151 | [7.2] Costume (when locked for a scene) | Covered | LOCK_GROUPS quick-add chip, CL:19, PH:3054 | Costume |
| 152 | [7.2] Signature Colors | Covered | LOCK_GROUPS quick-add chip, CL:19, PH:3054 | Signature colours |
| 153 | [7.2] Accessories | Covered | LOCK_GROUPS quick-add chip, CL:19, PH:3054 | Accessories |
| 154 | [7.2] Species-Specific Features | Covered | LOCK_GROUPS quick-add chip, CL:19, PH:3054 | Species features |
| 155 | [7.2] Locked | Covered | LOCK_STATES, CL:11; state picker PH:3054 | Locked (default; old locks read as Locked) |
| 156 | [7.2] Flexible | Covered | LOCK_STATES, CL:11; state picker PH:3054 | Flexible (left out of prompts) |
| 157 | [7.2] Scene-Dependent | Covered | LOCK_STATES, CL:11; state picker PH:3054 | Scene-dependent ("keep the same within one scene") |
| 158 | [7.2] Not Applicable | Covered | LOCK_STATES, CL:11; state picker PH:3054 | Not applicable (left out of prompts) |
| 159 | [8.1] Primary Personality | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 160 | [8.1] Secondary Personality | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 161 | [8.1] Dominant Traits | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 162 | [8.1] Positive Traits | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 163 | [8.1] Negative Traits | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 164 | [8.1] Strengths | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 165 | [8.1] Weaknesses | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 166 | [8.1] Emotional Stability | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 167 | [8.1] Temperament | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 168 | [8.1] Intelligence | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 169 | [8.1] Wisdom | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 170 | [8.1] Curiosity | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 171 | [8.1] Confidence | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 172 | [8.1] Humility | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 173 | [8.1] Patience | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 174 | [8.1] Discipline | Covered differently | personalityNotes, Bio tab PH:2889 | One free-text field "Personality & emotional tone", not split. Stored, shown to the chat agent and the bible; no code found that puts it into picture or video prompts. |
| 175 | [8.2] Core Beliefs | Covered differently | personalityNotes / characterGoals, Bio tab PH:2889, 2931 | Free text only, no separate field. |
| 176 | [8.2] Values | Covered differently | personalityNotes / characterGoals, Bio tab PH:2889, 2931 | Free text only, no separate field. |
| 177 | [8.2] Motivations | Covered | characterGoals, Bio tab PH:2931 | "Needs, goals, or motivations". |
| 178 | [8.2] Desires | Covered differently | characterGoals, PH:2931 | Same field. |
| 179 | [8.2] Goals | Covered | characterGoals, PH:2931 |  |
| 180 | [8.2] Fears | Covered differently | personalityNotes / characterGoals, Bio tab PH:2889, 2931 | Free text only, no separate field. |
| 181 | [8.2] Insecurities | Covered differently | personalityNotes / characterGoals, Bio tab PH:2889, 2931 | Free text only, no separate field. |
| 182 | [8.2] Internal Conflicts | Covered differently | personalityNotes / characterGoals, Bio tab PH:2889, 2931 | Free text only, no separate field. |
| 183 | [8.2] External Conflicts | Covered differently | personalityNotes / characterGoals, Bio tab PH:2889, 2931 | Free text only, no separate field. |
| 184 | [8.2] Moral Compass | Covered differently | personalityNotes / characterGoals, Bio tab PH:2889, 2931 | Free text only, no separate field. |
| 185 | [8.2] Decision-Making Style | Covered differently | personalityNotes / characterGoals, Bio tab PH:2889, 2931 | Free text only, no separate field. |
| 186 | [8.2] Psychological Triggers | Covered differently | personalityNotes / characterGoals, Bio tab PH:2889, 2931 | Free text only, no separate field. |
| 187 | [8.2] Emotional Vulnerability | Covered differently | personalityNotes / characterGoals, Bio tab PH:2889, 2931 | Free text only, no separate field. |
| 188 | [8.3] Introvert ↔ Extrovert | Not covered by decision | - | No scales; can only be written as words in personality notes. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 189 | [8.3] Calm ↔ Energetic | Not covered by decision | - | No scales; can only be written as words in personality notes. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 190 | [8.3] Serious ↔ Playful | Not covered by decision | - | No scales; can only be written as words in personality notes. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 191 | [8.3] Logical ↔ Emotional | Not covered by decision | - | No scales; can only be written as words in personality notes. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 192 | [8.3] Gentle ↔ Aggressive | Not covered by decision | - | No scales; can only be written as words in personality notes. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 193 | [8.3] Cautious ↔ Adventurous | Not covered by decision | - | No scales; can only be written as words in personality notes. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 194 | [8.3] Reserved ↔ Expressive | Not covered by decision | - | No scales; can only be written as words in personality notes. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 195 | [9.1] Voice ID | Covered | voiceProfile.voice / elevenLabsVoiceId, Voice page, characterVoice.ts:66 | Voice locked per character (APP-145, 3.2.122). |
| 196 | [9.1] Voice Gender Presentation (if applicable) | Covered | voiceType man/woman/boy/girl, types.ts:1412 |  |
| 197 | [9.1] Perceived Age | Covered differently | voiceType (boy/girl vs man/woman) + baseAge |  |
| 198 | [9.1] Voice Type | Covered differently | voiceNotes, Bio tab PH:2896 | Free text "Voice, accent, cadence" (bible: start with Man, Woman, Boy or Girl); used by the narration prompt (videoNarrationPrompt.ts:181). |
| 199 | [9.1] Pitch | Covered | voiceProfile.pitch, characterVoice.ts:70 | A speech-engine pitch setting. |
| 200 | [9.1] Pitch Range | Not covered by decision | - | Only a single pitch number. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 201 | [9.1] Timbre | Covered differently | voiceNotes, Bio tab PH:2896 | Free text "Voice, accent, cadence" (bible: start with Man, Woman, Boy or Girl); used by the narration prompt (videoNarrationPrompt.ts:181). |
| 202 | [9.1] Resonance | Covered differently | voiceNotes, Bio tab PH:2896 | Free text "Voice, accent, cadence" (bible: start with Man, Woman, Boy or Girl); used by the narration prompt (videoNarrationPrompt.ts:181). |
| 203 | [9.1] Texture | Covered differently | voiceNotes, Bio tab PH:2896 | Free text "Voice, accent, cadence" (bible: start with Man, Woman, Boy or Girl); used by the narration prompt (videoNarrationPrompt.ts:181). |
| 204 | [9.1] Breathiness | Covered differently | voiceNotes, Bio tab PH:2896 | Free text "Voice, accent, cadence" (bible: start with Man, Woman, Boy or Girl); used by the narration prompt (videoNarrationPrompt.ts:181). |
| 205 | [9.1] Vocal Weight | Covered differently | voiceNotes, Bio tab PH:2896 | Free text "Voice, accent, cadence" (bible: start with Man, Woman, Boy or Girl); used by the narration prompt (videoNarrationPrompt.ts:181). |
| 206 | [9.1] Accent | Covered differently | voiceNotes + engine voice choice |  |
| 207 | [9.1] Language | Covered differently | Engine voice choice, voiceProfile.voice | Language follows the chosen voice. |
| 208 | [9.1] Dialect | Covered differently | voiceNotes, Bio tab PH:2896 | Free text "Voice, accent, cadence" (bible: start with Man, Woman, Boy or Girl); used by the narration prompt (videoNarrationPrompt.ts:181). |
| 209 | [9.2] Speaking Speed | Covered | voiceProfile.rate, characterVoice.ts:69 |  |
| 210 | [9.2] Rhythm | Covered differently | speechStyle, Bio tab PH:2903 | Free text "Speech style (formal, casual, pace, tone)"; bible asks for 2 to 4 short descriptors. |
| 211 | [9.2] Pause Pattern | Covered differently | speechStyle, Bio tab PH:2903 | Free text "Speech style (formal, casual, pace, tone)"; bible asks for 2 to 4 short descriptors. |
| 212 | [9.2] Articulation | Covered differently | speechStyle, Bio tab PH:2903 | Free text "Speech style (formal, casual, pace, tone)"; bible asks for 2 to 4 short descriptors. |
| 213 | [9.2] Pronunciation | Covered differently | speechStyle, Bio tab PH:2903 | Free text "Speech style (formal, casual, pace, tone)"; bible asks for 2 to 4 short descriptors. |
| 214 | [9.2] Sentence Length | Covered differently | speechStyle, Bio tab PH:2903 | Free text "Speech style (formal, casual, pace, tone)"; bible asks for 2 to 4 short descriptors. |
| 215 | [9.2] Vocabulary Level | Covered differently | speechStyle, Bio tab PH:2903 | Free text "Speech style (formal, casual, pace, tone)"; bible asks for 2 to 4 short descriptors. |
| 216 | [9.2] Formality | Covered differently | speechStyle, Bio tab PH:2903 | Free text "Speech style (formal, casual, pace, tone)"; bible asks for 2 to 4 short descriptors. |
| 217 | [9.2] Emotional Intensity | Covered differently | speechStyle + voiceProfile.volume |  |
| 218 | [9.2] Loudness | Covered | voiceProfile.volume, characterVoice.ts:71 |  |
| 219 | [9.2] Voice Stability | Covered differently | Reference voice + drift stop, APP-145 (3.2.122) | Warns when a line drifts from the locked voice. |
| 220 | [9.3] Catchphrases | Covered differently | speechStyle, Bio tab PH:2903 | Free text "Speech style (formal, casual, pace, tone)"; bible asks for 2 to 4 short descriptors. |
| 221 | [9.3] Signature Expressions | Covered differently | speechStyle, Bio tab PH:2903 | Free text "Speech style (formal, casual, pace, tone)"; bible asks for 2 to 4 short descriptors. |
| 222 | [9.3] Common Words | Covered differently | speechStyle, Bio tab PH:2903 | Free text "Speech style (formal, casual, pace, tone)"; bible asks for 2 to 4 short descriptors. |
| 223 | [9.3] Humor Style | Covered differently | speechStyle, Bio tab PH:2903 | Free text "Speech style (formal, casual, pace, tone)"; bible asks for 2 to 4 short descriptors. |
| 224 | [9.3] Conversational Style | Covered differently | speechStyle, Bio tab PH:2903 | Free text "Speech style (formal, casual, pace, tone)"; bible asks for 2 to 4 short descriptors. |
| 225 | [9.3] Storytelling Style | Covered differently | speechStyle, Bio tab PH:2903 | Free text "Speech style (formal, casual, pace, tone)"; bible asks for 2 to 4 short descriptors. |
| 226 | [9.3] Emotional Speech Pattern | Covered differently | speechStyle, Bio tab PH:2903 | Free text "Speech style (formal, casual, pace, tone)"; bible asks for 2 to 4 short descriptors. |
| 227 | [9.3] Dialogue Examples | Not covered by decision | - | No dialogue-example field; the script holds dialogue. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 228 | [9.3] Words / Phrases to Avoid | Covered | doDontRules, Bio tab PH:2917 | "what they say or never say" (bibleFields.ts). |
| 229 | [10.1] Outfit ID | Covered | CharacterOutfit.id, types.ts:1543 |  |
| 230 | [10.1] Outfit Name | Covered | CharacterOutfit.name |  |
| 231 | [10.1] Outfit Category | Not covered by decision | - | Outfit name is free text; no category list. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 232 | [10.1] Outfit Description | Covered | CharacterOutfit.description |  |
| 233 | [10.1] Top | Covered | garmentPieces category top, types.ts:1522 |  |
| 234 | [10.1] Bottom | Covered | garmentPieces category bottom |  |
| 235 | [10.1] Outerwear | Covered | garmentPieces category outerwear |  |
| 236 | [10.1] Footwear | Covered | garmentPieces category shoes |  |
| 237 | [10.1] Fabric | Covered differently | Outfit prompt text / swatches PH:3411 | Not a field. |
| 238 | [10.1] Material | Covered differently | Material swatches PH:3411 |  |
| 239 | [10.1] Texture | Covered differently | Material swatches PH:3411 |  |
| 240 | [10.1] Color Palette | Not covered by decision | - | Only inside the outfit prompt. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 241 | [10.1] Pattern | Not covered by decision | - | Only inside the outfit prompt. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 242 | [10.1] Accessories | Covered | garmentPieces category accessory and headwear |  |
| 243 | [10.1] Reference Images | Covered | CharacterOutfit.clothingReferenceUrls, types.ts:1543 |  |
| 244 | [10.1] Outfit Continuity Notes | Not covered by decision | - | Only the character-level consistencyNotes. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 245 | [10.2] Everyday | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 246 | [10.2] Casual | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 247 | [10.2] Formal | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 248 | [10.2] Traditional | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 249 | [10.2] Festival | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 250 | [10.2] Work | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 251 | [10.2] Travel | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 252 | [10.2] Adventure | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 253 | [10.2] Battle | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 254 | [10.2] Winter | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 255 | [10.2] Summer | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 256 | [10.2] Sleepwear | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 257 | [10.2] Special Event | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 258 | [10.2] Ceremonial | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 259 | [10.2] Story-Specific | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 260 | [10.2] Other | Not covered by decision | - | No category list; an outfit is named freely (e.g. "Winter coat"). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 261 | [10.3] Default Outfit | Covered differently | baseReferenceMode, types.ts:1387 | "outfit" uses the first outfit for the base picture; no "default" flag. |
| 262 | [10.3] Scene Outfit | Covered | ShotPrompt.outfitSelections, types.ts:1701; PH:7180, 7257 | Each shot picks an outfit per character; carried over from the previous shot (PH:7180). |
| 263 | [10.3] Outfit Lock | Covered differently | Costume lock group + outfitSelections carry-over |  |
| 264 | [10.3] Outfit Change Rules | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 265 | [10.3] Weather Suitability | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 266 | [10.3] Cultural Accuracy Notes | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 267 | [10.3] Costume History | Covered differently | Change history, Versions tab PH:3998 | Not outfit-specific. |
| 268 | [10.3] Allowed Variations | Covered differently | Flexible / Scene-dependent state on a Costume lock, CL:11 |  |
| 269 | [11.1] Jewelry | Covered differently | Prop reference (type "prop") or garment accessory piece | No category list; the item is named freely. |
| 270 | [11.1] Glasses | Covered differently | Prop reference (type "prop") or garment accessory piece | No category list; the item is named freely. |
| 271 | [11.1] Watches | Covered differently | Prop reference (type "prop") or garment accessory piece | No category list; the item is named freely. |
| 272 | [11.1] Bags | Covered differently | Prop reference (type "prop") or garment accessory piece | No category list; the item is named freely. |
| 273 | [11.1] Headwear | Covered | garmentPieces category headwear, types.ts:1522 |  |
| 274 | [11.1] Belts | Covered differently | Prop reference (type "prop") or garment accessory piece | No category list; the item is named freely. |
| 275 | [11.1] Footwear | Covered | garmentPieces category shoes (Footwear), types.ts:1522 |  |
| 276 | [11.1] Weapons (where appropriate to the fictional setting) | Covered differently | Prop reference (type "prop") or garment accessory piece | No category list; the item is named freely. |
| 277 | [11.1] Tools | Covered differently | Prop reference (type "prop") or garment accessory piece | No category list; the item is named freely. |
| 278 | [11.1] Musical Instruments | Covered differently | Prop reference (type "prop") or garment accessory piece | No category list; the item is named freely. |
| 279 | [11.1] Books | Covered differently | Prop reference (type "prop") or garment accessory piece | No category list; the item is named freely. |
| 280 | [11.1] Religious Objects | Covered differently | Prop reference (type "prop") or garment accessory piece | No category list; the item is named freely. |
| 281 | [11.1] Magical Objects | Covered differently | Prop reference (type "prop") or garment accessory piece | No category list; the item is named freely. |
| 282 | [11.1] Signature Items | Covered differently | Prop reference (type "prop") or garment accessory piece | No category list; the item is named freely. |
| 283 | [11.1] Personal Possessions | Covered differently | Prop reference (type "prop") or garment accessory piece | No category list; the item is named freely. |
| 284 | [11.1] Other | Covered differently | Prop reference (type "prop") or garment accessory piece | No category list; the item is named freely. |
| 285 | [11.2] Prop ID | Covered | ReferenceItem.id (type prop) |  |
| 286 | [11.2] Name | Covered | name |  |
| 287 | [11.2] Description | Covered | description |  |
| 288 | [11.2] Material | Covered differently | description / prompt |  |
| 289 | [11.2] Color | Covered differently | description / prompt |  |
| 290 | [11.2] Size | Covered differently | description / prompt |  |
| 291 | [11.2] Ownership | Not covered by decision | - | Props are not linked to a character; shots list them (ShotPrompt.props, types.ts:2192). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 292 | [11.2] Significance | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 293 | [11.2] Scene Availability | Covered differently | ShotPrompt.products / props lists | Which shot uses it; no availability rule. |
| 294 | [11.2] Reference Image | Covered | imageUrl |  |
| 295 | [11.2] Continuity Lock | Covered | consistencyLocks / notes also feed object pictures, objectPicturePrompt.ts:12 |  |
| 296 | [11.2] History / Changes | Covered differently | propStatePrompt, types.ts | State changes ("silent: ...; ringing: ..."). |
| 297 | [12.1] Neutral Standing | Covered | POSE_CHOICES, CSP:63; Pose Set, Look tab PH:3326 | Built 3.2.127 |
| 298 | [12.1] Sitting | Covered | POSE_CHOICES, CSP:63; Pose Set, Look tab PH:3326 | Built 3.2.127 |
| 299 | [12.1] Walking | Covered | POSE_CHOICES, CSP:63; Pose Set, Look tab PH:3326 | Built 3.2.127 |
| 300 | [12.1] Running | Covered | POSE_CHOICES, CSP:63; Pose Set, Look tab PH:3326 | Built 3.2.127 |
| 301 | [12.1] Resting | Covered | POSE_CHOICES, CSP:63; Pose Set, Look tab PH:3326 | Built 3.2.127 |
| 302 | [12.1] Working | Covered | POSE_CHOICES, CSP:63; Pose Set, Look tab PH:3326 | Built 3.2.127 |
| 303 | [12.1] Thinking | Covered | POSE_CHOICES, CSP:63; Pose Set, Look tab PH:3326 | Built 3.2.127 |
| 304 | [12.1] Listening | Covered | POSE_CHOICES, CSP:63; Pose Set, Look tab PH:3326 | Built 3.2.127 |
| 305 | [12.1] Speaking | Covered | POSE_CHOICES, CSP:63; Pose Set, Look tab PH:3326 | Built 3.2.127 |
| 306 | [12.1] Greeting | Covered | POSE_CHOICES, CSP:63; Pose Set, Look tab PH:3326 | Built 3.2.127 |
| 307 | [12.1] Praying | Covered | POSE_CHOICES, CSP:63; Pose Set, Look tab PH:3326 | Built 3.2.127 |
| 308 | [12.1] Dancing | Covered | POSE_CHOICES, CSP:63; Pose Set, Look tab PH:3326 | Built 3.2.127 |
| 309 | [12.1] Other | Covered | "Add pose" by hand / upload, PH:3326 | Any extra pose. |
| 310 | [12.2] Hand Gestures | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 311 | [12.2] Arm Position | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 312 | [12.2] Head Position | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 313 | [12.2] Shoulder Position | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 314 | [12.2] Walking Style | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 315 | [12.2] Movement Speed | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 316 | [12.2] Movement Weight | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 317 | [12.2] Physical Energy | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 318 | [12.2] Personal Space | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 319 | [12.2] Posture Habits | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 320 | [12.3] Unique Walk | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 321 | [12.3] Unique Gesture | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 322 | [12.3] Nervous Habit | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 323 | [12.3] Thinking Habit | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 324 | [12.3] Greeting Gesture | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 325 | [12.3] Emotional Movement | Covered differently | gestureNotes, Bio tab PH:2910 | One free-text field "Gesture / motion notes"; stored and shown to the chat agent, not found in picture or video prompts. |
| 326 | [12.3] Movement Constraints | Covered differently | doDontRules / gestureNotes |  |
| 327 | [12.3] Movement Reference Assets | Covered differently | ShotPrompt.motionReferenceUrl (per shot) | No movement assets on the character. |
| 328 | [13.1] Neutral | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 329 | [13.1] Happy | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 330 | [13.1] Sad | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 331 | [13.1] Angry | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 332 | [13.1] Fearful | Covered differently | EXPRESSION_CHOICES, CSP:14 (named "Afraid") | Same expression, other word. |
| 333 | [13.1] Surprised | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 334 | [13.1] Confused | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 335 | [13.1] Disgusted | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 336 | [13.1] Excited | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 337 | [13.1] Curious | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 338 | [13.1] Calm | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 339 | [13.1] Worried | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 340 | [13.1] Embarrassed | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 341 | [13.1] Proud | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 342 | [13.1] Frustrated | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 343 | [13.1] Loving | Covered | EXPRESSION_CHOICES, CSP:14; Expression Set PH:3222 | APP-120, 3.2.125 |
| 344 | [13.2] Sarcastic | Covered | EXPRESSION_CHOICES_MORE, CSP:18; Expression Set PH:3222 | APP-120, 3.2.125; face wording in EXPRESSION_DETAIL, CSP:25 |
| 345 | [13.2] Mischievous | Covered | EXPRESSION_CHOICES_MORE, CSP:18; Expression Set PH:3222 | APP-120, 3.2.125; face wording in EXPRESSION_DETAIL, CSP:25 |
| 346 | [13.2] Suspicious | Covered | EXPRESSION_CHOICES_MORE, CSP:18; Expression Set PH:3222 | APP-120, 3.2.125; face wording in EXPRESSION_DETAIL, CSP:25 |
| 347 | [13.2] Exhausted | Covered | EXPRESSION_CHOICES_MORE, CSP:18; Expression Set PH:3222 | APP-120, 3.2.125; face wording in EXPRESSION_DETAIL, CSP:25 |
| 348 | [13.2] Determined | Covered | EXPRESSION_CHOICES_MORE, CSP:18; Expression Set PH:3222 | APP-120, 3.2.125; face wording in EXPRESSION_DETAIL, CSP:25 |
| 349 | [13.2] Devotional | Covered | EXPRESSION_CHOICES_MORE, CSP:18; Expression Set PH:3222 | APP-120, 3.2.125; face wording in EXPRESSION_DETAIL, CSP:25 |
| 350 | [13.2] Peaceful | Covered | EXPRESSION_CHOICES_MORE, CSP:18; Expression Set PH:3222 | APP-120, 3.2.125; face wording in EXPRESSION_DETAIL, CSP:25 |
| 351 | [13.2] Compassionate | Covered | EXPRESSION_CHOICES_MORE, CSP:18; Expression Set PH:3222 | APP-120, 3.2.125; face wording in EXPRESSION_DETAIL, CSP:25 |
| 352 | [13.2] Nostalgic | Covered | EXPRESSION_CHOICES_MORE, CSP:18; Expression Set PH:3222 | APP-120, 3.2.125; face wording in EXPRESSION_DETAIL, CSP:25 |
| 353 | [13.2] Shocked | Covered | EXPRESSION_CHOICES_MORE, CSP:18; Expression Set PH:3222 | APP-120, 3.2.125; face wording in EXPRESSION_DETAIL, CSP:25 |
| 354 | [13.2] Guilty | Covered | EXPRESSION_CHOICES_MORE, CSP:18; Expression Set PH:3222 | APP-120, 3.2.125; face wording in EXPRESSION_DETAIL, CSP:25 |
| 355 | [13.2] Relieved | Covered | EXPRESSION_CHOICES_MORE, CSP:18; Expression Set PH:3222 | APP-120, 3.2.125; face wording in EXPRESSION_DETAIL, CSP:25 |
| 356 | [13.2] Awe | Covered | EXPRESSION_CHOICES_MORE, CSP:18; Expression Set PH:3222 | APP-120, 3.2.125; face wording in EXPRESSION_DETAIL, CSP:25 |
| 357 | [13.2] Melancholy | Covered | EXPRESSION_CHOICES_MORE, CSP:18; Expression Set PH:3222 | APP-120, 3.2.125; face wording in EXPRESSION_DETAIL, CSP:25 |
| 358 | [13.3] Expression ID | Covered | expressionSet[].id, types.ts |  |
| 359 | [13.3] Expression Name | Covered | expressionSet[].label (editable), PH:3222 |  |
| 360 | [13.3] Emotion | Covered differently | Same as the name |  |
| 361 | [13.3] Intensity (configurable scale, such as 1–10) | Not covered by decision | - | No intensity scale; the prompt asks for a "clearly <expression>" face. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 362 | [13.3] Eye Shape / Direction | Covered differently | EXPRESSION_DETAIL, CSP:25 | Built-in wording for 18 of the 32 expressions; not an editable field. |
| 363 | [13.3] Eyebrow Position | Covered differently | EXPRESSION_DETAIL, CSP:25 | Same. |
| 364 | [13.3] Mouth Shape | Covered differently | EXPRESSION_DETAIL, CSP:25 | Same. |
| 365 | [13.3] Head Position | Not covered by decision | - | Pictures are tight head close-ups (CSP:104). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 366 | [13.3] Body Posture | Not covered by decision | - | Head close-up only. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 367 | [13.3] Expression Reference Image | Covered | expressionSet[].url (generate or upload) |  |
| 368 | [13.3] Transition Notes | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 369 | [14.1] Father | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 370 | [14.1] Mother | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 371 | [14.1] Siblings | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 372 | [14.1] Family | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 373 | [14.1] Friends | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 374 | [14.1] Best Friend | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 375 | [14.1] Mentor | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 376 | [14.1] Guru | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 377 | [14.1] Teacher | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 378 | [14.1] Student | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 379 | [14.1] Partner | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 380 | [14.1] Spouse | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 381 | [14.1] Children | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 382 | [14.1] Rivals | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 383 | [14.1] Enemies | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 384 | [14.1] Allies | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 385 | [14.1] Followers | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 386 | [14.1] Community | Covered | RELATIONSHIP_KINDS, CR:18; Bio tab PH:2944 | Singular wording (Sibling, Friend, Child ...); any word allowed. |
| 387 | [14.1] Other | Covered | Free-text kind, CR:8 | Any word works. |
| 388 | [14.2] Related Character ID | Covered differently | withName (by name, not id), CR:8 | Unknown names are warned about (unknownRelationshipNames, CR:96). |
| 389 | [14.2] Relationship Type | Covered | kind, CR:8 |  |
| 390 | [14.2] Relationship History | Covered differently | note (short free text), CR:8 |  |
| 391 | [14.2] Emotional Bond | Covered differently | note |  |
| 392 | [14.2] Trust Level | Covered differently | note |  |
| 393 | [14.2] Conflict Level | Covered differently | note |  |
| 394 | [14.2] Dependency | Covered differently | note |  |
| 395 | [14.2] Relationship Status | Covered differently | note |  |
| 396 | [14.2] Shared Experiences | Covered differently | note |  |
| 397 | [14.2] Relationship Notes | Covered | note, CR:8 | Read by the continuity review and the motion prompt when related characters share a shot (PH:7477, 11973). |
| 398 | [15.] Origin Story | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 399 | [15.] Birth Story | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 400 | [15.] Childhood | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 401 | [15.] Family Background | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 402 | [15.] Education | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 403 | [15.] Training | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 404 | [15.] Major Life Events | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 405 | [15.] Historical Timeline | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 406 | [15.] Achievements | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 407 | [15.] Failures | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 408 | [15.] Turning Points | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 409 | [15.] Past Trauma (only if relevant to the story) | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 410 | [15.] Secrets | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 411 | [15.] Hidden Identity | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 412 | [15.] Important Memories | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 413 | [15.] Character Evolution | Covered | characterArc, Bio tab PH:2938 | "Arc / change over story". |
| 414 | [15.] Backstory References | Covered differently | backstory, Bio tab PH:2924 | One free-text field "Backstory & history"; not found in picture or video prompts. |
| 415 | [16.1] Professional Skills | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 416 | [16.1] Social Skills | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 417 | [16.1] Creative Skills | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 418 | [16.1] Survival Skills | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 419 | [16.1] Combat Skills | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 420 | [16.1] Knowledge | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 421 | [16.1] Languages | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 422 | [16.1] Craftsmanship | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 423 | [16.1] Leadership | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 424 | [16.1] Special Talents | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 425 | [16.2] Physical Abilities | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 426 | [16.2] Mental Abilities | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 427 | [16.2] Magical Abilities | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 428 | [16.2] Supernatural Abilities | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 429 | [16.2] Special Powers | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 430 | [16.2] Healing Powers | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 431 | [16.2] Transformation | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 432 | [16.2] Flight | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 433 | [16.2] Telepathy | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 434 | [16.2] Energy Control | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 435 | [16.2] Other | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 436 | [16.3] Ability ID | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 437 | [16.3] Ability Name | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 438 | [16.3] Ability Level | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 439 | [16.3] Description | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 440 | [16.3] Limitations | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 441 | [16.3] Weaknesses | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 442 | [16.3] Activation Conditions | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 443 | [16.3] Cost | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 444 | [16.3] Cooldown | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 445 | [16.3] Side Effects | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 446 | [16.3] Power Evolution | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 447 | [16.3] Reference Assets | Not covered, no reason recorded | - | Plan 31 item 7 lists "Skills and abilities, environment and habitat as optional notes"; not built and no tracker row. Guess: lower priority than the four APP-149 parts. |
| 448 | [17.] Home | Covered differently | An "environment" reference (type environment) or the project world; not linked to the character | Plan 31 item 7 "environment and habitat as optional notes" not built. |
| 449 | [17.] Habitat | Covered differently | An "environment" reference (type environment) or the project world; not linked to the character | Plan 31 item 7 "environment and habitat as optional notes" not built. |
| 450 | [17.] Location | Covered differently | An "environment" reference (type environment) or the project world; not linked to the character | Plan 31 item 7 "environment and habitat as optional notes" not built. |
| 451 | [17.] Kingdom | Covered differently | An "environment" reference (type environment) or the project world; not linked to the character | Plan 31 item 7 "environment and habitat as optional notes" not built. |
| 452 | [17.] City | Covered differently | An "environment" reference (type environment) or the project world; not linked to the character | Plan 31 item 7 "environment and habitat as optional notes" not built. |
| 453 | [17.] Village | Covered differently | An "environment" reference (type environment) or the project world; not linked to the character | Plan 31 item 7 "environment and habitat as optional notes" not built. |
| 454 | [17.] Forest | Covered differently | An "environment" reference (type environment) or the project world; not linked to the character | Plan 31 item 7 "environment and habitat as optional notes" not built. |
| 455 | [17.] Temple | Covered differently | An "environment" reference (type environment) or the project world; not linked to the character | Plan 31 item 7 "environment and habitat as optional notes" not built. |
| 456 | [17.] Palace | Covered differently | An "environment" reference (type environment) or the project world; not linked to the character | Plan 31 item 7 "environment and habitat as optional notes" not built. |
| 457 | [17.] Workplace | Covered differently | An "environment" reference (type environment) or the project world; not linked to the character | Plan 31 item 7 "environment and habitat as optional notes" not built. |
| 458 | [17.] Personal Room | Covered differently | An "environment" reference (type environment) or the project world; not linked to the character | Plan 31 item 7 "environment and habitat as optional notes" not built. |
| 459 | [17.] Favorite Place | Covered differently | An "environment" reference (type environment) or the project world; not linked to the character | Plan 31 item 7 "environment and habitat as optional notes" not built. |
| 460 | [17.] Environment Type | Covered differently | Environment reference type |  |
| 461 | [17.] Climate | Covered differently | worldbuilding.climate, types.ts:1182 | Project-level. |
| 462 | [17.] Weather Preference | Not covered, no reason recorded | - | Not built. Guess: no use in shots. |
| 463 | [17.] Environmental Adaptation | Not covered, no reason recorded | - | Not built. Guess: no use in shots. |
| 464 | [17.] Environment References | Covered differently | Environment references (Concept phase) |  |
| 465 | [18.1] Default Behavior | Not covered by decision | - | Closest: personalityNotes / doDontRules free text, not found in prompts. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 466 | [18.1] Social Behavior | Not covered by decision | - | Closest: personalityNotes / doDontRules free text, not found in prompts. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 467 | [18.1] Conflict Behavior | Not covered by decision | - | Closest: personalityNotes / doDontRules free text, not found in prompts. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 468 | [18.1] Stress Behavior | Not covered by decision | - | Closest: personalityNotes / doDontRules free text, not found in prompts. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 469 | [18.1] Fear Behavior | Not covered by decision | - | Closest: personalityNotes / doDontRules free text, not found in prompts. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 470 | [18.1] Happiness Behavior | Not covered by decision | - | Closest: personalityNotes / doDontRules free text, not found in prompts. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 471 | [18.1] Anger Behavior | Not covered by decision | - | Closest: personalityNotes / doDontRules free text, not found in prompts. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 472 | [18.1] Sadness Behavior | Not covered by decision | - | Closest: personalityNotes / doDontRules free text, not found in prompts. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 473 | [18.1] Decision Behavior | Not covered by decision | - | Closest: personalityNotes / doDontRules free text, not found in prompts. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 474 | [18.1] Group Behavior | Not covered by decision | - | Closest: personalityNotes / doDontRules free text, not found in prompts. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 475 | [18.1] Leadership Behavior | Not covered by decision | - | Closest: personalityNotes / doDontRules free text, not found in prompts. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 476 | [18.2] Greets others | Not covered by decision | - | Free text only. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 477 | [18.2] Responds to strangers | Not covered by decision | - | Free text only. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 478 | [18.2] Responds to friends | Covered differently | Relationships list, Bio tab PH:2944 | The shot review and the motion prompt are told how related characters treat each other (PH:7477, 11973). |
| 479 | [18.2] Responds to criticism | Not covered by decision | - | Free text only. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 480 | [18.2] Responds to conflict | Not covered by decision | - | Free text only. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 481 | [18.2] Behaves around children | Not covered by decision | - | Free text only. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 482 | [18.2] Behaves around elders | Not covered by decision | - | Free text only. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 483 | [18.2] Behaves around authority | Not covered by decision | - | Free text only. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 484 | [18.2] Handles disagreements | Not covered by decision | - | Free text only. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 485 | [18.2] Expresses care | Not covered by decision | - | Free text only. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 486 | [18.2] Sets boundaries | Not covered by decision | - | Free text only. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 487 | [18.3] Things the Character Never Says | Covered | doDontRules, Bio tab PH:2917 | "what they say or never say" (bibleFields.ts) |
| 488 | [18.3] Things the Character Never Does | Covered | doDontRules |  |
| 489 | [18.3] Values They Never Betray | Covered differently | doDontRules / locks |  |
| 490 | [18.3] Behavior Prohibitions | Covered | doDontRules |  |
| 491 | [18.3] Story-Specific Exceptions | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 492 | [18.3] Boundary Notes | Covered differently | consistencyNotes, PH:3125 |  |
| 493 | [19.1] Photorealistic | Covered differently | No "Photorealistic" look; it is the default without a look, plus the Photoreal check | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 494 | [19.1] Cinematic | Covered | "Cinematic and film" group, styleDataExtra.ts | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 495 | [19.1] 3D Animation | Covered | "3D Animation", styleData.ts | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 496 | [19.1] Stylized 3D | Covered | "Friendly 3D Character", "Cel-Shaded 3D", "Matte Clay 3D" | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 497 | [19.1] Pixar-Inspired | Covered differently | "Friendly 3D Character" | No look is named after a studio. Guess: avoids a brand name. |
| 498 | [19.1] Anime | Covered | "Modern Anime Film", "90s Anime" and about 15 more anime looks | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 499 | [19.1] Manga | Covered | "Dark Fantasy Manga Ink", "Webtoon Vertical Comic" | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 500 | [19.1] Ghibli-Inspired | Covered differently | "Gentle Pastoral Anime", "Spirit Forest Anime" | No look is named after a studio. Guess: avoids a brand name. |
| 501 | [19.1] Cartoon | Covered | "Rubber Hose Cartoon", "Classic Cel Animation" | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 502 | [19.1] Comic Book | Covered | "Comic Book" | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 503 | [19.1] Watercolor | Covered | "Watercolor" | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 504 | [19.1] Oil Painting | Covered differently | "Painterly" | No look is named oil painting. |
| 505 | [19.1] Digital Painting | Covered differently | "Painterly", "Hand-Painted Game Fantasy" | No look is named digital painting. |
| 506 | [19.1] Clay Animation | Covered | "Claymation" | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 507 | [19.1] Stop Motion | Covered | "Stop Motion" | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 508 | [19.1] Vector Illustration | Covered | "Flat Vector Explainer" | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 509 | [19.1] Low Poly | Covered | "Low-Poly 3D" | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 510 | [19.1] Pixel Art | Covered | "16-Bit Pixel Art" | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 511 | [19.1] Indian Miniature | Covered | "Indian Miniature Painting" | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 512 | [19.1] Folk Art | Covered | "Madhubani Folk Art", "Kalamkari Textile Art" (group "Folk and traditional art") | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 513 | [19.1] Mythological Illustration | Covered differently | "Temple Fresco Mural", "Tanjore Gold-Leaf Painting" | No look is named mythological illustration. |
| 514 | [19.1] Other | Covered | User styles (userStylePresets.json) and style reference images (StoryBible.styleReferences) | Project-level look library (styleData.ts 51 + styleDataExtra.ts 99 looks), not per character; the character prompt gets the project style line from the caller. |
| 515 | [19.2] Rendering Style | Covered differently | Style library + film look, filmLook.ts | Project-level. |
| 516 | [19.2] Line Quality | Covered differently | Inside a look's prompt text | No separate control. |
| 517 | [19.2] Detail Level | Not covered by decision | - | No detail slider. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 518 | [19.2] Texture Level | Covered differently | Film look texture layers, filmLookData.ts | Project-level. |
| 519 | [19.2] Lighting | Covered | ShotPrompt.lightingPresetId, types.ts:1668; lightingData.ts | Shot-level, not character. |
| 520 | [19.2] Shading | Not covered by decision | - | No shading control. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 521 | [19.2] Color Grading | Covered differently | Film look colour and tone layers, filmLook.ts | Project-level. |
| 522 | [19.2] Camera Preference | Covered | ShotPrompt.cameraPresetId, cameraData.ts | Shot-level. |
| 523 | [19.2] Lens Preference | Covered | ShotPrompt.lensPresetId | Shot-level. |
| 524 | [19.2] Depth of Field | Covered differently | Film look "air and lens" layers | No separate depth-of-field control found. |
| 525 | [19.2] Background Style | Covered | characterBackground (Auto/White/Black/Green/Natural), PH:1592; Look tab PH:3018 | For the character picture. |
| 526 | [19.2] Style Reference Assets | Covered | StoryBible.styleReferences, types.ts |  |
| 527 | [19.2] Style Strength (if supported by the generation tool) | Covered differently | Film look strength; Midjourney styleWeight, types.ts | Project-level. |
| 528 | [19.3] Features that must remain unchanged across styles | Covered differently | Consistency locks apply in every style because the style is added separately | No per-style rule. |
| 529 | [19.3] Features that may be stylized | Covered differently | Flexible lock state, CL:11 |  |
| 530 | [19.3] Style-specific exaggeration limits | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 531 | [19.3] Texture and material adaptation | Not covered by decision | - | No dedicated field; only the Description / picture prompt (Bio tab, PH:3005) can hold it. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 532 | [19.3] Style reference priority | Covered differently | styleLock.ts, STYLE_ANCHOR_INSTRUCTION line 151 | Style reference text outranks photo wording for stylised projects. |
| 533 | [20.1] Master Character Image | Covered | imageUrl (base reference), types.ts:1362 | Generate All Characters, PH:18091. |
| 534 | [20.1] Face Reference | Covered differently | Angles tab preset "Face Close-Up", PH:1422 | Or perspective close_up. |
| 535 | [20.1] Front View | Covered | Turnarounds front, TURNAROUND_VIEWS CSP:6; PH:3132 |  |
| 536 | [20.1] Side View | Covered | Turnarounds side |  |
| 537 | [20.1] Back View | Covered | Turnarounds back |  |
| 538 | [20.1] Three-Quarter View | Covered | Angles tab "3/4 Left", "3/4 Right", PH:1417 |  |
| 539 | [20.1] Full Body | Covered | characterPerspective full_body, PH:1600 |  |
| 540 | [20.1] Expression Sheet | Covered | Expression Set, PH:3222 |  |
| 541 | [20.1] Pose Sheet | Covered | Pose Set, PH:3326 |  |
| 542 | [20.1] Wardrobe Sheet | Covered differently | Outfit pictures, Wardrobe tab PH:3569 | One picture per outfit, no combined sheet. |
| 543 | [20.1] Color Palette | Covered differently | Material swatches, PH:3411 | Materials, not a colour palette. |
| 544 | [20.1] Detail Sheet | Not covered, no reason recorded | - | No detail sheet. Guess: swatches and the face close-up angle seen as enough. |
| 545 | [20.1] Reference Asset Version | Covered | imageVersions + selectedVersionIndex, Versions tab PH:3959 |  |
| 546 | [20.1] Reference Asset Notes | Covered | imageVersionNotes, Versions tab PH:3986 |  |
| 547 | [20.2] Character Master Prompt | Covered | ReferenceItem.prompt |  |
| 548 | [20.2] Character Description Prompt | Covered | ReferenceItem.description |  |
| 549 | [20.2] Negative Prompt | Covered differently | peopleRuleFor, referencePromptRules.ts:23; style lock negatives; leaveOut for objects | No per-character negative prompt field. |
| 550 | [20.2] Face Consistency Prompt | Covered differently | Face lock group |  |
| 551 | [20.2] Body Consistency Prompt | Covered differently | Body lock group |  |
| 552 | [20.2] Style Prompt | Covered differently | Project style line added by the caller, characterSheetPrompts.ts:1-2 |  |
| 553 | [20.2] Outfit Prompt | Covered | CharacterOutfit.prompt |  |
| 554 | [20.2] Scene Adaptation Prompt | Covered differently | Shot prompt + outfitSelections | Composed per shot. |
| 555 | [20.2] Image Reference Strength (if supported) | Not covered, no reason recorded | - | No per-character strength. Guess: not exposed by the picture providers in use. |
| 556 | [20.2] Seed (if supported) | Not covered, no reason recorded | - | A seed option exists in falAiService.ts:2033 but no character field sets it. Guess: models differ in seed support. |
| 557 | [20.2] Model Reference ID | Not covered, no reason recorded | - | Not built. Guess: local training is out of scope. |
| 558 | [20.2] LoRA / Character Model | Not covered, no reason recorded | - | Not built. Guess: same as LoRA. |
| 559 | [20.2] Image Embedding | Covered differently | geminiEmbeddingService.ts:239 | Embeddings score continuity; they are not used to generate. |
| 560 | [20.2] Character Reference Weight (if supported) | Not covered, no reason recorded | - | Not built. Guess: no such weight in the providers in use. |
| 561 | [20.2] Generation Model | Covered differently | generatedBy per picture; project image model setting | Not per character. |
| 562 | [20.2] Generation Settings | Covered differently | Angle model setting, PH:3803 | Not stored per character. |
| 563 | [20.2] Prompt Version | Covered differently | imageVersionNotes | No numbered prompt version. |
| 564 | [20.3] Do not alter facial identity without authorization. | Covered | Face lock group, Locked state, CL:57 | Prompt line "Must keep consistent"; no authorization step. |
| 565 | [20.3] Do not change body proportions without authorization. | Covered | Body lock group | Same. |
| 566 | [20.3] Preserve signature colors. | Covered | Signature colours lock group | Same. |
| 567 | [20.3] Preserve defining accessories unless a scene explicitly removes them. | Covered | Accessories lock group | Same. |
| 568 | [20.3] Maintain hair identity and defining features. | Covered | Hair lock group | Same. |
| 569 | [20.3] Maintain the intended age appearance. | Covered | baseAge line, PH:1691 |  |
| 570 | [20.3] Maintain outfit continuity within a scene. | Covered | outfitSelections + visual review category "wardrobe", visualContinuity.ts:10 |  |
| 571 | [20.3] Respect character history, personality, and behavior. | Not covered by decision | - | Personality, backstory and behavior notes are not fed to picture or video prompts (see Gaps). Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 572 | [20.3] Preserve species-specific features. | Covered | Species features lock group |  |
| 573 | [20.3] Allow only scene-authorized changes. | Covered | Scene-dependent lock state, CL:11 |  |
| 574 | [20.3] Record intentional changes and their versions. | Covered | Change history, characterHistory.ts, Versions tab PH:3998 | Automatic entries for lock changes and a new primary picture. |
| 575 | [20.4] Change ID | Covered | CharacterChange.id, characterHistory.ts:19 |  |
| 576 | [20.4] Changed Attribute | Covered | what |  |
| 577 | [20.4] Previous Value | Covered | from |  |
| 578 | [20.4] New Value | Covered | to |  |
| 579 | [20.4] Change Reason | Covered | reason |  |
| 580 | [20.4] Scope (permanent, story arc, episode, scene, temporary) | Covered | scope (permanent, arc, episode, scene, temporary), CH:9 | Same five scopes as the framework. |
| 581 | [20.4] Approval / Author | Not covered by decision | - | No author or approval on an entry; single-user editor. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 582 | [20.4] Timestamp | Covered | at (ISO time) |  |
| 583 | [20.4] Reference Asset Update | Covered differently | Automatic entry when another picture version becomes primary, pictureVersionEntry CH:107 | No separate asset-update field. |
| 584 | [21.1] 1. Draft | Not covered, no reason recorded | - | The app has no per-character status. Review states exist only for shots and review sets (types.ts:1950). Guess: not needed for a single-user editor. |
| 585 | [21.1] 2. Concept | Not covered, no reason recorded | - | The app has no per-character status. Review states exist only for shots and review sets (types.ts:1950). Guess: not needed for a single-user editor. |
| 586 | [21.1] 3. Design | Not covered, no reason recorded | - | The app has no per-character status. Review states exist only for shots and review sets (types.ts:1950). Guess: not needed for a single-user editor. |
| 587 | [21.1] 4. Review | Not covered, no reason recorded | - | The app has no per-character status. Review states exist only for shots and review sets (types.ts:1950). Guess: not needed for a single-user editor. |
| 588 | [21.1] 5. Approved | Not covered, no reason recorded | - | The app has no per-character status. Review states exist only for shots and review sets (types.ts:1950). Guess: not needed for a single-user editor. |
| 589 | [21.1] 6. Production Ready | Not covered, no reason recorded | - | The app has no per-character status. Review states exist only for shots and review sets (types.ts:1950). Guess: not needed for a single-user editor. |
| 590 | [21.1] 7. Active | Not covered, no reason recorded | - | The app has no per-character status. Review states exist only for shots and review sets (types.ts:1950). Guess: not needed for a single-user editor. |
| 591 | [21.1] 8. Paused | Not covered, no reason recorded | - | The app has no per-character status. Review states exist only for shots and review sets (types.ts:1950). Guess: not needed for a single-user editor. |
| 592 | [21.1] 9. Archived | Not covered, no reason recorded | - | The app has no per-character status. Review states exist only for shots and review sets (types.ts:1950). Guess: not needed for a single-user editor. |
| 593 | [21.2] Created By | Not covered, no reason recorded | - | Not recorded. Guess: single-user editor. |
| 594 | [21.2] Character Designer | Not covered, no reason recorded | - | Not recorded. |
| 595 | [21.2] Writer | Not covered, no reason recorded | - | Not recorded. |
| 596 | [21.2] Voice Artist | Covered differently | voiceProfile.consent.person, characterVoice.ts | Only for cloned voices. |
| 597 | [21.2] Project | Covered differently | The project itself |  |
| 598 | [21.2] Series | Not covered, no reason recorded | - | Not recorded. |
| 599 | [21.2] Episode | Not covered, no reason recorded | - | Not recorded. |
| 600 | [21.2] Production Status | Not covered, no reason recorded | - | Not recorded. |
| 601 | [21.2] Approval Status | Not covered, no reason recorded | - | No approval status; review states exist only for shots (types.ts:1950). |
| 602 | [21.2] Version | Covered differently | Picture versions (Versions tab); no character version number |  |
| 603 | [21.2] Created Date | Not covered, no reason recorded | - | Not recorded. |
| 604 | [21.2] Updated Date | Covered differently | changeHistory[].at | Per entry only. |
| 605 | [21.2] Revision History | Covered | Change history, Versions tab PH:3998 |  |
| 606 | [21.2] Notes | Covered differently | consistencyNotes |  |
| 607 | [21.3] Generate Character Concept | Covered differently | generateCharacterProfile, geminiService.ts:2449; Concept phase suggestions PH:497 | Fills personality, voice, backstory, goals, arc and design notes from the script. |
| 608 | [21.3] Generate Portrait | Covered | Generate base reference picture / Generate All Characters, PH:18091 |  |
| 609 | [21.3] Generate Character Sheet | Covered | Turnarounds Generate, PH:3132 |  |
| 610 | [21.3] Generate Expression Sheet | Covered | Expression Set Generate, PH:3222 |  |
| 611 | [21.3] Generate Outfit | Covered | Outfit Variations Generate, PH:3569 |  |
| 612 | [21.3] Generate Pose | Covered | Pose Set Generate, PH:3326 |  |
| 613 | [21.3] Generate Scene | Covered differently | Shot pictures (storyboard) | Shots, not a sheet action. |
| 614 | [21.3] Generate Character Video | Covered differently | Shot video (Filming) |  |
| 615 | [21.3] Generate Character Voice | Covered | Voice page, locked voice per character |  |
| 616 | [21.3] Generate Story | Covered differently | Script generator / AI assistant | Outside the sheet. |
| 617 | [21.3] Generate Dialogue | Covered differently | Script generator / narration prompts |  |
| 618 | [21.3] Generate Animation | Covered differently | Shot video |  |
| 619 | [21.3] Generate Variations | Covered | Picture versions, age variants, Angles tab |  |
| 620 | [21.3] Generate Reference Pack | Covered differently | Generate All Characters / Generate All Angles, PH:18081, 18091 | No single "reference pack" button; each sheet row has its own Generate. |
| 621 | [22.1] Front | Covered | Turnarounds front, PH:3132 |  |
| 622 | [22.1] Three-Quarter | Covered | Angles tab "3/4 Left/Right", PH:1417 | Not part of the Turnarounds row (front, side, back only). |
| 623 | [22.1] Side | Covered | Turnarounds side |  |
| 624 | [22.1] Back | Covered | Turnarounds back |  |
| 625 | [22.1] Neutral standing pose | Covered differently | Neutral Standing pose, PH:3326 |  |
| 626 | [22.1] Consistent proportions and lighting | Covered differently | Each view generated from the base picture | No lighting check. |
| 627 | [22.2] Core emotions | Covered | Expression Set, 18 core, PH:3222 |  |
| 628 | [22.2] Advanced expressions | Covered | Expression Set, 14 more, PH:3222 |  |
| 629 | [22.2] Eye and mouth variations | Covered differently | EXPRESSION_DETAIL wording |  |
| 630 | [22.2] Expression labels and intensity | Covered differently | Labels yes (editable), intensity no |  |
| 631 | [22.3] Neutral poses | Covered | Pose Set, PH:3326 |  |
| 632 | [22.3] Action poses | Covered | Running, Dancing in the Pose Set |  |
| 633 | [22.3] Gestures | Covered differently | Greeting, Speaking, Praying poses |  |
| 634 | [22.3] Movement reference | Covered differently | ShotPrompt.motionReferenceUrl | Per shot. |
| 635 | [22.4] Outfit variations | Covered | Outfit Variations, Wardrobe tab PH:3569 |  |
| 636 | [22.4] Costume details | Covered differently | garmentPieces pictures |  |
| 637 | [22.4] Accessories | Covered | Accessory / headwear pieces |  |
| 638 | [22.4] Fabric and color reference | Covered differently | Material swatches, PH:3411 |  |
| 639 | [22.5] Skin / surface | Not covered, no reason recorded | - | Swatches are per material, not skin. Guess: not asked for. |
| 640 | [22.5] Hair | Not covered, no reason recorded | - | Not built. |
| 641 | [22.5] Eyes | Not covered, no reason recorded | - | Not built. |
| 642 | [22.5] Clothing | Covered differently | Material swatches, PH:3411 | Per material word. |
| 643 | [22.5] Accessories | Covered differently | Material swatches, PH:3411 |  |
| 644 | [22.5] Material swatches | Covered | Materials & Texture Swatches, PH:3411 |  |
| 645 | [22.6] Signature objects | Covered differently | Separate prop references, one picture each | No combined sheet. |
| 646 | [22.6] Tools | Covered differently | Separate prop references, one picture each | No combined sheet. |
| 647 | [22.6] Personal belongings | Covered differently | Separate prop references, one picture each | No combined sheet. |
| 648 | [22.6] Story objects | Covered differently | Separate prop references, one picture each | No combined sheet. | | # | Item | Status | Where in app | Reason or note |
|---|---|---|---|---|
| 1 | [1.] Images and image variations | Covered | Look tab pictures |  |
| 2 | [1.] Video generation and animation | Covered | Characters in shots: references attached to shots; locks in prompts |  |
| 3 | [1.] Stories, scripts, scenes, and episodes | Covered | Script generator bible (bible.ts, bibleFields.ts); AI assistant |  |
| 4 | [1.] Dialogue and voice generation | Covered | Voice page, voiceProfile, narration prompts |  |
| 5 | [1.] Multiple genres and visual styles | Covered | Style library, 150 looks |  |
| 6 | [1.] Collaborative production workflows | Covered differently | collaborativeProjectService.ts (Yjs), review threads | Project-level; I did not check whether character sheets are in the shared document. |
| 7 | [1.] AI character libraries and SaaS platforms | Not covered, no reason recorded | - | No cross-project character library found in src (searched characterLibrary, castLibrary). Guess: characters live per project. |
| 8 | [1.] Core Principle: keep identity separate from scene context, outfit, pose and art style | Covered | Outfits (types.ts:1543), Pose Set, per-shot outfitSelections, style added by the caller | Core principle is followed: identity apart from outfit, pose and style. |
| 9 | [23.] Character Identity | Covered differently | id, name, description | No classification or origin. |
| 10 | [23.] Character Classification | Not covered by decision | - | See section 3. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 11 | [23.] Physical Appearance | Covered differently | description, scale reference, Body lock |  |
| 12 | [23.] Facial Identity | Covered differently | description, Face/Eyes locks |  |
| 13 | [23.] Hair & Head | Covered differently | description, Hair lock |  |
| 14 | [23.] Identity Signature | Covered | recognitionSignature + locks |  |
| 15 | [23.] Personality | Covered differently | personalityNotes (free text) |  |
| 16 | [23.] Voice & Speech | Covered | Voice page + voice notes |  |
| 17 | [23.] Wardrobe | Covered | Outfits |  |
| 18 | [23.] Accessories & Props | Covered differently | Prop references |  |
| 19 | [23.] Pose & Movement | Covered | Pose Set, gesture notes |  |
| 20 | [23.] Expressions | Covered | Expression Set |  |
| 21 | [23.] Relationships | Covered | Relationships |  |
| 22 | [23.] History & Lore | Covered differently | backstory, arc, change history |  |
| 23 | [23.] Skills & Powers | Not covered, no reason recorded | - | Not built (plan 31 item 7 optional notes). |
| 24 | [23.] Environment | Covered differently | Environment references, not linked |  |
| 25 | [23.] Behavior | Covered differently | doDontRules |  |
| 26 | [23.] Art Direction | Covered differently | Project style library |  |
| 27 | [23.] AI Consistency | Covered differently | Locks, references, versions; no seed or LoRA |  |
| 28 | [23.] Production | Covered differently | Versions, change history; no lifecycle or approvals |  |
| 29 | [24.] Layer 1 Identity (who) | Covered differently | Layer 1 Identity: id, name, description, backstory, relationships; no classification or origin fields |  |
| 30 | [24.] Layer 2 Appearance (looks) | Covered | Layer 2 Appearance: description, locks, signature, outfits, reference pictures |  |
| 31 | [24.] Layer 3 Intelligence (thinks) | Covered differently | Layer 3 Intelligence: personality, goals, notes; stored, not found in prompts |  |
| 32 | [24.] Layer 4 Expression | Covered | Layer 4 Expression: voice, expressions, poses, gestures |  |
| 33 | [24.] Layer 5 Production | Covered differently | Layer 5 Production: locks, versions, change history; no approvals |  |
| 34 | [25.] 1. Create the character record. | Covered | Add a character in the Concept phase |  |
| 35 | [25.] 2. Define identity and classification. | Covered differently | Identity and classification: description only |  |
| 36 | [25.] 3. Establish physical appearance. | Covered differently | Appearance: description |  |
| 37 | [25.] 4. Define facial identity and hair/head features. | Covered differently | Face and hair: description + locks |  |
| 38 | [25.] 5. Identify recognition signatures and identity locks. | Covered | Signature and locks |  |
| 39 | [25.] 6. Establish personality, psychology, and motivations. | Covered differently | Personality: free text |  |
| 40 | [25.] 7. Define voice and speech identity. | Covered | Voice |  |
| 41 | [25.] 8. Create default wardrobe and outfit records. | Covered | Outfits |  |
| 42 | [25.] 9. Define accessories and props. | Covered differently | Accessories and props: prop references |  |
| 43 | [25.] 10. Create pose and movement references. | Covered | Pose Set |  |
| 44 | [25.] 11. Create expression library. | Covered | Expression Set |  |
| 45 | [25.] 12. Define relationships and backstory. | Covered | Relationships, backstory |  |
| 46 | [25.] 13. Add skills, abilities, and limitations. | Not covered, no reason recorded | - | Skills not built |
| 47 | [25.] 14. Define environment and behavior rules. | Covered differently | Environment references, do/don't rules |  |
| 48 | [25.] 15. Select art direction and style presets. | Covered differently | Style is project-level, chosen before characters |  |
| 49 | [25.] 16. Generate the master reference image. | Covered | Generate base reference |  |
| 50 | [25.] 17. Generate turnaround and supporting reference sheets. | Covered | Turnarounds and sheets |  |
| 51 | [25.] 18. Review consistency and correct discrepancies. | Covered differently | Continuity review works on shots, not on the sheet pictures (visualContinuity.ts) |  |
| 52 | [25.] 19. Approve and version the character. | Covered differently | Versions yes; no approval step |  |
| 53 | [25.] 20. Use the approved character in scenes, scripts, images, and videos. | Covered | Use in shots and video |  |
| 54 | [26.] Character Name | Covered | name |  |
| 55 | [26.] Character Type | Not covered by decision | - | No type field. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 56 | [26.] Character Role | Not covered by decision | - | No role field. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 57 | [26.] Age / Age Appearance | Covered | baseAge |  |
| 58 | [26.] Physical Appearance | Covered differently | description |  |
| 59 | [26.] Facial Identity | Covered differently | description + locks |  |
| 60 | [26.] Hair / Head Features | Covered differently | description + hair lock |  |
| 61 | [26.] Signature Features | Covered | recognitionSignature |  |
| 62 | [26.] Personality Summary | Covered differently | personalityNotes |  |
| 63 | [26.] Default Outfit | Covered | Outfits / baseReferenceMode |  |
| 64 | [26.] Art Style | Covered differently | Project style |  |
| 65 | [26.] Master Reference Image | Covered | Base reference picture |  |
| 66 | [26.] Character Prompt | Covered | ReferenceItem.prompt |  |
| 67 | [26.] All identity and classification fields | Not covered by decision | - | Not all identity and classification fields. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 68 | [26.] Full physical and facial specifications | Not covered by decision | - | Free text only. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 69 | [26.] Hair/head design | Not covered by decision | - | Free text only. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 70 | [26.] Signature locks | Covered | Locks with states |  |
| 71 | [26.] Personality and psychology | Covered differently | Personality free text |  |
| 72 | [26.] Voice and speech profile | Covered | Voice profile |  |
| 73 | [26.] Wardrobe library | Covered | Wardrobe |  |
| 74 | [26.] Accessories and props | Covered differently | Prop references |  |
| 75 | [26.] Pose and movement library | Covered | Pose Set |  |
| 76 | [26.] Expression library | Covered | Expression Set |  |
| 77 | [26.] Relationships | Covered | Relationships |  |
| 78 | [26.] Background and history | Covered differently | Backstory free text |  |
| 79 | [26.] Skills and abilities | Not covered, no reason recorded | - | Skills not built. |
| 80 | [26.] Environment | Covered differently | Environment references |  |
| 81 | [26.] Behavior rules | Covered differently | doDontRules |  |
| 82 | [26.] Style profiles | Covered differently | Project style library |  |
| 83 | [26.] Character reference pack | Covered differently | Sheet rows exist; no single pack |  |
| 84 | [26.] Generation settings and prompts | Covered differently | Prompts yes; seed / LoRA no |  |
| 85 | [26.] Continuity rules | Covered | Locks, change history |  |
| 86 | [26.] Versioning and approval workflow | Covered differently | Versions yes; approvals no |  |
| 87 | [27.] 1. Identity | Covered | name + prompt, composeReferencePrompt PH:1682 |  |
| 88 | [27.] 2. Character type and species | Covered differently | Words in the prompt |  |
| 89 | [27.] 3. Age appearance | Covered | Base age line, PH:1691 |  |
| 90 | [27.] 4. Physical appearance | Covered differently | Inside the written prompt |  |
| 91 | [27.] 5. Facial identity | Covered differently | Inside the written prompt |  |
| 92 | [27.] 6. Hair / head features | Covered differently | Inside the written prompt |  |
| 93 | [27.] 7. Signature characteristics | Covered | Signature first, PH:1695 |  |
| 94 | [27.] 8. Wardrobe for the current scene | Covered | Outfit per shot, PH:7257 |  |
| 95 | [27.] 9. Accessories / props | Covered | Props / products attached to the shot, ShotPrompt.products |  |
| 96 | [27.] 10. Pose and expression | Covered differently | From the shot text |  |
| 97 | [27.] 11. Personality cues | Not covered, no reason recorded | - | Personality is not fed to prompts. Guess: not needed for pictures. |
| 98 | [27.] 12. Environment | Covered | Shot environment |  |
| 99 | [27.] 13. Art direction | Covered | Project style |  |
| 100 | [27.] 14. Lighting | Covered | Lighting preset per shot |  |
| 101 | [27.] 15. Camera / framing | Covered | Camera and lens per shot |  |
| 102 | [27.] 16. Scene-specific action | Covered | Shot description |  |
| 103 | [27.] 17. Continuity requirements | Covered | Locks as "Must keep consistent" (CL:57); relationships |  |
| 104 | [27.] 18. Negative prompt | Covered differently | peopleRuleFor rules, style lock negatives |  |
| 105 | [27.] Prompt Assembly Principle: identity block stable, scene variables separate | Covered | Identity block (reference prompt) stays stable; scene variables come from the shot | Not every step of shot prompt assembly was read; checked composeReferencePrompt, outfitSelections and ShotPrompt fields. |
| 106 | [28.] [ ] Face matches approved identity. | Covered | Visual review category identity, visualContinuity.ts:10 |  |
| 107 | [28.] [ ] Eyes and eye color are consistent. | Covered differently | identity category |  |
| 108 | [28.] [ ] Hair and head features are consistent. | Covered differently | identity category |  |
| 109 | [28.] [ ] Age appearance is consistent. | Covered differently | identity category |  |
| 110 | [28.] [ ] Body proportions are consistent. | Covered differently | identity category |  |
| 111 | [28.] [ ] Skin / surface features are consistent. | Covered differently | identity category |  |
| 112 | [28.] [ ] Signature details are present. | Covered differently | identity category | Signature not checked by name. |
| 113 | [28.] [ ] Outfit matches the scene continuity. | Covered | wardrobe category |  |
| 114 | [28.] [ ] Accessories and props are correct. | Covered | props category |  |
| 115 | [28.] [ ] Species-specific features are preserved. | Covered differently | identity category |  |
| 116 | [28.] [ ] Expression and pose match the scene. | Not covered by decision | - | No expression or pose category. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 117 | [28.] [ ] Art style matches the project direction. | Covered differently | Photoreal check, style lock |  |
| 118 | [28.] [ ] No unintended identity changes. | Covered | identity category |  |
| 119 | [28.] [ ] Intentional changes are documented. | Covered differently | Change history; not part of the review |  |
| 120 | [29.] Character Bible | Covered | Production bible (bible.ts) |  |
| 121 | [29.] Character Sheet | Covered | Character sheet, Hub |  |
| 122 | [29.] Character Turnaround | Covered | Turnarounds |  |
| 123 | [29.] Expression Sheet | Covered | Expression Set |  |
| 124 | [29.] Pose Sheet | Covered | Pose Set |  |
| 125 | [29.] Identity Lock | Covered | Consistency locks with states |  |
| 126 | [29.] Wardrobe Record | Covered | Outfit records |  |
| 127 | [29.] Prop Record | Covered differently | Prop reference |  |
| 128 | [29.] Character Canon | Covered differently | Locks, notes, bible |  |
| 129 | [29.] Continuity | Covered | Continuity review (shots) |  |
| 130 | [29.] Master Prompt | Covered differently | ReferenceItem.prompt |  |
| 131 | [29.] Scene Prompt | Covered | Shot prompt |  |
| 132 | [29.] Reference Pack | Covered differently | No pack object; reference pictures per row |  |
| 133 | [29.] Character Version | Covered differently | Picture versions + change history; no character version number |  |
| 134 | [30.] 1. **Who is the character?** — Identity | Covered differently | Identity |  |
| 135 | [30.] 2. **What kind of character are they?** — Classification | Not covered by decision | - | Classification not built. Plan 31 item 7: "skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form." Four-PR scope confirmed 2026-11-28 (APP-149). |
| 136 | [30.] 3. **What do they look like?** — Appearance | Covered | Appearance |  |
| 137 | [30.] 4. **What makes them recognizable?** — Signature identity | Covered | Recognition signature |  |
| 138 | [30.] 5. **How do they think?** — Personality and psychology | Covered differently | Personality free text |  |
| 139 | [30.] 6. **How do they speak?** — Voice and speech | Covered | Voice |  |
| 140 | [30.] 7. **What do they wear and carry?** — Wardrobe, accessories, props | Covered | Wardrobe, props |  |
| 141 | [30.] 8. **How do they move?** — Pose and body language | Covered differently | Pose Set + gesture notes |  |
| 142 | [30.] 9. **How do they express emotion?** — Expression library | Covered | Expression Set |  |
| 143 | [30.] 10. **Who do they know?** — Relationships | Covered | Relationships |  |
| 144 | [30.] 11. **What is their history?** — Background and lore | Covered differently | Backstory |  |
| 145 | [30.] 12. **What can they do?** — Skills, abilities, powers | Not covered, no reason recorded | - | Skills not built |
| 146 | [30.] 13. **Where do they belong?** — Environment | Covered differently | Environment references |  |
| 147 | [30.] 14. **How do they behave?** — Behavior and interaction rules | Covered differently | Do/don't rules |  |
| 148 | [30.] 15. **How can they be rendered?** — Art direction | Covered differently | Project style library |  |
| 149 | [30.] 16. **How do we preserve consistency?** — Continuity and AI controls | Covered | Locks, change history, references |  |
| 150 | [30.] 17. **How do we manage them in production?** — Lifecycle, approvals, and versioning | Covered differently | Versions; no lifecycle |  |
