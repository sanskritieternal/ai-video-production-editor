# Reference files: what the app covers and what it does not (2026-12-01)

Written for the user's question "what did we cover from each file, and what did we not, with the reason". Eight sources, seven detailed reports in [reference-coverage/](reference-coverage/).

## How this was made, and what to trust

- Each source was read in full (by script for counts) and every entry was matched against the source of the app at `main` 3.2.145, the plans in `future-improvements/` (28 to 32, 40, 41), the tracker rows and the changelog.
- **Nothing was run live for this report.** Statuses come from reading code, plans and the tracker. Where the app was tested live, the tracker row says so; this report does not add tests.
- Four statuses: **Covered** (same name or same thing), **Covered under another name** (a synonym, a combination or a close match; these are judgement calls and every one is listed in the detail reports so you can overrule it), **Not covered by decision** (a plan or the changelog gives the reason), **Not covered, no reason recorded** (nobody wrote down why; the detail reports give a likely reason, always marked as a guess).
- The agents that did the matching sometimes mapped by keyword. Counts add up inside each report; the "close match" groups are the soft part.

## Headline table

| Source | Entries | Covered | Under another name | Not covered, by decision | Not covered, no reason recorded |
|---|---|---|---|---|---|
| A. 36 lighting styles | 36 | 29 | 7 | 0 | 0 |
| B. Camera motion names (60) | 60 | 45 | 12 | 3 | 0 |
| C1. Genre reference list | 81 | 46 | 17 | 1 | 17 |
| C2. Era options | 18 | 13 | 0 | 0 | 5 |
| D. Character sheet framework (data and process items) | 798 | 253 | 309 | 169 | 67 |
| E. Film visual styles master coverage | 624 | 240 | 208 | 44 | 132 |
| F. Camera shots and movements zip (71 files) | 1,090 | 139 | 526 | 128 | 297 |
| G. Genre cinematography V2 zip | 240 recipes in 30 genres | see section G (a different shape) | | | |

Plain reading: lighting and camera motion are essentially complete. The genre list has a real gap (broad genre words). The three big libraries (character framework, film styles, camera zip) are covered by ideas more than by entries, with a large "no reason recorded" tail that needs your decisions.

## A. 36 lighting styles (`36_lighting_styles_names_and_details.md`)

