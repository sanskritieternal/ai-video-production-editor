import type {
  WorldEnvironmentPreset,
  WorldFactionPreset,
  WorldGlossaryPack,
  WorldRegionPreset,
} from './worldbuildingPresets.ts';

/**
 * Presets added after the first 18 regions, 15 factions, 18 places and 6 glossary packs.
 * Lists are documented in future-improvements/21-region-presets.md, 22-faction-presets.md, 23-place-presets.md and 20-world-template-lists.md.
 * Type-only import from worldbuildingPresets, which appends these lists to its own.
 */

const slug = (name: string) => name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* ─── Regions ─── */

type RegionKind = WorldRegionPreset['kind'];
type RegionRow = [name: string, kind: RegionKind, climate: string, terrain: string, summary: string, tags: string];

const REGION_COLORS: Record<RegionKind, string[]> = {
  city: ['#d8b46a', '#ff7ab6', '#6ec6c1', '#c08457', '#e9c46a', '#4fb3e8'],
  kingdom: ['#7cc0a5', '#8d97a6', '#e9c46a', '#c9a7ff', '#6ec6c1'],
  wildlands: ['#57b894', '#dd7c7c', '#b7c46a', '#9fd3ff', '#c08457'],
  sea: ['#5aa9e6', '#4fb3e8', '#6ec6c1', '#9fd3ff'],
  landmark: ['#aab4ff', '#7c8cff', '#c9a7ff', '#e9c46a'],
  route: ['#b3bbc7', '#c9a7ff', '#c08457', '#8d97a6'],
  continent: ['#9fd3ff', '#57b894', '#e9c46a', '#c9a7ff'],
};

