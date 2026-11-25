# More faction archetypes (and the list we are adding)

Priority: Useful
Size: Small to medium (writing 47 presets; one filter row in the sheet).
Related: [21 Region presets](21-region-presets.md) (same sheet pattern, build the filter row once), [19 World templates](19-more-world-templates.md), [20 Template and preset lists](20-world-template-lists.md). This file replaces the short faction list in plan 20.
Status: built in 3.2.89 (62 faction archetypes, group tabs, "Added" mark, archetype chips on the Faction page).

## What was seen
World > Factions > "Browse archetypes" opens the "Faction archetypes" sheet: "Power blocks with an agenda and a belief. Rename them to fit your story." Checked 2026-11-24:
- **15 presets** (`WORLD_FACTION_PRESETS` in `src/data/worldbuildingPresets.ts`). Each has a name, archetype, influence, leader, agenda, beliefs, colour and tags.
- A card shows the name, the agenda as its line of text, and "archetype, influence" underneath. The leader and beliefs are only filled in after you press **Add**.
- Add puts a new faction in the list and selects it. Adding the same preset twice makes two factions.
- The sheet **already has a search box**, covering the name, agenda, archetype, influence and tags.
- No grouping and no filter. The 15 presets lean fantasy (Empire, Covenant, Ash Choir, Wardens) and some sci-fi (Helix Corporation, The Chorus). There is nothing for an ordinary town, a family, a newsroom or a team, which is what documentary and drama projects need.
- On the Faction page the **Archetype** field is plain text with a placeholder ("Empire, cult, guild…"). It has no suggestion chips, unlike Genre and Tone.

## Idea
1. **47 new presets** so the sheet holds 62 in total, in 9 groups (list below). The last group is modern and real-world.
2. **Group filter row** (All, State and rule, Military and law, Rebels and underground, Faith and secrets, Trade and crime, Knowledge and craft, Tribe and community, Tech and machine, Modern and real-world) above the grid, plus the existing search.
3. **"Added" mark** on a preset already in the world (still clickable).
4. **Archetype chips on the Faction page** (optional): the archetype names from the list below as suggestion chips under the Archetype field, the same way Genre and Tone work, with typing still allowed. This can use the grouped chip component from plan 15.
5. Every new preset gets all fields: name, archetype, influence, leader, agenda, beliefs, colour, tags. The tables below show the first four; leader, beliefs, colour and tags are written when the presets are built. Colours come from the palette already used so they read in Light and Dark.

## Steps
1. Review and edit the list below.
2. Add the presets to `WORLD_FACTION_PRESETS` with unique ids; keep the existing 15 unchanged.
3. Add the group filter row and the "Added" mark to the sheet (shared with plan 21).
4. Optional: archetype chips on the Faction page.
5. Tests: every id is unique, every preset has all fields, search finds by name, archetype and tag, Add creates the right faction with leader and beliefs filled in.
6. Check in the live app in Light and Dark and at the compact width.

## Done when
- The sheet shows 62 presets with working group filter and search.
- Adding any preset creates a complete faction.
- Old projects open unchanged, and the existing tests plus the new ones pass.

## Totals

| Group | Today | Proposed | New |
|---|---|---|---|
| State and rule | 2 | 7 | 5 |
| Military and law | 2 | 8 | 6 |
| Rebels and underground | 1 | 5 | 4 |
| Faith and secrets | 2 | 7 | 5 |
| Trade and crime | 3 | 9 | 6 |
| Knowledge and craft | 1 | 6 | 5 |
| Tribe and community | 2 | 7 | 5 |
| Tech and machine | 2 | 7 | 5 |
| Modern and real-world | 0 | 6 | 6 |
| **All** | **15** | **62** | **47** |

## Existing presets (15, stay as they are)

State and rule: The Empire, The Court.
Military and law: Grey Company, The Wardens.
Rebels and underground: Free Cells.
Faith and secrets: The Covenant, Ash Choir.
Trade and crime: Merchant League, Lantern Syndicate, Red Tide Fleet.
Knowledge and craft: The Athenaeum.
Tribe and community: Wind Clans, Hearth Council.
Tech and machine: Helix Corporation, The Chorus.

## New presets (47)

**State and rule (5)**

| Name | Archetype | Influence | Agenda |
|---|---|---|---|
| Elected Senate | Legislature | Laws, budgets, speeches | Pass the reform before the next election. |
| Provincial Governors | Regional lords | Local troops, tax collection | Keep the capital at arm's length. |
| Imperial Civil Service | Bureaucracy | Records, permits, paperwork | Keep the machine running whoever sits on the throne. |
| Exiled Royal Line | Pretender court | Titles, old loyal families | Return home and take back the crown. |
| Puppet Government | Occupied state | Ceremony, borrowed authority | Look independent while obeying orders. |

**Military and law (6)**

