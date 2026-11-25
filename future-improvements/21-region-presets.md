# More region presets (and the list we are adding)

Priority: Useful
Size: Small to medium (writing 50 presets; one filter row in the sheet).
Related: [19 More world templates](19-more-world-templates.md), [20 Template and preset lists](20-world-template-lists.md). This file replaces the short region list in plan 20.
Status: built in 3.2.89 (78 region presets including the 10 modern ones, kind tabs, "Added" mark).

## What was seen
World > Map > "Region presets" opens a sheet: "Drop a ready-made region onto the map, then rename and move it." Checked 2026-11-24:
- **18 presets** (`WORLD_REGION_PRESETS` in `src/data/worldbuildingPresets.ts`), each with a name, kind, climate, terrain, one-line summary, colour and tags.
- There are **7 kinds**: Continent, Kingdom, City, Wildlands, Landmark, Sea, Route. Current count per kind: City 4, Kingdom 3, Wildlands 3, Sea 2, Landmark 2, Route 2, Continent 2.
- **Add** puts the region on the map and selects it. It works the same way each time, so adding the same preset twice makes two regions.
- The sheet **already has a search box**. It searches the name, the summary line, the kind and climate line and the tags.
- There is no filter by kind, and the grid is one flat list.
- The presets lean fantasy and a little sci-fi. There is nothing for a modern town, a school or a hospital, or for real-world and documentary projects, where the map is usually a few ordinary places.

## Idea
1. **50 new presets** so the sheet holds 68 in total. The first group below is generic fantasy and sci-fi, which is where the current list is thin. The last group is modern and real-world.
2. **Filter row by kind** (All, City, Kingdom, Wildlands, Sea, Landmark, Route, Continent) above the grid, so 68 presets stay easy to scan. Search stays.
3. **"Added" mark** on a preset already on the map (still clickable, in case you want a second one).
4. Each new preset gets the same fields as today: name, kind, climate, terrain, summary, colour and tags. Colours come from the palette already used, so they read in Light and Dark.

## Steps
1. Review and edit the list below.
2. Add the new presets to `WORLD_REGION_PRESETS` with unique ids; keep the existing 18 unchanged.
3. Add the kind filter row and the "Added" mark to the sheet.
4. Tests: every id is unique, every kind is a valid kind, every preset has all fields, search still finds by name and tag, Add puts the right region on the map.
5. Check in the live app in Light and Dark and at the compact width.

## Done when
- The sheet shows 68 presets with a working kind filter and search.
- Adding any preset puts a correct region on the map.
- Old projects open unchanged, and the existing tests plus the new ones pass.

## Totals

| Kind | Today | Proposed | New |
|---|---|---|---|
| City | 4 | 14 | 10 |
| Kingdom | 3 | 10 | 7 |
| Wildlands | 3 | 12 | 9 |
| Sea | 2 | 8 | 6 |
| Landmark | 2 | 10 | 8 |
| Route | 2 | 8 | 6 |
| Continent | 2 | 6 | 4 |
| **All** | **18** | **68** | **50** |

## Existing presets (18, stay as they are)

City: Capital City, Frontier Outpost, Megacity Core, Harbor Republic.
Kingdom: River Kingdom, Iron Marches, Desert Caliphate.
Wildlands: Cursed Forest, Volcanic Wastes, Dead Zone.
Sea: Sunken Sea, Inner Sea.
Landmark: Sky Citadel, Orbital Ring.
Route: Old Trade Road, Pilgrim Path.
Continent: Frozen North, Lost Continent.

## New presets (50)

**City (10)**

| Name | Climate | Terrain | Summary |
|---|---|---|---|
| Glacier Port | Freezing | Ice docks, whale-bone piers | Last open port before the ice. Everything arrives frozen and leaves expensive. |
| Sunless Undercity | Artificial dark | Tunnels, vaults, lamplit markets | A city below the city, where daylight is a rumour. |
| Colony Dome | Controlled | Pressurised domes on red rock | Every breath is rationed and every secret is overheard. |
| Market Town | Temperate | Crossroads, timber guildhalls | Farmers, pilgrims and smugglers all buy the same bread. |
| Scholars' Quarter | Mild | Libraries, canals, printing houses | Rival universities and one very old secret in the stacks. |
| Canal City | Humid, misty | Narrow canals, arched bridges | Every house has a boat and every boat has a debt. |
| Border Garrison Town | Dry, windy | Fort, barracks, one tavern | More soldiers than residents, all waiting for orders. |
| Airship Port | Thin, windy | Mooring masts on a cliff edge | Cargo, rumours and the occasional crash. |
| Quarantine Zone | Stagnant | Walled streets, sealed gates | Closed off, and not everyone inside wants out. |
| Festival City | Warm | Plazas, lantern streets | Always celebrating something and always hiding something. |

**Kingdom (7)**

| Name | Climate | Terrain | Summary |
|---|---|---|---|
| Terraced Highlands | Cool, misty | Stepped fields, cloud monasteries | Patient farmers under a king who rarely leaves his palace. |
| Merchant Principality | Mild | Coastal towns, counting houses | A tiny state richer than its neighbours and nervous about it. |
| Mountain Hold | Cold, thin air | Stone halls, fortified passes | Clans in the peaks. Every pass has a toll. |
| Island Dominion | Maritime | Archipelago, harbour forts | A fleet-minded realm that rules by who can reach whom. |
| Forest Realm | Damp, green | Canopy towns, timber roads | Rangers, timber and very old treaties. |
| Temple State | Dry | Terraced temples, pilgrim stairs | The priests collect the taxes and write the law. |
| Guild Republic | Temperate | Walled towns, workshops | Ruled by craft councils that never agree. |