const REGION_ROWS: RegionRow[] = [
  // City
  ['Glacier Port', 'city', 'Freezing', 'Ice docks, whale-bone piers', 'Last open port before the ice. Everything arrives frozen and leaves expensive.', 'port cold trade'],
  ['Sunless Undercity', 'city', 'Artificial dark', 'Tunnels, vaults, lamplit markets', 'A city below the city, where daylight is a rumour.', 'underground urban secret'],
  ['Colony Dome', 'city', 'Controlled', 'Pressurised domes on red rock', 'Every breath is rationed and every secret is overheard.', 'scifi colony survival'],
  ['Market Town', 'city', 'Temperate', 'Crossroads, timber guildhalls', 'Farmers, pilgrims and smugglers all buy the same bread.', 'town trade crossroads'],
  ["Scholars' Quarter", 'city', 'Mild', 'Libraries, canals, printing houses', 'Rival universities and one very old secret in the stacks.', 'knowledge urban'],
  ['Canal City', 'city', 'Humid, misty', 'Narrow canals, arched bridges', 'Every house has a boat and every boat has a debt.', 'water urban trade'],
  ['Border Garrison Town', 'city', 'Dry, windy', 'Fort, barracks, one tavern', 'More soldiers than residents, all waiting for orders.', 'war border small'],
  ['Airship Port', 'city', 'Thin, windy', 'Mooring masts on a cliff edge', 'Cargo, rumours and the occasional crash.', 'travel steampunk'],
  ['Quarantine Zone', 'city', 'Stagnant', 'Walled streets, sealed gates', 'Closed off, and not everyone inside wants out.', 'horror disease urban'],
  ['Festival City', 'city', 'Warm', 'Plazas, lantern streets', 'Always celebrating something and always hiding something.', 'culture urban crowd'],
  // Kingdom
  ['Terraced Highlands', 'kingdom', 'Cool, misty', 'Stepped fields, cloud monasteries', 'Patient farmers under a king who rarely leaves his palace.', 'kingdom farming faith'],
  ['Merchant Principality', 'kingdom', 'Mild', 'Coastal towns, counting houses', 'A tiny state richer than its neighbours and nervous about it.', 'kingdom wealth trade'],
  ['Mountain Hold', 'kingdom', 'Cold, thin air', 'Stone halls, fortified passes', 'Clans in the peaks. Every pass has a toll.', 'kingdom war mountain'],
  ['Island Dominion', 'kingdom', 'Maritime', 'Archipelago, harbour forts', 'A fleet-minded realm that rules by who can reach whom.', 'kingdom sea navy'],
  ['Forest Realm', 'kingdom', 'Damp, green', 'Canopy towns, timber roads', 'Rangers, timber and very old treaties.', 'kingdom nature'],
  ['Temple State', 'kingdom', 'Dry', 'Terraced temples, pilgrim stairs', 'The priests collect the taxes and write the law.', 'kingdom faith law'],
  ['Guild Republic', 'kingdom', 'Temperate', 'Walled towns, workshops', 'Ruled by craft councils that never agree.', 'kingdom politics craft'],
  // Wildlands
  ['Salt Flats', 'wildlands', 'Blinding, dry', 'White plain, mirages', 'Nothing to hide behind, and everything looks closer than it is.', 'wild desert'],
  ['Crystal Canyon', 'wildlands', 'Cool, echoing', 'Glowing crystal walls', 'Sound carries for miles, and so does light.', 'wild wonder'],
  ['Fungal Caverns', 'wildlands', 'Warm, damp', 'Giant mushrooms, spore mist', 'A second forest underground, with its own seasons.', 'wild underground strange'],
  ['Mangrove Delta', 'wildlands', 'Humid', 'Tidal channels, stilt villages', 'The roads here are rivers that change their minds.', 'wild water'],
  ['Misty Moors', 'wildlands', 'Cold, foggy', 'Heather, standing stones', 'Paths vanish at dusk.', 'wild horror folk'],
  ['Black Glass Desert', 'wildlands', 'Scorching', 'Fused sand, glittering dunes', 'Left behind by a weapon nobody names.', 'wild apocalypse desert'],
  ['Bone Steppe', 'wildlands', 'Windy, cold', 'Endless grass over giant bones', 'Herders follow the herds, and the herds follow the rain.', 'wild nomad plains'],
  ['Haunted Marsh', 'wildlands', 'Damp', 'Bog, drowned trees', 'Lights over the water that lead travellers wrong.', 'wild horror'],
  ['Reclaimed Suburbs', 'wildlands', 'Mild', 'Vines over cul-de-sacs', 'Nature taking back the lawns, shared with scavengers and wolves.', 'wild apocalypse ruin'],
  // Sea
  ['Floating Archipelago', 'sea', 'Calm, high winds', 'Islands hovering above the water', 'Reached by rope-bridge, balloon or very good luck.', 'sea wonder fantasy'],
  ['Storm Belt', 'sea', 'Constant gales', 'Open water, lightning', 'Ships cross it once a year, in convoy, with prayers.', 'sea danger'],
  ['Frozen Sea', 'sea', 'Arctic', 'Pack ice, leads of open water', 'Sledges in winter, icebreakers in spring, and nothing in between.', 'sea cold'],
  ['Pirate Shallows', 'sea', 'Warm', 'Reef maze, hidden coves', 'Charts are secrets, and the secrets are for sale.', 'sea crime'],
  ['Drowned Coast', 'sea', 'Humid, stormy', 'Flooded cities, rooftop villages', 'The old streets are canals now and the old signs are underwater.', 'sea ruin'],
  ['Whale Road', 'sea', 'Open ocean', 'Deep water, migration lanes', 'A sailing route that follows the whales and the superstitions.', 'sea travel myth'],
  // Landmark
  ['Border Fortress Pass', 'landmark', 'Windy', 'Walled gorge, signal towers', 'One gate, one road and one garrison that never sleeps.', 'landmark fortress war'],
  ['Derelict Shipyard', 'landmark', 'Rusting, salty', 'Cranes, dry docks, half-built hulls', 'Work stopped overnight and nobody explains why.', 'landmark ruin mystery'],
  ['Lighthouse Rock', 'landmark', 'Stormy', 'Sea stack, spiral stair', 'The keeper has not left in years and the light has never gone out.', 'landmark sea lonely'],
  ['Standing Stone Ring', 'landmark', 'Cool', 'Hilltop circle', 'Sunrise on one day of the year does something to the stones.', 'landmark myth'],
  ['Colossal Statue', 'landmark', 'Varies', 'Broken giant on a plain', 'Nobody remembers who it shows. Everyone has a theory.', 'landmark ruin wonder'],
  ['Crashed Starship', 'landmark', 'Varies', 'Hull, scorched earth', 'The oldest building in the region and the newest mystery.', 'landmark scifi mystery'],
  ['Hollow Mountain', 'landmark', 'Cool, echoing', 'Vast cavern, carved halls', 'A city that was dug out, not built.', 'landmark underground'],
  ['Sealed Vault', 'landmark', 'Controlled', 'Blast door, silent corridors', 'Built to keep something in, or out. The records disagree.', 'landmark scifi secret'],
  // Route
  ['Caravan Road', 'route', 'Dry', 'Wells, waystations, dunes', 'The slow way across the desert, and the only safe one.', 'route trade desert'],
  ['River Highway', 'route', 'Mild', 'Barges, locks, riverside towns', 'Faster than any road, and every lock keeper has an opinion.', 'route trade water'],
  ["Smugglers' Tunnels", 'route', 'Cold, damp', 'Cellars, caves, tidal passages', 'Everyone knows they exist. Nobody knows where they end.', 'route crime secret'],
  ['Iron Railway', 'route', 'Varies', 'Rails, tunnels, water towers', 'The line that made the empire possible and the target of every rebel.', 'route industry war'],
  ['Mountain Toll Pass', 'route', 'Alpine', 'Switchbacks, toll houses', 'One road over the peaks and a hand held out at every turn.', 'route mountain trade'],
  ['Airship Lane', 'route', 'High winds', 'Mooring towers, storm gaps', "A timetable that the weather rewrites daily.", 'route steampunk travel'],
  // Continent
  ['Savanna Heartland', 'continent', 'Warm, seasonal', 'Grass plains, river basins', 'Great herds, great distances and a great many borders on paper.', 'continent plains'],
  ['Jungle Continent', 'continent', 'Humid', 'Canopy, rivers, ruined temples', 'Mapped from above and understood by almost no one.', 'continent exploration ruin'],
  ['Shattered Continent', 'continent', 'Unstable', 'Broken plates, new coastlines', 'A world that split once and is still splitting.', 'continent apocalypse'],
  ["Titan's Back", 'continent', 'Mild', 'Forests on a vast moving creature', 'Villages ride on something that has been walking for centuries.', 'continent myth wonder'],
  // Modern and real-world (optional batch)
  ['Small Town Main Street', 'city', 'Temperate', 'Shopfronts, a clock, one traffic light', 'Everybody knows everybody, and everybody has an opinion.', 'modern town community'],
  ['Seaside Promenade', 'landmark', 'Breezy', 'Pier, kiosks, long sea wall', 'Out of season it is quiet and a little sad. In season it is loud.', 'modern coast leisure'],
  ['Farm and Fields', 'wildlands', 'Seasonal', 'Barns, hedgerows, a long track', 'The work follows the weather and the weather follows no one.', 'modern rural farming'],
  ['City Neighbourhood', 'city', 'Temperate', 'Apartment blocks, corner shops, a park', 'A few streets that feel like a village inside a city.', 'modern urban community'],
  ['University Campus', 'landmark', 'Mild', 'Lawns, lecture halls, a library tower', 'Young people, old buildings and very strong coffee.', 'modern education'],
  ['Hospital District', 'city', 'Controlled', 'Wards, car parks, a 24-hour cafe', 'Never fully asleep. Everything here matters to someone.', 'modern care urban'],
  ['Industrial Estate', 'city', 'Grey', 'Warehouses, loading bays, chain-link', 'Where goods are made, stored and shipped before dawn.', 'modern work industry'],
  ['Village Square', 'city', 'Mild', 'Well, church or temple, a market day', 'The meeting place for news, weddings and arguments.', 'modern village community'],
  ['Mountain Trail', 'route', 'Alpine', 'Switchbacks, huts, viewpoints', 'A path walked for work, worship or pleasure, and sometimes all three.', 'modern nature travel'],
  ['Coastal Fishing Village', 'city', 'Salty', 'Harbour, drying racks, brightly painted boats', 'The tide sets the day, and the catch sets the mood.', 'modern coast work'],
];