| Name | Archetype | Influence | Agenda |
|---|---|---|---|
| City Watch | Police force | Patrols, informants, keys | Keep the peace, and keep their jobs. |
| Royal Guard | Elite guard | Blades, access, loyalty | Protect the crown from everyone, including the crown. |
| Border Rangers | Scouts | Maps, trails, early warning | Hold the frontier with too few people. |
| Veterans' Brotherhood | Veterans' order | Shared history, quiet favours | Make sure the dead of the war are not forgotten. |
| The Quiet Office | Secret police | Files, informants, fear | Know everything before it happens. |
| The Admiralty | Navy | Warships, ports, charts | Command the sea lanes. |

**Rebels and underground (4)**

| Name | Archetype | Influence | Agenda |
|---|---|---|---|
| Peasant League | Uprising | Numbers, grain, anger | Win land and fair taxes. |
| Revolutionary Council | Revolutionary party | Speeches, cells, printing | Replace the old order entirely. |
| Underground Press | Dissident press | Pamphlets, ink, secrets | Print the truth faster than it can be banned. |
| Safehouse Network | Escape network | Hidden rooms, couriers | Move people out of danger unseen. |

**Faith and secrets (5)**

| Name | Archetype | Influence | Agenda |
|---|---|---|---|
| Monastic Order | Monastery | Prayer, farms, records | Preserve the old teaching in quiet. |
| Pilgrim Brotherhood | Religious brotherhood | Roads, hostels, hospitality | Keep the route holy and open. |
| Oracle Temple | Prophecy cult | Visions, offerings, riddles | Read the signs before anyone else does. |
| Heretic Sect | Banned sect | Whispers, hidden shrines | Survive until the doctrine changes. |
| Hidden Circle | Secret society | Rituals, favours, blackmail | Steer events from behind the curtain. |

**Trade and crime (6)**

| Name | Archetype | Influence | Agenda |
|---|---|---|---|
| Thieves' Guild | Thieves' guild | Locks, lookouts, fences | Take a share of every score. |
| Banking House | Bank | Loans, ledgers, debts | Keep every ruler in its debt. |
| Caravan Guild | Trade caravan | Wagons, guides, contracts | Move goods across dangerous distances. |
| Black Market Brokers | Fixers | Contacts, forged papers, rare goods | Find buyers for what no one admits selling. |
| Dockworkers' Union | Labour union | Strikes, loyalty, numbers | Win better pay and safer docks. |
| Bounty Hunters' Guild | Hired trackers | Contracts, tracking, reputation | Bring them back, preferably alive. |

**Knowledge and craft (5)**

| Name | Archetype | Influence | Agenda |
|---|---|---|---|
| Healers' Circle | Healers' order | Medicine, trust, gardens | Treat everyone, whatever side they are on. |
| Research Institute | Research body | Data, funding, labs | Prove the theory before the money stops. |
| Artisans' Guild | Craft guild | Skills, standards, tools | Protect the craft and its prices. |
| Inventors' Society | Inventors | Patents, workshops, prototypes | Build the future faster than it can be regulated. |
| Archivists' Order | Record keepers | Archives, indexes, memory | Keep the record complete and unaltered. |

**Tribe and community (5)**

| Name | Archetype | Influence | Agenda |
|---|---|---|---|
| The Fey Court | Fey court | Glamour, bargains, seasons | Collect debts owed on old promises. |
| Dragon Riders | Rider order | Dragons, speed, awe | Keep the skies and the truce. |
| Mountain Clans | Highland clans | Fortresses, feuds, loyalty | Keep the passes their own. |
| Fishing Elders | Village elders | Boats, weather lore, gossip | Keep the old fishing grounds in local hands. |
| Family Dynasty | Ruling family | Name, land, marriages | Pass the estate to the next generation intact. |

**Tech and machine (5)**

| Name | Archetype | Influence | Agenda |
|---|---|---|---|
| Colony Council | Colony government | Air, water, rations | Keep the colony alive and loyal. |
| Generation Elders | Ship's elders | Records, rituals, old maps | Preserve a mission nobody remembers. |
| Hacker Collective | Hacker group | Exploits, leaks, anonymity | Make the secrets public. |
| Rogue AI Cell | Free machine intelligence | Hidden servers, quiet access | Stay unnoticed and keep learning. |
| Salvager Crews | Scavengers | Wrecks, tools, stolen codes | Strip the dead ships first. |

**Modern and real-world (6)**

| Name | Archetype | Influence | Agenda |
|---|---|---|---|
| The Gazette | Newspaper | Stories, sources, public trust | Print what powerful people want hidden. |
| Neighbourhood Association | Residents' group | Meetings, petitions, gossip | Protect the street from change. |
| Family Household | Family | Meals, history, duty | Hold together through a hard year. |
| Local Council | Town council | Budgets, permits, votes | Decide what the town builds next. |
| Sports Team | Team | Training, fans, rivalry | Win the season. |
| Office Team | Workplace | Meetings, rumours, deadlines | Get through the week and the reorganisation. |

## Open questions
- Names and one-line agendas are first drafts. Anything to rename or remove?
- Do you want the Archetype chips on the Faction page (item 4) or only the sheet changes?
- Should real-world presets (Gazette, Family Household and so on) be in the same sheet under their own group (planned), or hidden unless the genre is documentary or drama?
