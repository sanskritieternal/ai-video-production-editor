import {
  WORLD_ERA_SUGGESTIONS,
  WORLD_GENRE_SUGGESTIONS,
  WORLD_MAGIC_SUGGESTIONS,
  WORLD_TECH_SUGGESTIONS,
  WORLD_FACTION_PRESETS,
  WORLD_TONE_SUGGESTIONS,
} from './worldbuildingPresets.ts';
import { FACTION_GROUPS } from './worldPresetsExtra.ts';

/**
 * Grouped suggestion chips for the World > Universe rows (genre, story blend, tone, era, technology, magic).
 * The flat lists in worldbuildingPresets.ts stay as the "Popular" tab; every chip in them is also in a group here.
 * The lists are documented in future-improvements/18-world-chip-lists.md.
 */

export type WorldChipRowId = 'genre' | 'blend' | 'tone' | 'era' | 'technology' | 'magic' | 'archetype';

export type WorldChipGroup = { id: string; label: string; items: string[] };

export type WorldChipRow = {
  id: WorldChipRowId;
  /** Singular label used in the "My …" tab, for example "genres". */
  plural: string;
  /** Short list shown first (the lists that existed before the groups). Empty for rows that never had one. */
  popular: string[];
  groups: WorldChipGroup[];
};

const group = (label: string, items: string[]): WorldChipGroup => ({
  id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  label,
  items,
});

export const WORLD_GENRE_GROUPS: WorldChipGroup[] = [
  // The plain words people type first (APP-204). Each one still picks the camera starters of its family by keyword (cinematicPresets.ts).
  group('Broad genres', ['Thriller', 'Action', 'Adventure', 'Comedy', 'Drama', 'Romance', 'Horror', 'Sci-fi', 'Fantasy', 'Crime']),
  group('Fantasy', ['Folklore', 'Dark fantasy', 'High fantasy', 'Low fantasy', 'Urban fantasy', 'Cozy fantasy', 'Fairy tale', 'Mythic antiquity', 'Sword and sorcery', 'Gothic fantasy', 'Portal fantasy']),
  group('Sci-fi', ['Space opera', 'Cyberpunk', 'Hard sci-fi', 'Military sci-fi', 'Post-apocalyptic', 'Dystopia', 'Solarpunk', 'Steampunk', 'Biopunk', 'Time travel', 'First contact']),
  group('Horror and thriller', ['Cosmic horror', 'Gothic horror', 'Folk horror', 'Supernatural horror', 'Psychological thriller', 'Survival horror', 'Slasher', 'Techno-thriller', 'Mystery', 'Paranormal investigation', 'Gothic']),
  group('Crime and noir', ['Noir', 'Noir crime', 'Neo-noir', 'Detective mystery', 'Heist', 'Gangster', 'Police procedural', 'Legal drama', 'Spy thriller', 'Pulp fiction']),
  group('Historical and period', ['Epic', 'Historical drama', 'Historical epic', 'Period drama', 'Western', 'Ancient world', 'Medieval chronicle', 'War drama', 'Samurai and wuxia', 'Pirate adventure', 'Alternate history', 'Spaghetti western', 'Colonial drama', 'Frontier drama']),
  group('Real-world and documentary', ['Documentary explainer', 'Observational documentary', 'Biography', 'How-to and education', 'True crime documentary', 'Nature documentary', 'Travel and culture', 'Investigative documentary', 'History documentary', 'Science explainer', 'Interview-led documentary', 'Social documentary', 'Ethnographic documentary', 'Science documentary', 'Podcast and talk show', 'Urban street film', 'Architecture film', 'Property showcase']),
  group('Nature and scenic', ['Wildlife documentary', 'Bird and insect behaviour', 'Underwater documentary', 'Landscape film', 'Scenic drone film', 'Botanical macro']),
  group('Wellness and spirit', ['Medical explainer', 'Wellness and yoga', 'Ayurveda and traditional medicine', 'Meditation and relaxation', 'Devotional film']),
  group('Drama and romance', ['Contemporary drama', 'Romantic drama', 'Coming-of-age', 'Family saga', 'Social realism', 'Melodrama', 'Slice of life', 'Sports drama', 'Political drama', 'Musical drama', 'Pastoral drama', 'Tragedy']),
  group('Comedy and satire', ['Romantic comedy', 'Black comedy', 'Satire', 'Parody', 'Mockumentary', 'Sitcom-style', 'Absurdist comedy', 'Buddy comedy']),
  group('Action and adventure', ['Action thriller', 'Martial arts', 'Survival adventure', 'Disaster', 'Superhero', 'Road movie', 'Treasure hunt', 'Expedition']),
  group('Animation and family', ['Family adventure', "Kids' educational", 'Anime-style', 'Cartoon comedy', 'Fable and parable', 'Mythology retelling', 'Stop-motion fantasy', "Children's bedtime story"]),
  group('Artistic and experimental', ['Surrealism', 'Absurdist', 'Experimental', 'Avant-garde', 'Magical realism', 'Allegory', 'Existential drama', 'Abstract visual', 'Visual poetry', 'Art film']),
  group('Music and performance', ['Musical', 'Music video', 'Experimental music video', 'Dance film', 'Concert film', 'Performance film', 'Fashion film', 'Commercial and advertisement']),
];