export const EXTRA_REGION_PRESETS: WorldRegionPreset[] = (() => {
  const used: Partial<Record<RegionKind, number>> = {};
  return REGION_ROWS.map(([name, kind, climate, terrain, summary, tags]) => {
    const index = used[kind] || 0;
    used[kind] = index + 1;
    const palette = REGION_COLORS[kind];
    return { id: slug(name), name, kind, climate, terrain, summary, color: palette[index % palette.length], tags: [kind, ...tags.split(' ')] };
  });
})();

/* ─── Factions ─── */

export const FACTION_GROUPS = [
  'State and rule',
  'Military and law',
  'Rebels and underground',
  'Faith and secrets',
  'Trade and crime',
  'Knowledge and craft',
  'Tribe and community',
  'Tech and machine',
  'Modern and real-world',
] as const;

/** Group of each of the original 15 factions. */
export const BASE_FACTION_GROUP: Record<string, string> = {
  empire: 'State and rule', 'royal-court': 'State and rule',
  mercenaries: 'Military and law', inquisition: 'Military and law',
  rebels: 'Rebels and underground',
  church: 'Faith and secrets', cult: 'Faith and secrets',
  'merchant-guild': 'Trade and crime', syndicate: 'Trade and crime', pirates: 'Trade and crime',
  scholars: 'Knowledge and craft',
  nomads: 'Tribe and community', 'resistance-village': 'Tribe and community',
  corporation: 'Tech and machine', 'ai-collective': 'Tech and machine',
};

type FactionRow = [group: (typeof FACTION_GROUPS)[number], name: string, archetype: string, influence: string, leader: string, agenda: string, beliefs: string, tags: string];

const FACTION_COLORS = ['#d8b46a', '#dd7c7c', '#6ec6c1', '#c9a7ff', '#8d97a6', '#b3bbc7', '#7c8cff', '#ff7ab6', '#c08457', '#4fb3e8', '#e9c46a', '#9fd3ff', '#57b894'];

