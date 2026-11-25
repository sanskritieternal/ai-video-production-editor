# Deeper Genre chips on the World page

Priority: Useful
Size: Small to medium (data and one component; no saved-format change).
Related: [16 Deeper Tone chips](16-deeper-world-tone-chips.md) (shares the same chip component, so build the component change once).

## What was seen
On World > Universe the Genre field is a text box with 24 suggestion chips above it. Clicking a chip adds it to the text as a comma-separated list and clicking it again removes it, so several can be picked and any custom text can be typed. It works, with no limit on how many you add.

The weak point is depth, not function:
- The 24 genres are one flat list that mixes very different things (Cyberpunk, Western, Biography, How-to and education).
- There is nowhere to say how a story is built (political intrigue, heist, slow-burn mystery) separate from what world it is in.
- Genre shows all 24 chips at once, while era and technology show only 6 until "+N more" is pressed, so the rows behave differently.

Where it lives:
- List: `WORLD_GENRE_SUGGESTIONS` in `src/data/worldbuildingPresets.ts`.
- Chip component and toggle: `Chips`, `toggleListValue`, `hasChip` in `src/components/ProjectWorldbuildingPanel.tsx`; genre is used at about line 669.
- Saved value: a plain string (`world.genre`). Nothing else needs to change if it stays a string.

## Idea
1. **Grouped genre chips.** Category tabs above the chips: Fantasy, Sci-fi, Horror and thriller, Crime and noir, Historical and period, Real-world and documentary, Drama and romance, Comedy and satire, Animation and family. Each holds 6 to 10 sub-genres (about 80 to 100 in all). The 24 current names move into the right group and keep working. A "Popular" tab keeps the old quick list.
2. **New "Sub-genre / story blend" row**, also chips: political intrigue, heist, found family, slow-burn mystery, war epic, coming of age, revenge, survival, quest, courtroom and similar. Stored in a new optional string field on the world; older projects open with it empty.
3. **Search box** over the chips, for the long list.
4. **Selected chips shown first and counted** ("3 selected"), so a long list does not hide what is already chosen.
5. **Prompts use it.** Where the world summary is built (`worldbuildingPresets.ts` around line 747, which joins genre, tone and era), include the sub-genre field.

6. **Your own chips.** Today a custom genre can be typed into the box, but it never becomes a chip, so it must be typed again next time. Add an "Add" button (and Enter key) next to the field that turns the typed text into a chip. Custom chips:
   - appear in a "My genres" tab at the front, shown with the others and toggled the same way;
   - can be renamed or deleted (a small x on the chip in that tab);
   - are saved for the whole app (so every project can use them), not only the current project. A chip already used in a project stays in that project's text even if it is deleted from "My genres";
   - ignore duplicates of built-in chips (case-insensitive) and trim spaces and commas;
   - can be added to a sub-genre row the same way.
   Storage: app settings (the same place other user lists live; check where before building). Optional later: export and import the list as a small JSON file to move it to another PC.

Not planned: a single-choice dropdown. Free text plus chips stays, because mixing genres is the point.

## Proposed list

**93 genres in 10 groups** (24 exist today, marked *; 69 are new).

| Group | Count | Chips |
|---|---|---|
| Fantasy | 10 | Dark fantasy*, High fantasy*, Low fantasy, Urban fantasy*, Cozy fantasy*, Fairy tale*, Mythic antiquity*, Sword and sorcery, Gothic fantasy, Portal fantasy |
| Sci-fi | 11 | Space opera*, Cyberpunk*, Hard sci-fi*, Military sci-fi*, Post-apocalyptic*, Dystopia*, Solarpunk*, Steampunk*, Biopunk, Time travel, First contact |
| Horror and thriller | 10 | Cosmic horror*, Gothic horror, Folk horror, Supernatural horror, Psychological thriller, Survival horror, Slasher, Techno-thriller, Mystery, Paranormal investigation |
| Crime and noir | 8 | Noir crime*, Neo-noir, Detective mystery, Heist, Gangster, Police procedural, Legal drama, Spy thriller |
| Historical and period | 9 | Historical epic*, Period drama*, Western*, Ancient world, Medieval chronicle, War drama, Samurai and wuxia, Pirate adventure, Alternate history |
| Real-world and documentary | 11 | Documentary explainer*, Observational documentary*, Biography*, How-to and education*, True crime documentary, Nature documentary, Travel and culture, Investigative documentary, History documentary, Science explainer, Interview-led documentary |
| Drama and romance | 10 | Contemporary drama*, Romantic drama, Coming-of-age, Family saga, Social realism, Melodrama, Slice of life, Sports drama, Political drama, Musical drama |
| Comedy and satire | 8 | Romantic comedy, Black comedy, Satire, Parody, Mockumentary, Sitcom-style, Absurdist comedy, Buddy comedy |
| Action and adventure | 8 | Action thriller, Martial arts, Survival adventure, Disaster, Superhero, Road movie, Treasure hunt, Expedition |
| Animation and family | 8 | Family adventure, Kids' educational, Anime-style, Cartoon comedy, Fable and parable, Mythology retelling, Stop-motion fantasy, Children's bedtime story |

**20 sub-genre / story-blend chips** (all new): Political intrigue, Heist, Found family, Slow-burn mystery, War epic, Coming of age, Revenge, Survival, Quest, Courtroom, Love triangle, Rise and fall, Fish out of water, Underdog, Chosen one subverted, Betrayal, Redemption, Race against time, Locked room, Ensemble cast.

Some names appear in two places on purpose (Heist, Survival, Coming of age are both a genre and a story blend); the group they sit in decides which field they fill. The lists are a first draft to be reviewed before building.

## Steps
1. Write the grouped lists as data (`{ group, items[] }`), keeping the old flat export so nothing else breaks.
2. Extend `Chips` (or add `GroupedChips`) with tabs, search and selected count. Shared with plan 16.
3. Add the optional sub-genre field to the world type and default in `worldbuildingTypes.ts`, and to template presets that set genre (for example "Ashen Realms").
4. Add the field to the world summary line and prompt builders.
5. Tests: toggling across groups, a chip that appears in two groups, case-insensitive match, empty and old projects, the new field saving and reloading.
6. Check in the live app in Light and Dark and at the compact width, including a long selection wrapping cleanly.

## Done when
- Genre can be picked from the 93 grouped genres above plus free typing.
- The sub-genre row exists, saves, reloads and reaches the prompts.
- A typed genre can be added as a chip, appears under "My genres", survives closing and reopening the app, and can be renamed or deleted.
- Old projects open unchanged, and the existing tests plus the new ones pass.

## Open questions
- Should documentary and how-to formats stay in the genre list or move to their own group? (They are in the list today.)
- Exact wording of the categories and sub-genres, agreed before it is built.
- Should custom chips be app-wide (planned) or per project? App-wide is simpler to use; per project keeps a shared project clean.

Era and technology have the same flat-list limits and are planned in [17](17-deeper-world-era-technology-chips.md). Magic is not planned yet.

Status: built in 3.2.88 (grouped genre chips, search, My genres, Story blend row). Decisions: custom chips are saved for the whole app; the documentary and how-to genres stay in the genre list as their own group.