export const WORLD_BLEND_GROUPS: WorldChipGroup[] = [
  group('Story blends', [
    'Political intrigue', 'Heist', 'Found family', 'Slow-burn mystery', 'War epic', 'Coming of age', 'Revenge', 'Survival', 'Quest', 'Courtroom',
    'Love triangle', 'Rise and fall', 'Fish out of water', 'Underdog', 'Chosen one subverted', 'Betrayal', 'Redemption', 'Race against time', 'Locked room', 'Ensemble cast',
  ]),
];

export const WORLD_TONE_GROUPS: WorldChipGroup[] = [
  group('Emotional feeling', ['Melancholic', 'Hopeful', 'Bittersweet', 'Haunted', 'Tender', 'Wistful', 'Bleak', 'Uplifting', 'Nostalgic', 'Romantic', 'Warm', 'Elegiac', 'Lonely', 'Triumphant']),
  group('Intensity and pace', ['Tense', 'Relentless', 'Slow-burn', 'Restrained', 'Frantic', 'Meditative', 'Dangerous', 'Brutal', 'Epic', 'Calm and grounded', 'Urgent', 'Suspenseful']),
  group('Visual mood', ['Gritty', 'Glossy', 'Washed-out', 'High-contrast', 'Painterly', 'Neon-lit', 'Sun-bleached', 'Dreamlike', 'Cold and clinical', 'Shadowy', 'Hazy', 'Muted', 'Lush']),
  group('Narrative voice', ['Wry', 'Deadpan', 'Reverent', 'Matter-of-fact', 'Intimate', 'Detached', 'Confessional', 'Curious', 'Mysterious', 'Authoritative', 'Lyrical', 'Understated']),
  group('Humour and edge', ['Satirical', 'Dark comedy', 'Absurd', 'Playful', 'Cynical', 'Irreverent', 'Grim', 'Mischievous', 'Sardonic', 'Lighthearted']),
];

export const WORLD_ERA_GROUPS: WorldChipGroup[] = [
  group('Ancient and early', ['Prehistoric', 'Bronze age', 'Iron age', 'Ancient world', 'Classical antiquity', 'Timeless myth', 'Biblical era', 'Age of empires']),
  group('Medieval and early modern', ['Dark ages', 'Early medieval', 'Late medieval', 'Feudal era', 'Renaissance', 'Age of exploration', 'Age of sail', 'Early modern']),
  group('Industrial and modern', ['Industrial revolution', 'Victorian era', 'Gilded age', 'Belle epoque', 'Roaring twenties', 'Interwar years', 'World War era', 'Cold war', 'Postwar boom', 'Late 20th century']),
  group('Present day', ['Contemporary', 'Digital present', 'Present day with historical roots', 'Recent past', 'Social-media age', 'Post-pandemic world']),
  group('Future', ['Near future', 'Far future', 'After the collapse', 'First contact', 'Long peace ending', 'Post-human era', 'Interstellar age', 'Climate-crisis era', 'Deep future']),
  group('Story-only ages', ['Age of heroes', 'Age of ruin', 'Age of magic', 'Mythic age', 'Lost golden age', 'Eve of war']),
  group('Decades', ['1920s', '1930s', '1940s', '1950s', '1960s', '1970s', '1980s', '1990s', '2000s', '2010s', '2020s', 'Today', 'Timeless']),
];

