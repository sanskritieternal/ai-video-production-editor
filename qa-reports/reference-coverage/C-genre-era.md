# Report C: genre and era reference lists against the app

Read-only comparison. App source: `F:\ai-video-look-pictures`, detached HEAD `c1b0897` (merge of PR #143, package.json 3.2.145, 2026-12-01). Nothing in the repo was changed.

## 1. Source

| File | Size | Content |
|---|---|---|
| `F:\AI video improvement\Genre\genre_reference_list.md` | 3,547 bytes | 4 sections: 7 genres from an image, 70 additional genres in 5 groups (20 + 20 + 10 + 10 + 10), a 40-item starter list, and a taxonomy note |
| `F:\AI video improvement\era-options.md` | 822 bytes | 6 eras from a screenshot, 7 missing decades, a 13-item expanded list, a note on Today / Timeless, and 5 optional compact ranges |

Other things in the `Genre` folder (not text sources, none used by the app):
- `Genre\genres\` holds 81 .webp pictures, one per genre name (file names match the 81 unique entries below).
- `Genre\Genre real\genre-photos\` holds 81 numbered photorealistic .webp pictures (01-pastoral-drama to 81-biographical, same order as the list), plus `genres-all-81-photorealistic-preview.webp` and a 21 MB zip of them.
- `Genre\genres-all-81-animated-webp.zip` (3.6 MB) and `genres-all-81-preview.webp`.
- `F:\AI video improvement\AI_GENRE_SPECIFIC_CINEMATOGRAPHY_EXPANSION_V2` is the source of plan 41 / APP-191 and APP-188 (not part of this comparison).

Counting method: the 7 image genres + 70 additional genres = 77 distinct names. The 40-item starter list repeats 36 of them by exact name and uses 4 shorter names that are not in the first two lists (Science Fiction, Historical, Psychological, Biographical). 77 + 4 = 81, which matches the 81 pictures. All 81 are tabled below (the 4 starter-name variants are the last 4 rows).

By source: image 7, additional 70, starter only 4. The starter list itself has 40 items (36 repeats + 4 variants).

Era count: 6 screenshot eras + 7 missing decades = 13 distinct era entries; plus 5 compact-range options the file offers as an alternative = 18 rows.

## 2. Summary numbers

Where the app keeps these: World page, Universe tab. Chips are plain text labels (the label is the id; groups have ids made from the group label). Source `src/data/worldChipLists.ts`: genre row 135 chips in 14 groups, era row 60 chips in 7 groups (test `worldChipLists.test.ts` asserts 14 groups, 135 built-in genre chips, 7 era groups). The fields stay free text, so any entry can still be typed, and the "My genres / My eras" tab turns a typed word into a saved chip.

### Genres (81 entries)

| Status | Count |
|---|---|
| Covered as a chip | 46 |
| Covered under another name | 17 |
| Not covered by decision | 1 |
| Not covered, no reason recorded | 17 |
| **Total** | **81** |

Of the 81: 46 are an exact-name chip, 17 are covered by a chip with another name, 1 was dropped on purpose (Noir), and 17 have no chip and no recorded reason.
Of those 17: 12 are plain umbrella words (Thriller, Action, Adventure, Comedy, Drama, Romance, Horror, Science Fiction, Fantasy, Crime, Epic, Historical Drama), 3 are specific names with no match (Folklore, Musical, Costume Drama), and 2 are the starter list's shorter names for entries already counted (Science Fiction, Historical). By distinct meaning that is 15 missing genres and 2 repeats.
Coverage in plain terms: 63 of 81 (78 percent) have a chip under the same or an equivalent name.

### Eras (18 rows)

| Status | Count |
|---|---|
| Covered as a chip | 13 |
| Covered under another name | 0 |
| Not covered by decision | 0 |
| Not covered, no reason recorded | 5 |
| **Total** | **18** |

All 13 real era entries are chips, in the group "Decades" (13 chips: 1920s to 2020s, Today, Timeless). Only the 5 optional compact ranges are absent.

## 3. Tables of all entries

### 3a. Genres (81)

Status key: Covered as a chip = same name (spelling, case or hyphen aside); Covered under another name = a chip that means the same thing; Not covered by decision = a recorded reason; Not covered, no reason recorded = no chip and no reason found (reasons marked "my guess" are mine).

| # | Entry | Listed in | Status | App chip | Reason or note |
|---|---|---|---|---|---|
| 1 | Pastoral Drama | image | Covered as a chip | Pastoral drama (Drama and romance) | Added 3.2.125 |
| 2 | Fable | image | Covered under another name | Fable and parable (Animation and family) |  |
| 3 | Documentary | image | Covered under another name | Documentary explainer (Real-world and documentary) | Also Observational documentary |
| 4 | Thriller | image | Not covered, no reason recorded | none; nearest Action thriller, Psychological thriller, Techno-thriller, Spy thriller | Group tab 'Horror and thriller' is not a chip. Likely (my guess): plan 15 built sub-genre chips under group tabs, not umbrella words |
| 5 | Western | image | Covered as a chip | Western (Historical and period) |  |
| 6 | Noir | image | Not covered by decision | Noir crime, Neo-noir (Crime and noir) | CHANGELOG 3.2.125 and APP-119: "Noir was left out because Noir crime and Neo-noir exist." Noir also exists as a Film look (filmLookData.ts) |
| 7 | Music Video | image | Covered as a chip | Music video (Music and performance) | Added 3.2.125 |
| 8 | Action | additional | Not covered, no reason recorded | none; nearest Action thriller | Group tab 'Action and adventure'. Likely (my guess): plan 15 built sub-genre chips under group tabs, not umbrella words |
| 9 | Adventure | additional | Not covered, no reason recorded | none; nearest Survival adventure, Pirate adventure, Family adventure | Same guess |
| 10 | Comedy | additional | Not covered, no reason recorded | none; nearest Romantic comedy, Black comedy, Buddy comedy | Group tab 'Comedy and satire'. Same guess |
| 11 | Drama | additional | Not covered, no reason recorded | none; nearest Contemporary drama | Group tab 'Drama and romance'. Same guess |
| 12 | Romance | additional | Not covered, no reason recorded | none; nearest Romantic drama, Romantic comedy | Same guess |
| 13 | Horror | additional | Not covered, no reason recorded | none; nearest Cosmic, Gothic, Folk, Supernatural, Survival horror | Group tab 'Horror and thriller'. Same guess |
| 14 | Science Fiction (Sci-Fi) | additional | Not covered, no reason recorded | none; nearest Hard sci-fi, Space opera | Group tab 'Sci-fi'. Same guess |
| 15 | Fantasy | additional | Not covered, no reason recorded | none; nearest Dark fantasy, High fantasy, Low fantasy | Group tab 'Fantasy'. Same guess |
| 16 | Mystery | additional | Covered as a chip | Mystery (Horror and thriller) |  |
| 17 | Crime | additional | Not covered, no reason recorded | none; nearest Noir crime, Detective mystery, Gangster | Group tab 'Crime and noir'. Same guess |
| 18 | Psychological Thriller | additional | Covered as a chip | Psychological thriller (Horror and thriller) |  |
| 19 | Historical Drama | additional | Not covered, no reason recorded | none; nearest Period drama, Historical epic | Same guess; Period drama is a separate entry in the list |
| 20 | War | additional | Covered under another name | War drama (Historical and period) | Also 'War epic' in the story blend row |
| 21 | Epic | additional | Not covered, no reason recorded | none; nearest Historical epic; 'War epic' is a story blend chip | Same guess |
| 22 | Tragedy | additional | Covered as a chip | Tragedy (Drama and romance) | Added 3.2.125 |
| 23 | Satire | additional | Covered as a chip | Satire (Comedy and satire) |  |
| 24 | Dark Comedy | additional | Covered under another name | Black comedy (Comedy and satire) | 'Dark comedy' also exists as a Tone chip (Humour and edge), not a genre chip |
| 25 | Melodrama | additional | Covered as a chip | Melodrama (Drama and romance) |  |
| 26 | Coming-of-Age | additional | Covered as a chip | Coming-of-age (Drama and romance) | Also 'Coming of age' in the story blend row |
| 27 | Biographical (Biopic) | additional | Covered under another name | Biography (Real-world and documentary) | Also in starter list as Biographical |
| 28 | Neo-Noir | additional | Covered as a chip | Neo-noir (Crime and noir) |  |
| 29 | Cyberpunk | additional | Covered as a chip | Cyberpunk (Sci-fi) |  |
| 30 | Steampunk | additional | Covered as a chip | Steampunk (Sci-fi) |  |
| 31 | Dystopian | additional | Covered under another name | Dystopia (Sci-fi) |  |
| 32 | Post-Apocalyptic | additional | Covered as a chip | Post-apocalyptic (Sci-fi) |  |
| 33 | Surrealism | additional | Covered as a chip | Surrealism (Artistic and experimental) | Added 3.2.125 |
| 34 | Absurdist | additional | Covered as a chip | Absurdist (Artistic and experimental) | Added 3.2.125; also 'Absurdist comedy' |
| 35 | Experimental | additional | Covered as a chip | Experimental (Artistic and experimental) | Added 3.2.125 |
| 36 | Avant-Garde | additional | Covered as a chip | Avant-garde (Artistic and experimental) | Added 3.2.125 |
| 37 | Magical Realism | additional | Covered as a chip | Magical realism (Artistic and experimental) | Added 3.2.125 |
| 38 | Gothic | additional | Covered as a chip | Gothic (Horror and thriller) | Added 3.2.125; also Gothic horror, Gothic fantasy |
| 39 | Folklore | additional | Not covered, no reason recorded | none; nearest Folk horror, Fairy tale, Mythology retelling | Not on plan 30's list of 28 gaps, so it was never checked as a gap. Likely (my guess): overlooked, or counted as covered by Folk horror |
| 40 | Mythology | additional | Covered under another name | Mythology retelling (Animation and family); also Mythic antiquity (Fantasy) |  |
| 41 | Fairy Tale | additional | Covered as a chip | Fairy tale (Fantasy) |  |
| 42 | Allegory | additional | Covered as a chip | Allegory (Artistic and experimental) | Added 3.2.125 |
| 43 | Social Realism | additional | Covered as a chip | Social realism (Drama and romance) |  |
| 44 | Romantic Drama | additional | Covered as a chip | Romantic drama (Drama and romance) |  |
| 45 | Existential Drama | additional | Covered as a chip | Existential drama (Artistic and experimental) | Added 3.2.125 |
| 46 | Pulp Fiction | additional | Covered as a chip | Pulp fiction (Crime and noir) | Added 3.2.125 |
| 47 | Road Movie | additional | Covered as a chip | Road movie (Action and adventure) |  |
| 48 | Nature Documentary | additional | Covered as a chip | Nature documentary (Real-world and documentary) |  |
| 49 | Wildlife Documentary | additional | Covered as a chip | Wildlife documentary (Nature and scenic) | Added 3.2.135 (APP-191) |
| 50 | Travel Documentary | additional | Covered under another name | Travel and culture (Real-world and documentary) |  |
| 51 | Historical Documentary | additional | Covered under another name | History documentary (Real-world and documentary) |  |
| 52 | Investigative Documentary | additional | Covered as a chip | Investigative documentary (Real-world and documentary) |  |
| 53 | True Crime | additional | Covered under another name | True crime documentary (Real-world and documentary) |  |
| 54 | Biographical Documentary | additional | Covered under another name | Biography (Real-world and documentary) | Shares the chip with Biographical (Biopic) |
| 55 | Science Documentary | additional | Covered as a chip | Science documentary (Real-world and documentary) | Added 3.2.125; also Science explainer |
| 56 | Social Documentary | additional | Covered as a chip | Social documentary (Real-world and documentary) | Added 3.2.125 |
| 57 | Ethnographic Documentary | additional | Covered as a chip | Ethnographic documentary (Real-world and documentary) | Added 3.2.125 |
| 58 | Musical | additional | Not covered, no reason recorded | none; nearest Musical drama (Drama and romance) | Plan 30's name match did not list it as a gap (it counted Musical drama as a match); no decision recorded |
| 59 | Dance Film | additional | Covered as a chip | Dance film (Music and performance) | Added 3.2.125 |
| 60 | Concert Film | additional | Covered as a chip | Concert film (Music and performance) | Added 3.2.125 |
| 61 | Performance Film | additional | Covered as a chip | Performance film (Music and performance) | Added 3.2.125 |
| 62 | Experimental Music Video | additional | Covered as a chip | Experimental music video (Music and performance) | Added 3.2.125 |
| 63 | Abstract Visual | additional | Covered as a chip | Abstract visual (Artistic and experimental) | Added 3.2.125 |
| 64 | Visual Poetry | additional | Covered as a chip | Visual poetry (Artistic and experimental) | Added 3.2.125 |
| 65 | Fashion Film | additional | Covered as a chip | Fashion film (Music and performance) | Added 3.2.125 |
| 66 | Commercial / Advertisement | additional | Covered as a chip | Commercial and advertisement (Music and performance) | Name changed from '/' to 'and'. A separate Commercial subject field exists (3.2.138, APP-191) |
| 67 | Art Film | additional | Covered as a chip | Art film (Artistic and experimental) | Added 3.2.125 |
| 68 | Spaghetti Western | additional | Covered as a chip | Spaghetti western (Historical and period) | Added 3.2.125 |
| 69 | Samurai | additional | Covered under another name | Samurai and wuxia (Historical and period) |  |
| 70 | Sword and Sorcery | additional | Covered as a chip | Sword and sorcery (Fantasy) |  |
| 71 | Period Drama | additional | Covered as a chip | Period drama (Historical and period) |  |
| 72 | Costume Drama | additional | Not covered, no reason recorded | none; nearest Period drama | Likely (my guess): treated as the same thing as Period drama |
| 73 | Historical Epic | additional | Covered as a chip | Historical epic (Historical and period) |  |
| 74 | Medieval | additional | Covered under another name | Medieval chronicle (Historical and period) | Also Era chips Early medieval, Late medieval |
| 75 | Ancient Historical | additional | Covered under another name | Ancient world (Historical and period) | Also an Era chip of that name |
| 76 | Colonial Drama | additional | Covered as a chip | Colonial drama (Historical and period) | Added 3.2.125 |
| 77 | Frontier | additional | Covered under another name | Frontier drama (Historical and period) | Added 3.2.125 as 'Frontier drama' |
| 78 | Science Fiction (starter name) | starter only | Not covered, no reason recorded | none; same as Science Fiction (Sci-Fi) above | Name variant only |
| 79 | Historical (starter name) | starter only | Not covered, no reason recorded | none; nearest Historical epic, Period drama, Ancient world | Name variant only; same case as Historical Drama |
| 80 | Psychological (starter name) | starter only | Covered under another name | Psychological thriller (Horror and thriller) | Judgement call: the 70-list has only Psychological Thriller |
| 81 | Biographical (starter name) | starter only | Covered under another name | Biography (Real-world and documentary) | Name variant only |

### 3b. Eras (18)

| # | Entry | Listed in | Status | App chip | Reason or note |
|---|---|---|---|---|---|
| 1 | 1920s | screenshot | Covered as a chip | Decades: 1920s | Also 'Roaring twenties' (Industrial and modern) |
| 2 | 1950s | screenshot | Covered as a chip | Decades: 1950s | Also 'Postwar boom' |
| 3 | 1970s | screenshot | Covered as a chip | Decades: 1970s |  |
| 4 | 1990s | screenshot | Covered as a chip | Decades: 1990s | Also 'Late 20th century' |
| 5 | Today | screenshot | Covered as a chip | Decades: Today | Also Contemporary, Digital present (Present day) |
| 6 | Timeless | screenshot | Covered as a chip | Decades: Timeless | Also 'Timeless myth' (Ancient and early) |
| 7 | 1930s | missing list | Covered as a chip | Decades: 1930s | Added 3.2.125; 'Interwar years' also exists |
| 8 | 1940s | missing list | Covered as a chip | Decades: 1940s | Added 3.2.125; 'World War era' also exists |
| 9 | 1960s | missing list | Covered as a chip | Decades: 1960s | Added 3.2.125 |
| 10 | 1980s | missing list | Covered as a chip | Decades: 1980s | Added 3.2.125 |
| 11 | 2000s | missing list | Covered as a chip | Decades: 2000s | Added 3.2.125 |
| 12 | 2010s | missing list | Covered as a chip | Decades: 2010s | Added 3.2.125 |
| 13 | 2020s | missing list | Covered as a chip | Decades: 2020s | Added 3.2.125 |
| 14 | 1920s-1940s (compact range) | compact option | Not covered, no reason recorded | none; single decades 1920s, 1930s, 1940s exist | File offers ranges only 'if you want to keep the selector compact'. No decision recorded. Likely (my guess): single decades were chosen instead |
| 15 | 1950s-1970s (compact range) | compact option | Not covered, no reason recorded | none; single decades 1950s, 1960s, 1970s exist | Same |
| 16 | 1980s-1990s (compact range) | compact option | Not covered, no reason recorded | none; single decades 1980s, 1990s exist | Same |
| 17 | 2000s-2010s (compact range) | compact option | Not covered, no reason recorded | none; single decades 2000s, 2010s exist | Same |
| 18 | 2020s / Today (compact range) | compact option | Not covered, no reason recorded | none; single chips 2020s and Today exist | Same |


## 4. Gaps worth a decision

1. **12 broad genre words have no chip of their own** (Thriller, Action, Adventure, Comedy, Drama, Romance, Horror, Science Fiction, Fantasy, Crime, Epic, Historical Drama). Most are the first items of the user's own 40-item "Recommended Starter Genre List". The app has only longer sub-genres (Action thriller, Romantic comedy, Cosmic horror) plus group tabs that cannot be picked. No decision about them is recorded: plan 30 counted its "28 gaps" by name match, so these were treated as covered by a longer name. Recommendation: add a small group "Broad genres" (about 10 chips; Epic and Historical Drama can go in their existing groups). Text only, the same size as the 3.2.125 work; the duplicate test checks exact names only, so nothing clashes.
2. **Three specific genres have no chip: Folklore, Musical, Costume Drama.** Folklore was never on plan 30's list; Musical and Costume Drama were judged covered by Musical drama and Period drama. Recommendation: add Folklore and Musical (distinct genres a viewer can tell apart); skip Costume Drama unless you want the exact name.
3. **Noir was left out on purpose** (reason quoted in the table). The user's image list and starter list both show Noir. Recommendation: your call. Keeping it out is defensible (Noir crime and Neo-noir exist, and Noir is also a Film look), but a plain "Noir" chip costs nothing and removes a visible mismatch with your list.
4. **The 40-item starter list is not the Popular tab.** The Popular tab is still the old 24 chips (Dark fantasy, High fantasy, Space opera and so on). Recommendation: decide whether Popular should become your 40 starter genres; after items 1 and 2 are done, 36 of the 40 are chips by exact name.
5. **The 81 genre pictures are not used in the app.** `git grep` finds no reference to `genre-photos` or `genres-all`. Look pictures exist for Film looks, but genre chips are text only. Recommendation: only worth doing if you want picture chips for genre; the photorealistic set is about 21 MB as a zip, so it would be its own plan with a size decision.
6. **The 5 compact era ranges (1920s-1940s and so on) were not built**, and no decision is recorded. The file offers them only if you want a compact selector; the single-decade chips are there. Recommendation: do not add; not a real gap.
7. **Stale tracker and plan text.** `future-improvements/30-genre-era-chips-from-reference-lists.md` still says "Status: planned, not built" and "103 genre chips". The APP-119 row says Completed 3.2.125 but its text still contains "Not started". Recommendation: fix the plan status line and the APP-119 row (CLAUDE.md tracker rule), then run `tracker/build_master.py`.
8. **Name differences are harmless but worth knowing**: Dystopian is Dystopia, Frontier is Frontier drama, Commercial / Advertisement is "Commercial and advertisement", Biographical is Biography, Travel Documentary is Travel and culture. A user searching the chip search for the list's exact word may not find the chip. Recommendation: no action unless search misses are reported.

## 5. What else the files contain, and whether the app uses it

- **Descriptions or prompt text per genre or era: none.** Both files are name lists only (the genre file has a taxonomy note, the era file has short notes). There is no wording to carry into prompts. The 81 pictures are the only per-genre material in the folder, and the app does not use them (gap 5).
- **Genre file, section 4 (Genre, Cinematic style, Visual style, Mood and Camera movement as separate fields).** The app already separates these: Genre chips plus a Story blend row (`subGenre`), a Tone row (mood), Art style and the Film look tab (visual style; Noir exists there as a complete look, `filmLookData.ts`), and camera movement on the Filming page. Plan 30 says the same. Nothing to add.
- **The Noir note (Noir can be a genre or a style)** matches the app: Noir crime and Neo-noir are genre chips, Noir is a Film look.
- **Genre names also drive camera defaults.** `src/data/cinematicPresets.ts` (27 genre starters matched to the project genre by chip group and keywords) and `src/data/cameraFeel.ts` (pace and stability by genre family) read the genre text. A new chip in an existing group is picked up by group name; check the keywords if a new group is added.
- **Era notes (Today = current look, Timeless = not tied to a period).** The app has both as chips in "Decades", plus the older Contemporary, Digital present and Timeless myth. Genre, blend, tone and era text reach the image style line only when short (`src/services/styleLock.ts`; a long note is treated as a description and left out; changelog 3.2.88).
- **Neither file needs a new field or a saved-format change.**

## 6. Evidence

- Chip lists: `F:\ai-video-look-pictures\src\data\worldChipLists.ts` lines 36-50 (genre groups, including Nature and scenic, Wellness and spirit, Artistic and experimental, Music and performance), lines 53-58 (story blends), lines 68-76 (era groups; "Decades" is line 75: 1920s to 2020s, Today, Timeless).
- Tests: `src/data/worldChipLists.test.ts` asserts 14 genre groups, 7 era groups, 135 built-in genre chips, no repeats inside a row, and a Popular genre list of 24.
- Popular tab: `WORLD_GENRE_SUGGESTIONS` in `src/data/worldbuildingPresets.ts` line 28.
- Reasons recorded: `CHANGELOG.md` line 334 (3.2.125: 27 genre chips, Decades group, "Noir was left out because Noir crime and Neo-noir exist"); `tracker/APP.md` APP-119 (line 127), APP-191 (line 199, 15 more chips in 3.2.135), APP-066 (3.2.88); plan files `future-improvements/15-deeper-world-genre-chips.md` (sub-genres in groups; free text plus chips; "Not planned: a single-choice dropdown"), `18-world-chip-lists.md`, `30-genre-era-chips-from-reference-lists.md`, `41-genre-cinematography-expansion.md`.
- Custom chips: `CHANGELOG.md` lines 946-949 (My genres / tones / eras tab, Save typed, story blend row).
- Checked live (per the tracker, not by me): APP-119 says checked live on the World page chip picker and by unit tests (3.2.125); APP-191 says all 15 found in the packaged 3.2.135. I did not run the app or the test suite; this report is from source, the tests' numbers and the tracker.
- Files: `genre_reference_list.md` is 173 lines; the picture folders were counted with `ls | wc -l` (81 in `genres`, 81 in `Genre real\genre-photos`).
