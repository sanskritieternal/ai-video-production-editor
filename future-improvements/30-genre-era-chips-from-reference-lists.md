# More Genre and Era chips (from the genre list and the era list)

Priority: Useful
Size: Small. Text only, in the chip lists of plan 18.
Status: built in 3.2.125 (APP-119); more chips came with 3.2.135 (APP-191) and 3.2.150 (APP-204, plan 43). Written 2026-11-27 from `F:\AI video improvement\genre_reference_list.md` and `F:\AI video improvement\era-options.md`.
Related: [15 Deeper Genre chips](15-deeper-world-genre-chips.md), [17 Deeper Era and Technology chips](17-deeper-world-era-technology-chips.md), [18 The chip lists](18-world-chip-lists.md).

## What we have (source read 2026-11-27)
`src/data/worldChipLists.ts`: 103 genre chips in 10 groups (at the time of writing; now 150 in 15); era chips in 6 groups that are story ages (Bronze age … Deep future) with no decades.

## Idea
**Genres.** Add the ones from the 70-genre list that no chip covers. A name match found these 28 (check each against the near names before adding, for example Noir against Noir crime): Pastoral Drama, Noir, Music Video, Tragedy, Surrealism, Absurdist, Experimental, Avant-Garde, Magical Realism, Gothic, Allegory, Existential Drama, Pulp Fiction, Science, Social and Ethnographic Documentary, Dance Film, Concert Film, Performance Film, Experimental Music Video, Abstract Visual, Visual Poetry, Fashion Film, Commercial / Advertisement, Art Film, Spaghetti Western, Colonial Drama, Frontier. Put them in the existing groups or two new ones ("Artistic and experimental", "Music and performance"). The file also advises keeping genre, cinematic style, visual style, mood and camera movement as separate fields; the World page already does.
**Eras.** Add a decade group "Decades" with 1930s, 1940s, 1960s, 1980s, 2000s, 2010s, 2020s next to what exists (the file's own list adds those to 1920s, 1950s, 1970s, 1990s), plus Today and Timeless. Note: the selector in the screenshot behind the era file is not in our source; this adds to the World era chips.

## Steps
1. Add the chips and groups in `worldChipLists.ts`; `worldChipLists.test.ts` covers shape and duplicates.
2. Check the World page shows them with search and the "My" tab as before.

## Done when
- The new chips appear, no duplicates of existing ones, tests pass.