export const WORLD_TECH_GROUPS: WorldChipGroup[] = [
  group('Handmade and early', ['Stone and bone tools', 'Hand tools and natural materials', 'Pre-industrial', 'Bronze and iron working', 'Water mills and windmills', 'Animal-drawn transport', 'Sail and oar']),
  group('Early industrial', ['Clockwork and steam', 'Early electricity', 'Gaslight and telegraph', 'Railways and ironworks', 'Diesel and radio', 'Printing press era', 'Black powder and cannon']),
  group('Modern', ['Contemporary', 'Everyday domestic life', 'Smartphones and internet', 'Surveillance and data', 'Drones and robotics', 'AI assistants', 'Renewable energy']),
  group('Advanced and future', ['Cybernetics and neural links', 'Interstellar travel', 'Biotech relics', 'Salvaged tech', 'Post-scarcity', 'Faster-than-light travel', 'Artificial minds', 'Nanotechnology', 'Orbital habitats', 'Terraforming', 'Uploaded minds']),
  group('Fantastical', ['Arcane machinery', 'Alchemy and potions', 'Enchanted artefacts', 'Aether engines', 'Rune-powered devices', 'Living machines', 'Dream engines', 'Ancient lost technology']),
];

export const WORLD_MAGIC_GROUPS: WorldChipGroup[] = [
  group('Source and cost', ['Costly blood magic', 'Magic that takes memories', 'Magic that takes years of life', 'Pact with a patron', 'Borrowed power', 'Cursed gift', 'Sacrifice and tithes', 'Power drawn from the land', 'Moon and star cycles', 'Limited daily charge']),
  group('Elements and nature', ['Elemental binding', 'Weather calling', 'Beast bonding', 'Green magic and plant growth', 'Stone and earth shaping', 'Tide and storm magic', 'Fire and forge magic', 'Shapeshifting']),
  group('Spirit and faith', ['Ancestor spirits', 'Divine covenants', 'Saints and relics', 'Haunting and possession', 'Spirit bargains', 'Sacred oaths', 'Oracles and prophecy', 'Forbidden necromancy']),
  group('Knowledge and craft', ['Runes and true names', 'Alchemy and potions', 'Enchanted objects', 'Written spells and grimoires', 'Sigils and circles', 'Music and song magic', 'Cursed artefacts', 'Clockwork enchantment']),
  group('Mind and dream', ['Psionics', 'Dream-walking', 'Illusion and glamour', 'Memory magic', 'Telepathy', 'Fate and luck weaving']),
  group('Tech and realism', ['Nanotech treated as sorcery', 'Bioengineered abilities', 'Rogue AI mysticism', 'No magic (belief only)', 'No magic (science only)']),
];

/** Faction archetypes (empire, guild, cult...) taken from the faction presets, in the same groups; each name once. */
export const WORLD_ARCHETYPE_GROUPS: WorldChipGroup[] = (() => {
  const used = new Set<string>();
  return FACTION_GROUPS.map((label) => group(label, WORLD_FACTION_PRESETS.filter((preset) => preset.group === label).map((preset) => preset.archetype).filter((name) => {
    const key = name.toLowerCase();
    if (used.has(key)) return false;
    used.add(key);
    return true;
  }))).filter((entry) => entry.items.length > 0);
})();

export const WORLD_CHIP_ROWS: Record<WorldChipRowId, WorldChipRow> = {
  genre: { id: 'genre', plural: 'genres', popular: WORLD_GENRE_SUGGESTIONS, groups: WORLD_GENRE_GROUPS },
  blend: { id: 'blend', plural: 'story blends', popular: [], groups: WORLD_BLEND_GROUPS },
  tone: { id: 'tone', plural: 'tones', popular: WORLD_TONE_SUGGESTIONS, groups: WORLD_TONE_GROUPS },
  era: { id: 'era', plural: 'eras', popular: WORLD_ERA_SUGGESTIONS, groups: WORLD_ERA_GROUPS },
  technology: { id: 'technology', plural: 'technologies', popular: WORLD_TECH_SUGGESTIONS, groups: WORLD_TECH_GROUPS },
  magic: { id: 'magic', plural: 'magic styles', popular: WORLD_MAGIC_SUGGESTIONS, groups: WORLD_MAGIC_GROUPS },
  archetype: { id: 'archetype', plural: 'archetypes', popular: [], groups: WORLD_ARCHETYPE_GROUPS },
};

/* ─── Comma-separated text helpers (the saved value of each row is plain text) ─── */

const norm = (value: string) => value.trim().toLowerCase();

export const splitChipText = (value: string): string[] => value.split(',').map((part) => part.trim()).filter(Boolean);

export const hasChip = (current: string, chip: string): boolean => splitChipText(current).some((part) => norm(part) === norm(chip));

/** Adds the chip to the text, or removes it when it is already there. Matching ignores capital letters. */
export const toggleListValue = (current: string, chip: string): string => {
  const parts = splitChipText(current);
  const next = hasChip(current, chip) ? parts.filter((part) => norm(part) !== norm(chip)) : [...parts, chip];
  return next.join(', ');
};