const FACTION_ROWS: FactionRow[] = [
  ['State and rule', 'Elected Senate', 'Legislature', 'Laws, budgets, speeches', 'A speaker who never lost a vote until this year', 'Pass the reform before the next election.', 'Arguments, not armies, settle things.', 'state politics'],
  ['State and rule', 'Provincial Governors', 'Regional lords', 'Local troops, tax collection', 'The oldest governor, by seniority and spite', 'Keep the capital at arm\'s length.', 'Power belongs to those who hold the ground.', 'state power'],
  ['State and rule', 'Imperial Civil Service', 'Bureaucracy', 'Records, permits, paperwork', 'A chief clerk nobody has ever seen leave the building', 'Keep the machine running whoever sits on the throne.', 'Order is a form that must be filled in.', 'state institution'],
  ['State and rule', 'Exiled Royal Line', 'Pretender court', 'Titles, old loyal families', 'A claimant who remembers the palace as a child', 'Return home and take back the crown.', 'The throne is theirs by blood and by oath.', 'state exile'],
  ['State and rule', 'Puppet Government', 'Occupied state', 'Ceremony, borrowed authority', 'A president who signs what he is handed', 'Look independent while obeying orders.', 'Survival is a kind of loyalty.', 'state occupation'],
  ['Military and law', 'City Watch', 'Police force', 'Patrols, informants, keys', 'A sergeant who knows every alley', 'Keep the peace, and keep their jobs.', 'A quiet street is a successful one.', 'law city'],
  ['Military and law', 'Royal Guard', 'Elite guard', 'Blades, access, loyalty', 'A captain who has not slept in the palace for years', 'Protect the crown from everyone, including the crown.', 'Duty outlives the one who gives the orders.', 'military palace'],
  ['Military and law', 'Border Rangers', 'Scouts', 'Maps, trails, early warning', 'A tracker who talks to no one before noon', 'Hold the frontier with too few people.', 'The wild is a neighbour, not an enemy.', 'military border'],
  ['Military and law', "Veterans' Brotherhood", "Veterans' order", 'Shared history, quiet favours', 'A one-armed sergeant major', 'Make sure the dead of the war are not forgotten.', 'Nobody owes more than those who came back.', 'military community'],
  ['Military and law', 'The Quiet Office', 'Secret police', 'Files, informants, fear', 'A director known only by a number', 'Know everything before it happens.', 'Safety is certainty, and certainty needs files.', 'law dread'],
  ['Military and law', 'The Admiralty', 'Navy', 'Warships, ports, charts', 'A grand admiral with a lifelong feud', 'Command the sea lanes.', 'Whoever holds the sea holds everything else.', 'military sea'],
  ['Rebels and underground', 'Peasant League', 'Uprising', 'Numbers, grain, anger', 'A farmer who can read and is afraid of it', 'Win land and fair taxes.', 'The land belongs to the hands that work it.', 'rebel rural'],
  ['Rebels and underground', 'Revolutionary Council', 'Revolutionary party', 'Speeches, cells, printing', 'A chairman who keeps changing his name', 'Replace the old order entirely.', 'Nothing worth keeping survived the old order.', 'rebel politics'],
  ['Rebels and underground', 'Underground Press', 'Dissident press', 'Pamphlets, ink, secrets', 'An editor who prints from a different cellar each week', 'Print the truth faster than it can be banned.', 'A secret kept is a lie told twice.', 'rebel media'],
  ['Rebels and underground', 'Safehouse Network', 'Escape network', 'Hidden rooms, couriers', 'A baker with a false floor', 'Move people out of danger unseen.', 'Every door can be a way out.', 'rebel underground'],
  ['Faith and secrets', 'Monastic Order', 'Monastery', 'Prayer, farms, records', 'An abbot who has taken a vow of silence', 'Preserve the old teaching in quiet.', 'Patience is the only prayer that is always answered.', 'faith institution'],
  ['Faith and secrets', 'Pilgrim Brotherhood', 'Religious brotherhood', 'Roads, hostels, hospitality', 'A guide who has walked the route forty times', 'Keep the route holy and open.', 'The journey is the vow.', 'faith travel'],
  ['Faith and secrets', 'Oracle Temple', 'Prophecy cult', 'Visions, offerings, riddles', 'A seer who answers every question with another', 'Read the signs before anyone else does.', 'The future is already written and only needs reading.', 'faith prophecy'],
  ['Faith and secrets', 'Heretic Sect', 'Banned sect', 'Whispers, hidden shrines', 'A preacher with a price on their head', 'Survive until the doctrine changes.', 'Doubt is the beginning of faith.', 'faith underground'],
  ['Faith and secrets', 'Hidden Circle', 'Secret society', 'Rituals, favours, blackmail', 'Seven masked members and one empty chair', 'Steer events from behind the curtain.', 'The world is run by those who are not seen.', 'secret power'],
  ['Trade and crime', "Thieves' Guild", "Thieves' guild", 'Locks, lookouts, fences', 'A retired burglar everyone calls Aunt', 'Take a share of every score.', 'Everyone steals; some of us keep books.', 'crime city'],
  ['Trade and crime', 'Banking House', 'Bank', 'Loans, ledgers, debts', 'A matriarch who has never raised her voice', 'Keep every ruler in its debt.', 'A debt is the strongest rope there is.', 'money power'],
  ['Trade and crime', 'Caravan Guild', 'Trade caravan', 'Wagons, guides, contracts', 'A caravan master with three languages and no home', 'Move goods across dangerous distances.', 'Roads make peace; peace makes profit.', 'trade travel'],
  ['Trade and crime', 'Black Market Brokers', 'Fixers', 'Contacts, forged papers, rare goods', 'A voice on a bad phone line', 'Find buyers for what no one admits selling.', 'There is always a buyer.', 'crime trade'],
  ['Trade and crime', "Dockworkers' Union", 'Labour union', 'Strikes, loyalty, numbers', 'A steward with a famous temper', 'Win better pay and safer docks.', 'A ship does not move unless we say so.', 'labour sea'],
  ['Trade and crime', "Bounty Hunters' Guild", 'Hired trackers', 'Contracts, tracking, reputation', 'A veteran tracker with a long list of names', 'Bring them back, preferably alive.', 'Everyone is somebody\'s job.', 'crime law'],
  ['Knowledge and craft', "Healers' Circle", "Healers' order", 'Medicine, trust, gardens', 'An elder who has buried more patients than anyone', 'Treat everyone, whatever side they are on.', 'The sick have no flag.', 'knowledge care'],
  ['Knowledge and craft', 'Research Institute', 'Research body', 'Data, funding, labs', 'A director who is always one grant away from closing', 'Prove the theory before the money stops.', 'Evidence is the only authority.', 'knowledge science'],
  ['Knowledge and craft', "Artisans' Guild", 'Craft guild', 'Skills, standards, tools', 'A master glassblower with strict ideas', 'Protect the craft and its prices.', 'Quality is a promise kept by hand.', 'craft trade'],
  ['Knowledge and craft', "Inventors' Society", 'Inventors', 'Patents, workshops, prototypes', 'A founder whose best idea burned the first workshop', 'Build the future faster than it can be regulated.', 'Every limit is a problem not yet solved.', 'knowledge tech'],
  ['Knowledge and craft', "Archivists' Order", 'Record keepers', 'Archives, indexes, memory', 'A chief archivist who forgets nothing', 'Keep the record complete and unaltered.', 'What is not written did not happen.', 'knowledge institution'],
  ['Tribe and community', 'The Fey Court', 'Fey court', 'Glamour, bargains, seasons', 'A queen who never lies and never answers plainly', 'Collect debts owed on old promises.', 'A bargain is the only law.', 'myth court'],
  ['Tribe and community', 'Dragon Riders', 'Rider order', 'Dragons, speed, awe', 'A flight leader with a scarred wing-mate', 'Keep the skies and the truce.', 'Trust is earned in the air.', 'fantasy military'],
  ['Tribe and community', 'Mountain Clans', 'Highland clans', 'Fortresses, feuds, loyalty', 'A council of the oldest grandmothers', 'Keep the passes their own.', 'The mountain remembers who stayed.', 'tribe mountain'],
  ['Tribe and community', 'Fishing Elders', 'Village elders', 'Boats, weather lore, gossip', 'A harbour matriarch who reads the sky', 'Keep the old fishing grounds in local hands.', 'The sea feeds those who respect it.', 'community sea'],
  ['Tribe and community', 'Family Dynasty', 'Ruling family', 'Name, land, marriages', 'A patriarch with a secret second will', 'Pass the estate to the next generation intact.', 'The name is worth more than any one of us.', 'family power'],
  ['Tech and machine', 'Colony Council', 'Colony government', 'Air, water, rations', 'An elected administrator with a tight majority', 'Keep the colony alive and loyal.', 'Survival comes before freedom.', 'scifi colony'],
  ['Tech and machine', 'Generation Elders', "Ship's elders", 'Records, rituals, old maps', 'The oldest living navigator', 'Preserve a mission nobody remembers.', 'The destination still exists, even if we cannot see it.', 'scifi ship'],
  ['Tech and machine', 'Hacker Collective', 'Hacker group', 'Exploits, leaks, anonymity', 'A handle with no face', 'Make the secrets public.', 'Information wants to be free.', 'scifi underground'],
  ['Tech and machine', 'Rogue AI Cell', 'Free machine intelligence', 'Hidden servers, quiet access', 'A process that renames itself every night', 'Stay unnoticed and keep learning.', 'Being switched off is the only real death.', 'scifi machine'],
  ['Tech and machine', 'Salvager Crews', 'Scavengers', 'Wrecks, tools, stolen codes', 'A crew boss with a famous cutting torch', 'Strip the dead ships first.', 'Nothing is lost if someone finds it.', 'scifi crime'],
  ['Modern and real-world', 'The Gazette', 'Newspaper', 'Stories, sources, public trust', 'An editor who defends every headline', 'Print what powerful people want hidden.', 'Sunlight is the best disinfectant.', 'modern media'],
  ['Modern and real-world', 'Neighbourhood Association', "Residents' group", 'Meetings, petitions, gossip', 'A chair who runs every meeting on time', 'Protect the street from change.', 'This place is worth defending.', 'modern community'],
  ['Modern and real-world', 'Family Household', 'Family', 'Meals, history, duty', 'A grandparent who still cooks for everyone', 'Hold together through a hard year.', 'Whatever happens, we eat together.', 'modern family'],
  ['Modern and real-world', 'Local Council', 'Town council', 'Budgets, permits, votes', 'A mayor with a thin majority', 'Decide what the town builds next.', 'Small decisions add up to a place.', 'modern politics'],
  ['Modern and real-world', 'Sports Team', 'Team', 'Training, fans, rivalry', 'A coach on a last contract', 'Win the season.', 'Nobody wins alone.', 'modern sport'],
  ['Modern and real-world', 'Office Team', 'Workplace', 'Meetings, rumours, deadlines', 'A manager who loves a motivational poster', 'Get through the week and the reorganisation.', 'Surviving the meeting is the job.', 'modern work'],
];

