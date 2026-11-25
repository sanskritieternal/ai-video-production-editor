# Deeper Era and Technology chips on the World page

Priority: Useful
Size: Small (data and the shared chip component; no saved-format change).
Related: [15 Genre](15-deeper-world-genre-chips.md) and [16 Tone](16-deeper-world-tone-chips.md). All three share one grouped, searchable chip component, so build that once under plan 15.

## What was seen
On World > Universe, Era and Technology are text boxes with suggestion chips, wired the same way as Genre and Tone: a click adds the chip to the text as comma-separated words, a second click removes it, custom text can be typed, and there is no limit on how many you add.

Checked 2026-11-24:
- Era has 16 chips and Technology has 12 (`WORLD_ERA_SUGGESTIONS`, `WORLD_TECH_SUGGESTIONS` in `src/data/worldbuildingPresets.ts`).
- Both show 6 chips until "+N more" is pressed (era "+10 more", technology "+6 more"). Genre shows all its chips at once, so the rows look inconsistent.
- Era is joined with genre and tone in the world summary line. Technology is also used: it is read by the style lock (`styleLock.ts`), the agent tools (`projectAgentTools.ts`) and the project package export, so what you pick does reach prompts.
- The built-in world templates fill Technology with a full sentence (for example "Clockwork, steam, aether engines, early telegraph."), so after loading a template no chip lights up even though the idea matches. Chips still work for anything picked by hand.
- The Era list mixes real history (Bronze age, Interwar years) with story-only moments (Long peace ending, First contact); Technology mixes real levels with fantasy ones (Arcane machinery). Both are one flat list.

Where it lives:
- Chips and toggle: `Chips`, `toggleListValue`, `hasChip` in `src/components/ProjectWorldbuildingPanel.tsx`; era at about line 679, technology at about lines 682 to 683.
- Saved values: plain strings (`world.era`, `world.technologyLevel`). Nothing else needs to change if they stay strings.

## Idea
1. **Grouped chips** for both rows, shown as tabs like genre and tone, with the same search box, "selected first" and count.
2. **Same show-more behaviour** as genre and tone, so all four rows match.
3. **Your own chips** ("My eras", "My technologies"), exactly as in plan 15 item 6: Add button and Enter, rename or delete, saved app-wide, built-in duplicates ignored.
4. **Templates match chips (optional).** Where a template sets technology as a sentence, either also set the matching chips or let the chips match on the first words, so the right chips light up after loading a template. Decide in review; it can be dropped if it adds risk.

## Proposed list

**47 eras in 6 groups** (16 exist today, marked *; 31 are new).

| Group | Count | Chips |
|---|---|---|
| Ancient and early | 8 | Prehistoric, Bronze age*, Iron age, Ancient world*, Classical antiquity, Timeless myth*, Biblical era, Age of empires |
| Medieval and early modern | 8 | Dark ages, Early medieval, Late medieval*, Feudal era, Renaissance, Age of exploration, Age of sail*, Early modern* |
| Industrial and modern | 10 | Industrial revolution*, Victorian era, Gilded age, Belle epoque, Roaring twenties, Interwar years*, World War era, Cold war, Postwar boom, Late 20th century |
| Present day | 6 | Contemporary*, Digital present*, Present day with historical roots*, Recent past, Social-media age, Post-pandemic world |
| Future | 9 | Near future*, Far future*, After the collapse*, First contact*, Long peace ending*, Post-human era, Interstellar age, Climate-crisis era, Deep future |
| Story-only ages | 6 | Age of heroes, Age of ruin, Age of magic, Mythic age, Lost golden age, Eve of war |

**40 technology levels in 5 groups** (12 exist today, marked *; 28 are new).

| Group | Count | Chips |
|---|---|---|
| Handmade and early | 7 | Stone and bone tools, Hand tools and natural materials*, Pre-industrial*, Bronze and iron working, Water mills and windmills, Animal-drawn transport, Sail and oar |
| Early industrial | 7 | Clockwork and steam*, Early electricity*, Gaslight and telegraph, Railways and ironworks, Diesel and radio, Printing press era, Black powder and cannon |
| Modern | 7 | Contemporary*, Everyday domestic life*, Smartphones and internet, Surveillance and data, Drones and robotics, AI assistants, Renewable energy |
| Advanced and future | 11 | Cybernetics and neural links*, Interstellar travel*, Biotech relics*, Salvaged tech*, Post-scarcity*, Faster-than-light travel, Artificial minds, Nanotechnology, Orbital habitats, Terraforming, Uploaded minds |
| Fantastical | 8 | Arcane machinery*, Alchemy and potions, Enchanted artefacts, Aether engines, Rune-powered devices, Living machines, Dream engines, Ancient lost technology |

The lists are a first draft to be reviewed before building. "Everyday domestic life" moved under Modern because it describes a present-day setting.

## Steps
1. Write the grouped lists as data, keeping the old flat exports.
2. Use the grouped chip component from plan 15 for both rows and set the same show-more behaviour.
3. Add the "My eras" and "My technologies" tabs with their own saved lists.
4. If item 4 is kept, update how templates set technology and era, and test that loading a template lights the right chips.
5. Tests: toggling across groups, case-insensitive match, empty and old projects, long selections, custom chips saving and reloading.
6. Check in the live app in Light and Dark and at the compact width.

## Done when
- Era can be picked from the 47 grouped chips and Technology from the 40, plus free typing.
- All four rows (genre, tone, era, technology) look and behave the same.
- A typed era or technology can be added as a chip, survives closing and reopening the app, and can be renamed or deleted.
- Old projects open unchanged, and the existing tests plus the new ones pass.

## Open questions
- Exact chips and group names, agreed before it is built.
- Keep "Story-only ages" in Era, or move it under the Look or Lore pages?
- Should the Magic row (10 chips, under "World rules, magic and history") get the same treatment next?

Status: built in 3.2.88 (grouped era and technology chips, My eras and My technologies, plus the Magic row with 45 magic styles); templates write chip names so the chips light up from 3.2.89.
