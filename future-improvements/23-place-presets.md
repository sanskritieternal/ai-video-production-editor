# More place presets (and the list we are adding)

Priority: Useful
Size: Small to medium (writing 50 presets; one filter row in the sheet).
Related: [21 Region presets](21-region-presets.md) and [22 Faction presets](22-faction-presets.md) (same sheet pattern, build the filter row once), [19 World templates](19-more-world-templates.md), [20 Template and preset lists](20-world-template-lists.md). This file replaces the short place list in plan 20.
Status: built in 3.2.89 (68 place presets, group tabs, "Added" mark). Container types were not renamed.

## What was seen
World > Places > "Browse" opens "Place presets": "Reusable locations for scenes and set design." Checked 2026-11-24:
- **18 presets** (`WORLD_ENVIRONMENT_PRESETS` in `src/data/worldbuildingPresets.ts`). Each has a name, container type, biome, mood, purpose, description, hazards and tags.
- A card shows the name, the description, and "container type, mood" underneath. Biome, purpose and hazards are filled in only after you press **Add**.
- There are **6 container types**: Region, City, Dungeon, Settlement, Frontier, Sanctuary. Current count: Sanctuary 5, City 4, Frontier 4, Dungeon 3, Settlement 2, **Region 0**. So the Region type exists but no preset uses it.
- The sheet **already has a search box**, covering the name, description, type, mood and tags. Add works as in the other sheets, so adding the same preset twice makes two places.
- No grouping and no filter. The 18 presets are mostly fantasy and historical (14), with 4 sci-fi. Nothing for a hospital, a classroom, a train station, a kitchen or an outdoor nature setting, which is what drama and documentary projects need.
- All the card dots are the same blue, so nothing tells the types apart at a glance.

## Idea
1. **50 new presets** so the sheet holds 68 in total, in 6 groups (list below). The last two groups (Nature and outdoors, Work and documentary) and part of Modern and urban serve real-world and documentary projects.
2. **Group filter row** (All, Fantasy and historical, Sci-fi, Horror and mystery, Modern and urban, Nature and outdoors, Work and documentary) above the grid, plus the existing search. Optionally a second filter by container type.
3. **Use the Region type** for large open settings (Coral Reef, Desert Dunes and similar), so the type is no longer empty.
4. **"Added" mark** on a preset already in the world, and a **colour dot per container type** so the grid is easier to scan.
5. Every new preset gets all fields. The tables below show name, container type, mood and description; biome, purpose, hazards and tags are written when the presets are built.

## Steps
1. Review and edit the list below.
2. Add the presets to `WORLD_ENVIRONMENT_PRESETS` with unique ids; keep the existing 18 unchanged. Add a group field to all 68.
3. Add the group filter, the "Added" mark and the type colours to the sheet (shared with plans 21 and 22).
4. Tests: every id is unique, every container type is valid, every preset has all fields, search finds by name, mood and tag, Add creates a complete place.
5. Check in the live app in Light and Dark and at the compact width.

## Done when
- The sheet shows 68 presets with working group filter and search.
- Adding any preset creates a complete place with biome, purpose and hazards filled in.
- Old projects open unchanged, and the existing tests plus the new ones pass.

## Totals

| Group | Today | Proposed | New |
|---|---|---|---|
| Fantasy and historical | 14 | 24 | 10 |
| Sci-fi | 4 | 13 | 9 |
| Horror and mystery | 0 | 6 | 6 |
| Modern and urban | 0 | 12 | 12 |
| Nature and outdoors | 0 | 8 | 8 |
| Work and documentary | 0 | 5 | 5 |
| **All** | **18** | **68** | **50** |

| Container type | Today | Proposed | New |
|---|---|---|---|
| Region | 0 | 6 | 6 |
| City | 4 | 14 | 10 |
| Dungeon | 3 | 9 | 6 |
| Settlement | 2 | 17 | 15 |
| Frontier | 4 | 10 | 6 |
| Sanctuary | 5 | 12 | 7 |
| **All** | **18** | **68** | **50** |

## Existing presets (18, stay as they are)

Fantasy and historical (14): Throne Hall, Waystation Tavern, Night Bazaar, Ancient Ruins, Cathedral, Battlefield Aftermath, Harbour at Dawn, Forbidden Library, Abandoned Mine, Cliff Prison, Mountain Observatory, Hidden Oasis, Hearth Village, Broken Bridge.
Sci-fi (4): Underground Lab, Station Dock, Orbital Greenhouse, Undercity Slums.

## New presets (50)

**Fantasy and historical (10)**

| Name | Type | Mood | Description |
|---|---|---|---|
| Blacksmith Forge | Settlement | Hot, loud | Anvil, bellows and a sword half finished. |
| Castle Courtyard | City | Busy, watchful | Banners, horses and a gate that never fully closes. |
| Witch's Cottage | Settlement | Odd, warm | Herbs drying, a cat that watches, a door that opens inward. |
| Dragon Lair | Dungeon | Awed, hot | Gold over a cavern floor, warm stone and one eye opening. |
| Tournament Field | City | Festive, tense | Pennants, sand and a crowd holding its breath. |
| Elven Treehouse Village | Settlement | Serene | Walkways between giant trunks, lanterns and quiet singing. |
| Dwarven Great Hall | City | Boisterous | Carved pillars, long tables and a fire the size of a house. |
| Wizard's Tower | Sanctuary | Cluttered, humming | A spiral stair, floating books and a window onto the wrong sky. |
| Crypt of Kings | Dungeon | Cold, reverent | Stone coffins, carved names and dust that has not moved. |
| Moonlit Sacred Grove | Sanctuary | Hushed | Ancient trees, a still pool and offerings hung from branches. |