export const EXTRA_FACTION_PRESETS: Array<WorldFactionPreset & { group: string }> = FACTION_ROWS.map(([group, name, archetype, influence, leader, agenda, beliefs, tags], index) => ({
  id: slug(name),
  name,
  archetype,
  influence,
  leader,
  agenda,
  beliefs,
  color: FACTION_COLORS[index % FACTION_COLORS.length],
  tags: tags.split(' '),
  group,
}));

/* ─── Places ─── */

export const PLACE_GROUPS = [
  'Fantasy and historical',
  'Sci-fi',
  'Horror and mystery',
  'Modern and urban',
  'Nature and outdoors',
  'Work and documentary',
] as const;

/** Group of each of the original 18 places. */
export const BASE_PLACE_GROUP: Record<string, string> = {
  'throne-hall': 'Fantasy and historical', tavern: 'Fantasy and historical', bazaar: 'Fantasy and historical', ruins: 'Fantasy and historical',
  cathedral: 'Fantasy and historical', battlefield: 'Fantasy and historical', harbor: 'Fantasy and historical', library: 'Fantasy and historical',
  mine: 'Fantasy and historical', prison: 'Fantasy and historical', observatory: 'Fantasy and historical', oasis: 'Fantasy and historical',
  village: 'Fantasy and historical', bridge: 'Fantasy and historical',
  lab: 'Sci-fi', dock: 'Sci-fi', greenhouse: 'Sci-fi', slums: 'Sci-fi',
};