**Wildlands (9)**

| Name | Climate | Terrain | Summary |
|---|---|---|---|
| Salt Flats | Blinding, dry | White plain, mirages | Nothing to hide behind, and everything looks closer than it is. |
| Crystal Canyon | Cool, echoing | Glowing crystal walls | Sound carries for miles, and so does light. |
| Fungal Caverns | Warm, damp | Giant mushrooms, spore mist | A second forest underground, with its own seasons. |
| Mangrove Delta | Humid | Tidal channels, stilt villages | The roads here are rivers that change their minds. |
| Misty Moors | Cold, foggy | Heather, standing stones | Paths vanish at dusk. |
| Black Glass Desert | Scorching | Fused sand, glittering dunes | Left behind by a weapon nobody names. |
| Bone Steppe | Windy, cold | Endless grass over giant bones | Herders follow the herds, and the herds follow the rain. |
| Haunted Marsh | Damp | Bog, drowned trees | Lights over the water that lead travellers wrong. |
| Reclaimed Suburbs | Mild | Vines over cul-de-sacs | Nature taking back the lawns, shared with scavengers and wolves. |

**Sea (6)**

| Name | Climate | Terrain | Summary |
|---|---|---|---|
| Floating Archipelago | Calm, high winds | Islands hovering above the water | Reached by rope-bridge, balloon or very good luck. |
| Storm Belt | Constant gales | Open water, lightning | Ships cross it once a year, in convoy, with prayers. |
| Frozen Sea | Arctic | Pack ice, leads of open water | Sledges in winter, icebreakers in spring, and nothing in between. |
| Pirate Shallows | Warm | Reef maze, hidden coves | Charts are secrets, and the secrets are for sale. |
| Drowned Coast | Humid, stormy | Flooded cities, rooftop villages | The old streets are canals now and the old signs are underwater. |
| Whale Road | Open ocean | Deep water, migration lanes | A sailing route that follows the whales and the superstitions. |

**Landmark (8)**

| Name | Climate | Terrain | Summary |
|---|---|---|---|
| Border Fortress Pass | Windy | Walled gorge, signal towers | One gate, one road and one garrison that never sleeps. |
| Derelict Shipyard | Rusting, salty | Cranes, dry docks, half-built hulls | Work stopped overnight and nobody explains why. |
| Lighthouse Rock | Stormy | Sea stack, spiral stair | The keeper has not left in years and the light has never gone out. |
| Standing Stone Ring | Cool | Hilltop circle | Sunrise on one day of the year does something to the stones. |
| Colossal Statue | Varies | Broken giant on a plain | Nobody remembers who it shows. Everyone has a theory. |
| Crashed Starship | Varies | Hull, scorched earth | The oldest building in the region and the newest mystery. |
| Hollow Mountain | Cool, echoing | Vast cavern, carved halls | A city that was dug out, not built. |
| Sealed Vault | Controlled | Blast door, silent corridors | Built to keep something in, or out. The records disagree. |

**Route (6)**

| Name | Climate | Terrain | Summary |
|---|---|---|---|
| Caravan Road | Dry | Wells, waystations, dunes | The slow way across the desert, and the only safe one. |
| River Highway | Mild | Barges, locks, riverside towns | Faster than any road, and every lock keeper has an opinion. |
| Smugglers' Tunnels | Cold, damp | Cellars, caves, tidal passages | Everyone knows they exist. Nobody knows where they end. |
| Iron Railway | Varies | Rails, tunnels, water towers | The line that made the empire possible and the target of every rebel. |
| Mountain Toll Pass | Alpine | Switchbacks, toll houses | One road over the peaks and a hand held out at every turn. |
| Airship Lane | High winds | Mooring towers, storm gaps | A timetable that the weather rewrites daily. |

**Continent (4)**

| Name | Climate | Terrain | Summary |
|---|---|---|---|
| Savanna Heartland | Warm, seasonal | Grass plains, river basins | Great herds, great distances and a great many borders on paper. |
| Jungle Continent | Humid | Canopy, rivers, ruined temples | Mapped from above and understood by almost no one. |
| Shattered Continent | Unstable | Broken plates, new coastlines | A world that split once and is still splitting. |
| Titan's Back | Mild | Forests on a vast moving creature | Villages ride on something that has been walking for centuries. |

## Modern and real-world presets (optional, second batch)

These suit documentary, drama and school or office stories. They are not counted above. If wanted, they add 10 more (total 78):

Small Town Main Street, Seaside Promenade, Farm and Fields, City Neighbourhood, University Campus, Hospital District, Industrial Estate, Village Square, Mountain Trail, Coastal Fishing Village.

## Open questions
- Should the modern and real-world batch go in now or later?
- Names and one-line summaries are first drafts. Anything to rename or remove?
- Should the filter row also cover the Faction and Place preset sheets (same pattern)? That is not planned yet.