- **File:** 36 entries (3 groups of 12). Each has a number, a name and a one-line description. No prompt text, no notes.
- **Covered:** 29 with the same name (3 of them carry the app's "May not work" badge: Direct Flash, Strobe, Laser). 7 under another name: Hard Practical, Night Neon, Harsh Sunlight, Softbox, Backlighting, Low-Key, Window Light.
- **Not covered:** none. The app has 39 lighting presets; 4 of them (cinematic, fantasy, biolum, chiaroscuro) match nothing in the file.
- **Reason for the 7:** plan 28 states the reason only for Softbox = Studio and Backlighting = Rim (the app already had the look). The other five follow the same near-synonym rule; that is a guess.
- **Not used:** the 36 pictures and animated previews that sit beside the file. The app has its own thumbnails.
- **Worth a decision:** users will not find the words Backlighting, Softbox, Low-Key or Harsh Sunlight in the picker (they are aliases); 12 of the 20 new lights were never tried on a real shot.

## B. Camera motion names (`camera_motion_names_and_details.md`)

- **File:** 60 entries, each a name and a one- or two-sentence description, in five families.
- **Covered:** 45 as an app movement preset. 12 under another name: Static (No Movement), Dolly Zoom and Vertigo (shot type), Orbit 360 (orbit presets), Rack Focus, Focus Pull, Deep Focus, Shallow Focus (the Focus control), Tracking Shot, Dutch Angle, POV Shot (shot types), Top-Down (drone top-down).
- **Not covered, by decision:** 3: Motion Blur Transition, Match Move, Split Diopter. Plan 29 keeps lens and effect settings out of the movement list. (The reason for Orbit 360 as a full circle and for Split Diopter is partly a guess.)
- **App has more:** 73 movement presets; 25 have no entry in this file (they came from the later camera library).
- **Live results:** Pan Reveal, Shoulder Follow, Forward Tracking, Slow Motion, Speed Ramp and Bullet Time tested weak with VEO Studio and carry notes in the app; Crane Down and Aerial Descent only work from a high or wide frame.
- **Not used:** the descriptions and the 60 animated motion cards.
- **Open:** APP-193, the No Movement locked-camera sentence, waits for your OK to run a video test.

## C. Genre and era lists

**Genres (`genre_reference_list.md`, 81 entries, matching 81 pictures).** The World page has 135 genre chips in 14 groups.
- 46 have a chip with the same name; 17 are covered by a chip with another name; 1 was left out by decision (Noir, because Noir crime and Neo-noir exist: changelog 3.2.125).
- **17 have no chip and no recorded reason.** 12 are broad words: Thriller, Action, Adventure, Comedy, Drama, Romance, Horror, Sci-Fi, Fantasy, Crime, Epic, Historical Drama. 3 are specific: Folklore, Musical, Costume Drama. 2 are name variants that appear only in the starter list (Science Fiction, Historical).
- The 81 genre pictures are not used.
- Plan 30 and the APP-119 row have stale text (found by the reader).

**Eras (`era-options.md`, 18 rows).** All 13 real entries (1920s to 2020s, Today, Timeless) are chips in the "Decades" group (60 era chips in 7 groups). The 5 optional compact ranges (for example 1920s to 1940s) were not built and no decision is recorded.

**Neither file has descriptions or prompt text.**

## D. Character sheet framework (`AI_CHARACTER_SHEET_MASTER_FRAMEWORK.md`)

- **File:** 24,033 bytes, 1,185 lines, 30 sections. 648 data items (sections 2 to 22) and 150 process or idea items (sections 1 and 23 to 30).
- **Data items:** 184 covered, 242 covered differently, 161 not covered by decision, 61 not covered with no reason.
- **Process items:** 69 covered, 67 covered differently, 8 by decision, 6 no reason.
- **What the app has:** all 9 lock groups and 4 lock states, all 12 poses plus "Other", all 30 expressions (the framework's "Fearful" is "Afraid" in the app), 18 relationship kinds plus free text, and 8 of the 9 change-tracking fields (author or approval is missing).
- **What "by decision" means here:** plan 31, item 7: "skip the rest of the framework's 200-odd fields". You approved four pull requests (poses, relationships, locks and signature, history) on 2026-11-28. You did not reject the fields one by one. So 161 of these are "outside the approved plan", not rejected.
- **No reason recorded (61):** Skills and abilities (33, section 16: plan 31 lists them as optional notes but no tracker row exists), Lifecycle and production metadata (17, section 21), and seed, LoRA and reference-weight controls.
- **Process:** the app follows the idea "identity versus scene" (outfits are separate records, each shot picks an outfit, style is project-level). It does not follow the 20-step workflow, the five-layer model or the minimum-versus-production tiers, and has no completeness meter.
- **Biggest gap:** personality, gestures, do and do-not rules, backstory, goals and arc are stored but, by the reader's grep, never put into picture or video prompts. Only design notes, voice notes, locks, the signature and relationships reach prompts.
- **Other decisions to consider:** a character-type chip row (the app now guesses from words), outfit categories and a default-outfit flag, a per-character "never draw" line, a three-quarter view in the turnaround row, per-character approval, whether skills and habitat notes are planned.
- Detail: [D-character-sheet.md](reference-coverage/D-character-sheet.md) holds the tables (the reader's prose sections were refused by a tool, so the summary above is from its findings and the tables).

## E. Film visual styles master coverage (`AI_FILM_VISUAL_STYLES_MASTER_COVERAGE.md`)

- **File:** 95,540 bytes, 3,139 lines, 45 numbered sections: 17 hold named looks, 3 hold dimensions, 1 is a seed list (259 entries), 24 are guidance, rules or process.
- **App side:** the Film look tab (79 entries) plus 150 art styles, 39 lighting presets, 18 lenses, World chips and timeline post tools.
- **624 rows:** 240 covered, 208 covered differently, 44 not covered by decision, 132 not covered with no reason recorded.
  - Named looks and effects (295): 142 covered, 108 differently, 0 by decision, 45 no reason. 85 percent reachable in some way.
  - The file's own 259 seed entries: 127 covered, 92 differently, 40 gaps, none with a recorded reason.
  - Dimensions (36): the 6 intensity bands match exactly; the 7 per-attribute strength controls and 7 of the 10 scene-adaptation conditions are not built (APP-150).
  - Guidance (293): 88 followed, 89 followed in part, 29 not covered by decision (mostly APP-150: per-shot override, Look Bible, test set, drift check), 87 no reason.
- **Checked by script:** all 12 of the file's example blends can be set, and the four combinations it says to warn about each give a warning.
- **Worth a decision:** only one optical effect and one film entry can be active at a time; the film look reaches prompts only in the Project hub, not on the standalone image and video pages; a locked look is not frozen because its prompt text is read live from the built-in table; per-shot override, scene adaptation and the video-clip test (APP-150); about ten cheap additions (tonal, lights, moods); no saved custom film looks; the sacred family has 2 of 20; 75 of 79 looks have never been rendered.

## F. Camera shots and movements library (zip, 71 files)

- **Files:** 1 index, 26 catalogs, 34 chapters, 4 data files, 1 manifest, 1 master, 4 technical files. The two copies on disk are identical (checked by hash).
- **1,090 entries** (same count in the JSON, the CSV and the 1,090 headings): 139 covered with the same name (including all 50 emotion rows), 526 under another name (132 plain synonyms, 350 combinations or close matches, 44 a generic movement with the subject from the shot text), 128 not covered by decision, 297 not covered with no reason recorded.
- **By decision (128):** the library's untested presets (71), the roll family (16), persona POVs (12), the two-movement limit (7), high or aerial views of sacred places (5; the reader's inference from the niche rules, not named in plan 41), orbit extents (5), deity, idol, scripture and flat-object orbits (8).
- **No reason recorded (297), biggest groups:** camera transitions (37), acceleration and curves (37), reveal-through-X (30), nature and botanical (25), POV (21), sacred (19), architecture (17).
- **By catalog:** emotions 100 percent matched; shot types and angles about 90; camera speed 90; lens and zoom 82; compound moves 80; linear 80; vertical 80. Camera transitions only 24; acceleration 27; motion curves 25.
- **Compound moves (40):** matched only as one move after the other (the second movement writes "X, then Y"), not two moves at once.
- **What the library holds besides names:** one template prompt with 7 unfilled placeholders, one negative line, one compatibility line and one QA line, identical on all 1,090 entries; 590 entries have no description and the rest carry 1 to 6 words. That is why most of it was not used.
- **Worth a decision (10):** simultaneous moves, interior moves, sacred reveals, acceleration words (record a decision), reveal-through-X (record a decision), blur transitions, mirror moves for aerial and orbit, macro tracks, positions plus AI-tracking terms, and APP-193.
- The reader's scripts and a per-entry CSV are in the session scratchpad, not in the repo.

## G. Genre cinematography expansion V2 (zip)

- **Zip:** 40 files (1,745,777 bytes), 30 genres with 8 recipes each = 240 recipes. It has no niches of its own. Only the .zip is in Downloads; the unzipped copy was read from `F:\AI video improvement`.
- **Genre chips:** 26 of the 30 genres have a chip with their name or key word; 2 only under another name (Educational, Sports); 2 are not chips by decision (Food, Automotive). 15 of the app's 135 genre chips came from this zip (3.2.135).
- **Starters (genre to camera):** 9 genres have their own 3 starters (27 starters); 4 more reach starters through a shared chip group; 17 have none.
- **240 recipes:** 26 covered by a starter (closest-match reading), 180 could be built from existing app ids but are not shipped, 8 only partly expressible, 6 have no movement id, 20 are on plan 41's "Do not add".
- **Commercial subject field:** 6 rule lines (Product, Fashion, Food, Sports, Automotive, Real estate), all in the Director rules.
- **Niche notes:** 5 niches got camera or safety notes from the zip (Meditation, Sanatan, Cartoon, Nature, Security_Crime); 3 got the no-on-screen-text line; Ayurveda was left alone because its rules are stricter.
- **Not used:** the 240 prompts, negative constraints, schema, adapter template, QA scoring, crosswalk and master file (plan 40 and 41 decisions). There is no lighting content in the zip.
- **Two shipped starters conflict with plan 41:** `fantasy-transformation` (recipe 05-R003, on the "Do not add" list) and `historical-artifact` (03-R003, ends on readable script). This is the one real inconsistency found.
- **Other gaps (10 in the report):** no guard-rail line reaches the shot writers for about 18 genres; presets overwrite the shot's fields where plan 41 said fill-empty-only; no video-model check of the starters; the script generator does not know the Commercial subject field; the Mystery chip returns horror starters, not noir. Three starter matches are the reader's guesses.

## What I would decide first (my recommendation)

1. **The two conflicting starters (G).** Fix or remove: small, and it is an error rather than a gap.
2. **Broad genre chips (C).** Add the 12 broad words, since most of them head your own starter list; also Folklore, Musical, Costume Drama.
3. **Character details that never reach prompts (D).** Personality, gestures, rules and backstory are stored but not used. Decide which should shape pictures.
4. **Film look on the standalone image and video pages, and frozen locks (E).**
5. **APP-193 locked-camera text (B, F):** your OK for one video test.
6. **Record decisions for the large "no reason" groups (F, E, D)** so the next comparison does not reopen them: accept or reject acceleration words, reveal-through-X, camera transitions, skills and abilities, lifecycle metadata.
7. **Lighting aliases (A):** whether to add the words Backlighting, Softbox, Low-Key, Harsh Sunlight as visible names.

Tracker rows for these gaps: APP-203 (the two conflicting starters), APP-204 (broad genre chips and compact eras), APP-205 (character details that never reach prompts), APP-206 (film look reach, frozen locks, one effect at a time). APP-193 and APP-150 already cover the locked-camera text and the film look leftovers.

## Questions for you

1. Which of the "no reason recorded" groups should I record as rejected, and which as planned?
2. Should the reference pictures (36 lighting, 60 motion cards, 81 genres) be used in the app, or stay as references?
3. Do you want the stale text in plan 30 and the APP-119 row corrected? (Small, tracker-only.)
4. For the later files you will share: one file at a time, with this same comparison before building?