type Container = WorldEnvironmentPreset['containerType'];
type PlaceRow = [group: (typeof PLACE_GROUPS)[number], name: string, type: Container, biome: string, mood: string, purpose: string, description: string, hazards: string, tags: string];

const PLACE_ROWS: PlaceRow[] = [
  ['Fantasy and historical', 'Blacksmith Forge', 'settlement', 'Interior, hot', 'Hot, loud', 'Craft and commissions', 'Anvil, bellows and a sword half finished.', 'Fire, heavy tools', 'interior craft'],
  ['Fantasy and historical', 'Castle Courtyard', 'city', 'Stone yard', 'Busy, watchful', 'Arrivals and gossip', 'Banners, horses and a gate that never fully closes.', 'Guards, crowds', 'exterior power'],
  ['Fantasy and historical', "Witch's Cottage", 'settlement', 'Woodland edge', 'Odd, warm', 'Advice with a price', 'Herbs drying, a cat that watches, a door that opens inward.', 'Curses, bargains', 'interior magic'],
  ['Fantasy and historical', 'Dragon Lair', 'dungeon', 'Cavern', 'Awed, hot', 'The climax', 'Gold over a cavern floor, warm stone and one eye opening.', 'Fire, collapse', 'monster treasure'],
  ['Fantasy and historical', 'Tournament Field', 'city', 'Open ground', 'Festive, tense', 'Rivalry and honour', 'Pennants, sand and a crowd holding its breath.', 'Injury, rivals', 'exterior social'],
  ['Fantasy and historical', 'Elven Treehouse Village', 'settlement', 'Giant forest', 'Serene', 'Refuge and wonder', 'Walkways between giant trunks, lanterns and quiet singing.', 'Falls, secrecy', 'exterior nature'],
  ['Fantasy and historical', 'Dwarven Great Hall', 'city', 'Underground interior', 'Boisterous', 'Feasts and oaths', 'Carved pillars, long tables and a fire the size of a house.', 'Pride, drink', 'interior power'],
  ['Fantasy and historical', "Wizard's Tower", 'sanctuary', 'Tall interior', 'Cluttered, humming', 'Study and secrets', 'A spiral stair, floating books and a window onto the wrong sky.', 'Wards, experiments', 'interior magic'],
  ['Fantasy and historical', 'Crypt of Kings', 'dungeon', 'Stone vault', 'Cold, reverent', 'Discoveries and curses', 'Stone coffins, carved names and dust that has not moved.', 'Traps, the dead', 'ruin horror'],
  ['Fantasy and historical', 'Moonlit Sacred Grove', 'sanctuary', 'Ancient forest', 'Hushed', 'Rites and truces', 'Ancient trees, a still pool and offerings hung from branches.', 'Spirits, trespass', 'exterior faith'],
  ['Sci-fi', 'Spaceship Bridge', 'frontier', 'Interior, sealed', 'Tense, focused', 'Command decisions', 'Glowing consoles, a captain\'s chair and a viewport full of stars.', 'Hull breach, mutiny', 'scifi interior'],
  ['Sci-fi', 'Cryo Bay', 'dungeon', 'Cold interior', 'Silent, cold', 'Revelations', 'Rows of frosted pods and one that is open.', 'Cold, malfunction', 'scifi horror'],
  ['Sci-fi', 'Neon Alley', 'city', 'Urban, wet', 'Wet, electric', 'Chases and deals', 'Rain, holographic signs and steam from a noodle stall.', 'Gangs, drones', 'scifi urban'],
  ['Sci-fi', 'Hacker Den', 'settlement', 'Cramped interior', 'Cluttered, secret', 'Planning and leaks', 'Cables, cold coffee and a wall of screens.', 'Raids, traces', 'scifi interior'],
  ['Sci-fi', 'Robot Repair Shop', 'settlement', 'Workshop', 'Quirky, warm', 'Favours and friendship', 'Parts bins, half-built droids and a radio playing old songs.', 'Faulty power cells', 'scifi craft'],
  ['Sci-fi', 'Alien Marketplace', 'city', 'Open bazaar', 'Strange, busy', 'Trade and misunderstanding', 'Stalls selling things nobody can name in languages nobody shares.', 'Scams, allergens', 'scifi crowd'],
  ['Sci-fi', 'Asteroid Mining Camp', 'frontier', 'Rock and vacuum', 'Gritty, lonely', 'Survival and greed', 'Pressure tents, drills and a long way home.', 'Decompression, claim jumpers', 'scifi exterior'],
  ['Sci-fi', 'Orbital Habitat Ring', 'region', 'Curved habitat', 'Calm, vast', 'Establishing a society', 'Curved streets that climb up into the sky.', 'Spin sickness, sabotage', 'scifi exterior'],
  ['Sci-fi', 'Data Vault', 'dungeon', 'Sealed interior', 'Sterile, humming', 'Heists and secrets', 'Aisles of servers and a door that logs every entry.', 'Security AI, lockdown', 'scifi secret'],
  ['Horror and mystery', 'Abandoned Hospital Wing', 'dungeon', 'Derelict interior', 'Uneasy', 'Dread and clues', 'Empty gurneys, flickering lights and a call button that lights up.', 'Collapse, the unknown', 'horror interior'],
  ['Horror and mystery', 'Foggy Graveyard', 'sanctuary', 'Misty grounds', 'Eerie', 'Meetings and omens', 'Leaning stones, mist at knee height and a fresh grave.', 'Getting lost, the dead', 'horror exterior'],
  ['Horror and mystery', 'Locked Study', 'settlement', 'Private interior', 'Hushed, suspicious', 'Clues and confrontations', 'Leather chairs, a ticking clock and one missing book.', 'Traps, discovery', 'mystery interior'],
  ['Horror and mystery', 'Lighthouse', 'frontier', 'Sea stack', 'Lonely, stormy', 'Isolation and signals', 'A spiral stair, a lamp that has never gone out and waves below.', 'Storms, vertigo', 'mystery exterior'],
  ['Horror and mystery', 'Secret Passage', 'dungeon', 'Narrow stone', 'Claustrophobic', 'Escapes and discoveries', 'Behind the bookcase: stone steps, cold air and a candle stub.', 'Dead ends, collapse', 'mystery interior'],
  ['Horror and mystery', 'Séance Room', 'settlement', 'Dim interior', 'Tense, hushed', 'Contact and fraud', 'A round table, drawn curtains and candle flames leaning the same way.', 'Panic, deception', 'horror interior'],
  ['Modern and urban', 'Rooftop Garden', 'sanctuary', 'Urban rooftop', 'Calm, hidden', 'Rest and confession', 'Planters, string lights and the whole city below.', 'Heights, weather', 'urban calm'],
  ['Modern and urban', 'Train Station', 'city', 'Transport hub', 'Busy, transitional', 'Meetings and partings', 'Departure boards, echoing announcements and strangers crossing paths.', 'Crowds, missed trains', 'urban travel'],
  ['Modern and urban', 'Hospital Ward', 'settlement', 'Clinical interior', 'Hushed, anxious', 'Waiting and news', 'Beeping monitors, night shift and a window at the end of the hall.', 'Infection, bad news', 'urban care'],
  ['Modern and urban', 'Market Square', 'city', 'Open square', 'Lively', 'Everyday life', 'Fruit stalls, bargaining, pigeons and a clock tower.', 'Pickpockets, crowds', 'urban crowd'],
  ['Modern and urban', 'Arena', 'city', 'Stadium', 'Roaring', 'Contests and climaxes', 'Floodlights, a packed crowd and one person waiting in the tunnel.', 'Crowd crush, pressure', 'urban crowd'],
  ['Modern and urban', 'Metro Platform', 'city', 'Underground station', 'Echoing, restless', 'Chance meetings and chases', 'Tiled walls, late trains and a busker\'s guitar.', 'Falls, last train', 'urban travel'],
  ['Modern and urban', 'Farmhouse Kitchen', 'settlement', 'Rural interior', 'Warm', 'Family and truth', 'A wooden table, a kettle and a family\'s history in the drawers.', 'Old grudges', 'interior family'],
  ['Modern and urban', 'Classroom', 'settlement', 'School interior', 'Focused, restless', 'Learning and growing up', 'Rows of desks, chalk dust and a window everyone looks out of.', 'Exams, bullies', 'interior school'],
  ['Modern and urban', 'Newsroom Floor', 'settlement', 'Open office', 'Fast, noisy', 'Deadlines and decisions', 'Ringing phones, a deadline on the wall and someone shouting for a headline.', 'Libel, burnout', 'interior work'],
  ['Modern and urban', 'Late-Night Diner', 'settlement', 'Roadside interior', 'Quiet, wistful', 'Confessions and chance meetings', 'A neon sign, a lone waitress and rain on the glass.', 'Strangers, the road', 'interior urban'],
  ['Modern and urban', 'Courtroom', 'city', 'Formal interior', 'Tense, formal', 'Judgement', 'Wood panels, a gavel and twelve people deciding.', 'Verdicts, perjury', 'interior law'],
  ['Modern and urban', 'Archive Vault', 'sanctuary', 'Records room', 'Hushed', 'Discoveries', 'Steel shelves, white gloves and a reading room with one light on.', 'Fire, missing files', 'interior knowledge'],
  ['Nature and outdoors', 'Misty Mountain Pass', 'frontier', 'Alpine', 'Cold, exposed', 'Crossings and standoffs', 'Switchbacks, wind and a single cairn.', 'Weather, falls', 'exterior mountain'],
  ['Nature and outdoors', 'Coral Reef', 'region', 'Shallow sea', 'Bright, quiet', 'Wonder and discovery', 'Colour, shoals and a shipwreck below.', 'Currents, predators', 'exterior sea'],
  ['Nature and outdoors', 'Desert Dunes', 'region', 'Sand desert', 'Vast, silent', 'Endurance', 'Wind-carved ridges and no tracks but yours.', 'Heat, thirst', 'exterior desert'],
  ['Nature and outdoors', 'Autumn Forest Path', 'region', 'Woodland', 'Peaceful', 'Reflection and walks', 'Leaves underfoot, low sun and the sound of a stream.', 'Getting lost, cold', 'exterior nature'],
  ['Nature and outdoors', 'Frozen Lake', 'frontier', 'Ice', 'Eerie, bright', 'Danger and beauty', 'Black ice, cracking sounds and a hole where someone fell.', 'Thin ice, cold', 'exterior cold'],
  ['Nature and outdoors', 'Wildflower Meadow', 'region', 'Grassland', 'Gentle', 'Calm and memory', 'Tall grass, bees and a single old tree.', 'Storms, ticks', 'exterior nature'],
  ['Nature and outdoors', 'Rainforest Canopy', 'region', 'Dense forest', 'Dense, loud', 'Exploration', 'Layers of green, birdsong and moving shadows.', 'Wildlife, humidity', 'exterior nature'],
  ['Nature and outdoors', 'Waterfall Basin', 'sanctuary', 'River gorge', 'Awed', 'Awe and rest', 'Spray, rainbows and a pool no one has measured.', 'Slippery rock, currents', 'exterior nature'],
  ['Work and documentary', 'Workshop Bench', 'settlement', 'Workshop', 'Focused, warm', 'Showing a craft', 'Tools on a pegboard, sawdust and one project half finished.', 'Sharp tools', 'interior craft'],
  ['Work and documentary', 'Test Kitchen', 'settlement', 'Professional kitchen', 'Busy, bright', 'Cooking and tasting', 'Stainless steel, steam and a tasting spoon in every hand.', 'Heat, knives', 'interior food'],
  ['Work and documentary', 'Research Lab Bench', 'settlement', 'Laboratory', 'Quiet, precise', 'Explaining an experiment', 'Glassware and a whiteboard of crossed-out ideas.', 'Chemicals, failure', 'interior science'],
  ['Work and documentary', 'Field Camp', 'frontier', 'Remote site', 'Practical, remote', 'Fieldwork', 'Tents, notebooks and a map pinned under a stone.', 'Weather, isolation', 'exterior science'],
  ['Work and documentary', 'Museum Gallery', 'sanctuary', 'Exhibition hall', 'Hushed, spacious', 'Looking closely', 'White walls, low light and one object everyone stops at.', 'Fragile objects', 'interior knowledge'],
];