/** Every built-in chip of a row (popular and groups), without repeats. */
export const allBuiltInChips = (row: WorldChipRow): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const chip of [...row.popular, ...row.groups.flatMap((entry) => entry.items)]) {
    if (!seen.has(norm(chip))) { seen.add(norm(chip)); out.push(chip); }
  }
  return out;
};

/** Chips whose name contains the query (ignoring capitals), custom ones first. */
export const searchChips = (row: WorldChipRow, custom: string[], query: string): string[] => {
  const needle = norm(query);
  if (!needle) return [];
  const seen = new Set<string>();
  return [...custom, ...allBuiltInChips(row)].filter((chip) => {
    if (!norm(chip).includes(needle) || seen.has(norm(chip))) return false;
    seen.add(norm(chip));
    return true;
  });
};

/** Items typed in the field that are neither built-in chips nor saved custom chips. */
export const unsavedChips = (row: WorldChipRow, custom: string[], value: string): string[] => {
  const known = new Set([...allBuiltInChips(row), ...custom].map(norm));
  const seen = new Set<string>();
  return splitChipText(value).filter((item) => {
    const key = norm(item);
    if (known.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/** Puts the chips that are already in the text first, keeping the order of the rest. */
export const selectedFirst = (chips: string[], value: string): string[] => [
  ...chips.filter((chip) => hasChip(value, chip)),
  ...chips.filter((chip) => !hasChip(value, chip)),
];

/* ─── Custom chips: typed by the user, saved for the whole app ─── */

export const MAX_CUSTOM_CHIP_LENGTH = 48;

export const cleanChipName = (raw: string): string => raw.replace(/[,\n\r;]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_CUSTOM_CHIP_LENGTH).trim();

export type CustomChipResult = { list: string[]; ok: boolean; reason?: 'empty' | 'duplicate' };

/** Adds a custom chip. A name that matches a built-in chip or an earlier custom chip (ignoring capitals) is refused. */
export const addCustomChip = (row: WorldChipRow, list: string[], raw: string): CustomChipResult => {
  const name = cleanChipName(raw);
  if (!name) return { list, ok: false, reason: 'empty' };
  const taken = new Set([...allBuiltInChips(row), ...list].map(norm));
  if (taken.has(norm(name))) return { list, ok: false, reason: 'duplicate' };
  return { list: [...list, name], ok: true };
};

export const renameCustomChip = (row: WorldChipRow, list: string[], from: string, raw: string): CustomChipResult => {
  const name = cleanChipName(raw);
  if (!name) return { list, ok: false, reason: 'empty' };
  if (norm(name) === norm(from)) return { list: list.map((item) => (norm(item) === norm(from) ? name : item)), ok: true };
  const taken = new Set([...allBuiltInChips(row), ...list.filter((item) => norm(item) !== norm(from))].map(norm));
  if (taken.has(norm(name))) return { list, ok: false, reason: 'duplicate' };
  return { list: list.map((item) => (norm(item) === norm(from) ? name : item)), ok: true };
};

export const removeCustomChip = (list: string[], name: string): string[] => list.filter((item) => norm(item) !== norm(name));

export type CustomChipStore = Record<WorldChipRowId, string[]>;

export const emptyCustomChipStore = (): CustomChipStore => ({ genre: [], blend: [], tone: [], era: [], technology: [], magic: [], archetype: [] });

const STORE_KEY = 'ai-video-editor.world-chips.v1';

/** Reads whatever is saved and keeps only clean, unique names for known rows. */
export const cleanCustomChipStore = (raw: unknown): CustomChipStore => {
  const out = emptyCustomChipStore();
  if (!raw || typeof raw !== 'object') return out;
  for (const id of Object.keys(out) as WorldChipRowId[]) {
    const list = (raw as Record<string, unknown>)[id];
    if (!Array.isArray(list)) continue;
    const seen = new Set<string>();
    for (const item of list) {
      if (typeof item !== 'string') continue;
      const name = cleanChipName(item);
      if (name && !seen.has(norm(name))) { seen.add(norm(name)); out[id].push(name); }
    }
  }
  return out;
};

export const loadCustomChipStore = (): CustomChipStore => {
  try {
    const text = window.localStorage.getItem(STORE_KEY);
    return cleanCustomChipStore(text ? JSON.parse(text) : null);
  } catch {
    return emptyCustomChipStore();
  }
};

export const saveCustomChipStore = (store: CustomChipStore): boolean => {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
};
