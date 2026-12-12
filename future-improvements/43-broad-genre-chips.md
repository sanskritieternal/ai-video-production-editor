# Broad genre chips and a few missing genres (APP-204)

Priority: Useful
Size: Small (text only, one release).
Status: Built and completed in 3.2.150 (APP-204): a Broad genres group of 10 plus Noir, Epic, Historical drama, Folklore and Musical (150 chips in 15 groups); unit-tested and the picker checked live in the packaged build. Written 2026-12-01 from the source of `main` at 3.2.148 and the reference-file report ([C-genre-era.md](../qa-reports/reference-coverage/C-genre-era.md)).
Related: [30 Genre and era chips from the reference lists](30-genre-era-chips-from-reference-lists.md), [41 Genre cinematography expansion](41-genre-cinematography-expansion.md), tracker APP-119, APP-191, APP-204.

## What exists
- The World page has 135 genre chips in 14 groups (`src/data/worldChipLists.ts`, `WORLD_GENRE_GROUPS`), and a Popular tab of 24 chips (`WORLD_GENRE_SUGGESTIONS` in `worldbuildingPresets.ts`). A test fixes the counts (`worldChipLists.test.ts`: 135, 14 groups, Popular 24, no repeat inside a row).
- The project genre text drives two things: the genre-to-camera starters (`matchGenreIds` in `cinematicPresets.ts`: by chip name inside the starter's chip groups, or by keyword) and the pace and stability defaults (`cameraFeel.ts`).
- Your reference list has 81 genres. 46 are chips by the same name, 17 by another name, 1 (Noir) was left out on purpose, and **17 have no chip and no recorded reason**.

## The gap
- **12 broad words:** Thriller, Action, Adventure, Comedy, Drama, Romance, Horror, Sci-Fi (also written Science Fiction), Fantasy, Crime, Epic, Historical Drama. Most head your own 40-item starter list. The app has only longer names (Action thriller, Romantic comedy, Cosmic horror) and group tabs that cannot be picked.
- **3 specific genres:** Folklore, Musical, Costume Drama.
- The 5 compact era ranges (1920s to 1940s and so on) were never built. The report recommends not building them.

## Proposal
1. A new group **"Broad genres"** with Thriller, Action, Adventure, Comedy, Drama, Romance, Horror, Sci-Fi, Fantasy, Crime (10 chips). Epic goes into "Historical and period" and Historical Drama there too.
2. Add **Folklore** (Fantasy group or Animation and family) and **Musical** (Music and performance). Costume Drama only if you want the exact name.
3. Make sure the starters still match: add the new group to the starter groups by keyword (the broad words contain the keywords `horror`, `action`, `fantasy`, `drama` and so on, so most match already; a test will list which starter group each new chip reaches). Words that match several groups (Thriller, Crime, Adventure) must not pull in a wrong starter set: decide in the test.
4. Update the counts in `worldChipLists.test.ts` (135 becomes about 148, groups 14 becomes 15).
5. Fix the stale text: plan 30 still says "planned, not built" and "103 genre chips"; the APP-119 row still contains "Not started".
6. Optional: make the Popular tab your 40 starter genres (see question 3).

## Files
`src/data/worldChipLists.ts`, `src/data/worldChipLists.test.ts`, `src/data/cinematicPresets.ts` (group keywords only if the test shows a miss), `src/data/cinematicPresets.test.ts`, plan 30, tracker APP-204 and APP-119, changelog, version.

## Questions for you
1. **Broad words:** add the group "Broad genres" with the 10 words as listed (recommended), or only some of them?
2. **Noir:** add a plain "Noir" chip so your list and the app match (recommended: it costs nothing), or keep it out because Noir crime, Neo-noir and the Noir film look exist?
3. **Popular tab:** keep the old 24 chips (recommended for now), or replace them with your 40 starter genres?
4. **Costume Drama:** skip (recommended, Period drama covers it) or add it as a chip?

## How it would be checked
Unit tests (counts, no repeats, each new chip's starter group). In the packaged build: open the World page, find "Broad genres", pick Thriller and Fantasy, and see which camera starters the Filming page offers.

## Not part of this plan
Genre pictures (the 81 pictures are not used; a picture chip would be its own plan because of the 21 MB size), changing the starters themselves.

## Decisions (your answers, 2026-12-01)
1. Broad words: all 10 in a new group "Broad genres".
2. A plain "Noir" chip: yes.
3. Popular tab: keep the old 24.
4. Costume Drama: skip.
Build order: this plan first (3.2.149), then plan 45 parts A and B, then 45 C, then 44.