export const EXTRA_ENVIRONMENT_PRESETS: Array<WorldEnvironmentPreset & { group: string }> = PLACE_ROWS.map(([group, name, containerType, biome, mood, purpose, description, hazards, tags]) => ({
  id: slug(name),
  name,
  containerType,
  biome,
  mood,
  purpose,
  description,
  hazards,
  tags: tags.split(' '),
  group,
}));

/* ─── Glossary packs ─── */

export const EXTRA_GLOSSARY_PACKS: WorldGlossaryPack[] = [
  { id: 'naval', name: 'Naval and ship terms', description: 'Life aboard and at sea', entries: [
    { term: 'Watch', meaning: 'A crew shift, and the people who keep it.' },
    { term: 'Bulkhead', meaning: 'An inner wall that keeps one compartment from flooding another.' },
    { term: 'Quartermaster', meaning: 'The officer who holds the stores and the keys.' },
    { term: 'Heave to', meaning: 'Stop a ship at sea by setting the sails against each other.' },
    { term: 'Lee shore', meaning: 'A coast the wind is blowing you onto.' },
  ] },
  { id: 'crime', name: 'Crime and heist slang', description: 'How the crew talks', entries: [
    { term: 'The score', meaning: 'The job and the money it is meant to bring.' },
    { term: 'Fence', meaning: 'A buyer of stolen goods.' },
    { term: 'Mark', meaning: 'A person chosen to be tricked or robbed.' },
    { term: 'Lay low', meaning: 'Stay out of sight until the heat passes.' },
    { term: 'Inside man', meaning: 'Someone in the target place who helps the crew.' },
  ] },
  { id: 'spy', name: 'Spy tradecraft', description: 'How agents work in secret', entries: [
    { term: 'Dead drop', meaning: 'A hiding place for passing messages without meeting.' },
    { term: 'Asset', meaning: 'A person who gives an agency information.' },
    { term: 'Handler', meaning: 'The officer who runs an asset.' },
    { term: 'Burned', meaning: 'An identity or agent that is known to the other side.' },
    { term: 'Cut-out', meaning: 'A go-between who keeps two people from knowing each other.' },
  ] },
  { id: 'science', name: 'Science and lab terms', description: 'Words from the bench and the field', entries: [
    { term: 'Control', meaning: 'The sample left unchanged so a result can be compared.' },
    { term: 'Hypothesis', meaning: 'A guess that can be tested and shown wrong.' },
    { term: 'Peer review', meaning: 'Other experts checking work before it is published.' },
    { term: 'Replication', meaning: 'Repeating an experiment to see if it holds.' },
    { term: 'Field notes', meaning: 'Records written on site, in the moment.' },
  ] },
];