**Sci-fi (9)**

| Name | Type | Mood | Description |
|---|---|---|---|
| Spaceship Bridge | Frontier | Tense, focused | Glowing consoles, a captain's chair and a viewport full of stars. |
| Cryo Bay | Dungeon | Silent, cold | Rows of frosted pods and one that is open. |
| Neon Alley | City | Wet, electric | Rain, holographic signs and steam from a noodle stall. |
| Hacker Den | Settlement | Cluttered, secret | Cables, cold coffee and a wall of screens. |
| Robot Repair Shop | Settlement | Quirky, warm | Parts bins, half-built droids and a radio playing old songs. |
| Alien Marketplace | City | Strange, busy | Stalls selling things nobody can name in languages nobody shares. |
| Asteroid Mining Camp | Frontier | Gritty, lonely | Pressure tents, drills and a long way home. |
| Orbital Habitat Ring | Region | Calm, vast | Curved streets that climb up into the sky. |
| Data Vault | Dungeon | Sterile, humming | Aisles of servers and a door that logs every entry. |

**Horror and mystery (6)**

| Name | Type | Mood | Description |
|---|---|---|---|
| Abandoned Hospital Wing | Dungeon | Uneasy | Empty gurneys, flickering lights and a call button that lights up. |
| Foggy Graveyard | Sanctuary | Eerie | Leaning stones, mist at knee height and a fresh grave. |
| Locked Study | Settlement | Hushed, suspicious | Leather chairs, a ticking clock and one missing book. |
| Lighthouse | Frontier | Lonely, stormy | A spiral stair, a lamp that has never gone out and waves below. |
| Secret Passage | Dungeon | Claustrophobic | Behind the bookcase: stone steps, cold air and a candle stub. |
| Séance Room | Settlement | Tense, hushed | A round table, drawn curtains and candle flames leaning the same way. |

**Modern and urban (12)**

| Name | Type | Mood | Description |
|---|---|---|---|
| Rooftop Garden | Sanctuary | Calm, hidden | Planters, string lights and the whole city below. |
| Train Station | City | Busy, transitional | Departure boards, echoing announcements and strangers crossing paths. |
| Hospital Ward | Settlement | Hushed, anxious | Beeping monitors, night shift and a window at the end of the hall. |
| Market Square | City | Lively | Fruit stalls, bargaining, pigeons and a clock tower. |
| Arena | City | Roaring | Floodlights, a packed crowd and one person waiting in the tunnel. |
| Metro Platform | City | Echoing, restless | Tiled walls, late trains and a busker's guitar. |
| Farmhouse Kitchen | Settlement | Warm | A wooden table, a kettle and a family's history in the drawers. |
| Classroom | Settlement | Focused, restless | Rows of desks, chalk dust and a window everyone looks out of. |
| Newsroom Floor | Settlement | Fast, noisy | Ringing phones, a deadline on the wall and someone shouting for a headline. |
| Late-Night Diner | Settlement | Quiet, wistful | A neon sign, a lone waitress and rain on the glass. |
| Courtroom | City | Tense, formal | Wood panels, a gavel and twelve people deciding. |
| Archive Vault | Sanctuary | Hushed | Steel shelves, white gloves and a reading room with one light on. |

**Nature and outdoors (8)**

| Name | Type | Mood | Description |
|---|---|---|---|
| Misty Mountain Pass | Frontier | Cold, exposed | Switchbacks, wind and a single cairn. |
| Coral Reef | Region | Bright, quiet | Colour, shoals and a shipwreck below. |
| Desert Dunes | Region | Vast, silent | Wind-carved ridges and no tracks but yours. |
| Autumn Forest Path | Region | Peaceful | Leaves underfoot, low sun and the sound of a stream. |
| Frozen Lake | Frontier | Eerie, bright | Black ice, cracking sounds and a hole where someone fell. |
| Wildflower Meadow | Region | Gentle | Tall grass, bees and a single old tree. |
| Rainforest Canopy | Region | Dense, loud | Layers of green, birdsong and moving shadows. |
| Waterfall Basin | Sanctuary | Awed | Spray, rainbows and a pool no one has measured. |

**Work and documentary (5)**

| Name | Type | Mood | Description |
|---|---|---|---|
| Workshop Bench | Settlement | Focused, warm | Tools on a pegboard, sawdust and one project half finished. |
| Test Kitchen | Settlement | Busy, bright | Stainless steel, steam and a tasting spoon in every hand. |
| Research Lab Bench | Settlement | Quiet, precise | Glassware and a whiteboard of crossed-out ideas. |
| Field Camp | Frontier | Practical, remote | Tents, notebooks and a map pinned under a stone. |
| Museum Gallery | Sanctuary | Hushed, spacious | White walls, low light and one object everyone stops at. |

## Open questions
- Names and descriptions are first drafts. Anything to rename or remove?
- The container type is a loose label (for example Hospital Ward is a "Settlement"). Is that good enough, or should some types be renamed (such as Indoor and Outdoor)? Renaming would touch saved worlds, so it is not planned.
- Should the group filter and "Added" mark also be added to the Lore (glossary pack) sheet, which has the same layout?
