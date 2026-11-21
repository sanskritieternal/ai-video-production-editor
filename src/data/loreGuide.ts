import type { WorldbuildingCustomLook, WorldbuildingGlossaryCategory, WorldbuildingGlossaryEntry } from '../types';

/**
 * Writing guide for World → Lore: what each kind of term needs, with one filled example,
 * plus the pure helpers behind "Suggest from script" and custom looks.
 */

export type LoreCategoryGuide = {
  id: WorldbuildingGlossaryCategory;
  label: string;
  /** One line: what belongs in this category. */
  summary: string;
  /** Questions a complete entry answers. */
  questions: string[];
  /** Placeholder for the long description. */
  detailsHint: string;
  /** Placeholder for the on-screen look. */
  visualHint: string;
  example: { term: string; meaning: string; details: string; visualCue: string; usage: string };
};

export const LORE_CATEGORIES: LoreCategoryGuide[] = [
  {
    id: 'title',
    label: 'Rank or title',
    summary: 'Who a person is in the order of this world.',
    questions: ['Who grants the title, and can it be lost?', 'What may this person do that others may not?', 'How do people address them?', 'What do they wear or carry that shows the rank?'],
    detailsHint: 'Who grants it, what power it carries, how it is lost.',
    visualHint: 'Insignia, clothing, posture, what they carry.',
    example: { term: 'Warden', meaning: 'Regional governor with military authority.', details: 'Appointed by the crown for life. A Warden may raise troops and judge capital cases, but cannot mint coin. The title passes back to the crown on death.', visualCue: 'Grey wool cloak with a silver key clasp, always flanked by two guards.', usage: '"The Warden has closed the pass. Nobody rides north tonight."' },
  },
  {
    id: 'place',
    label: 'Place name',
    summary: 'A named location people refer to in dialogue.',
    questions: ['What is it known for?', 'Who controls it?', 'What does a first-time visitor notice?', 'Why would a scene happen here?'],
    detailsHint: 'What it is known for, who holds it, why it matters to the plot.',
    visualHint: 'Architecture, light, weather, the one detail that identifies it.',
    example: { term: 'The Salt Stair', meaning: 'Cliff road between the harbour and the upper city.', details: 'The only route wide enough for carts. Whoever holds the gatehouse at the top taxes every load. Smugglers use the drainage tunnels beneath it.', visualCue: 'White stone steps cut into a cliff, crusted with salt, lit by hanging lanterns at dusk.', usage: '"Meet me halfway up the Salt Stair, before the lamps are lit."' },
  },
  {
    id: 'object',
    label: 'Object or relic',
    summary: 'A thing with a name and a history.',
    questions: ['Who made it, and when?', 'What does it do?', 'What does using it cost?', 'Who has it now, and who wants it?'],
    detailsHint: 'Origin, what it does, what it costs to use, who holds it.',
    visualHint: 'Size, material, wear, how it catches the light.',
    example: { term: 'The Ember Crown', meaning: 'Iron circlet that marks the rightful ruler.', details: 'Forged from the first king\'s sword. It glows only on the head of a true heir, and burns anyone else who wears it. Missing since the last coronation.', visualCue: 'Plain black iron band, hairline cracks glowing orange from within.', usage: '"No crown, no king. Find it before the council does."' },
  },
  {
    id: 'power',
    label: 'Power or magic',
    summary: 'A supernatural ability, spell or rule.',
    questions: ['Who can use it?', 'What does it look like when used?', 'What is the price or limit?', 'How do ordinary people react to it?'],
    detailsHint: 'Who can use it, its limits, and what it takes from the user.',
    visualHint: 'What is seen and heard when it is used.',
    example: { term: 'The Tithe', meaning: 'What a spell takes from the caster.', details: 'Every working costs years, memory or blood, and the caster does not choose which. Strong mages are often young-looking but forgetful.', visualCue: 'Hair whitening in a streak, breath misting in warm air, a faint ringing sound.', usage: '"She paid the Tithe for that door. Do not ask her your name."' },
  },
  {
    id: 'technology',
    label: 'Technology',
    summary: 'A device, system or piece of jargon.',
    questions: ['What problem does it solve?', 'Who can afford or access it?', 'How does it fail?', 'What does it look and sound like?'],
    detailsHint: 'What it does, who has access, how it breaks.',
    visualHint: 'Shape, interface, light, sound.',
    example: { term: 'Ghostline', meaning: 'An untraceable network connection.', details: 'Routes through abandoned satellite relays. Slow, and drops without warning, but leaves no log. Mostly used by couriers and journalists.', visualCue: 'A cracked handset with a green status light that flickers when the link is weak.', usage: '"Send it over the Ghostline, and keep it under a minute."' },
  },
  {
    id: 'faith',
    label: 'Faith or custom',
    summary: 'A belief, ritual, law or social rule.',
    questions: ['Who follows it?', 'What must people do, or never do?', 'What happens to those who break it?', 'When is it seen on screen?'],
    detailsHint: 'Who follows it, what it demands, what breaking it costs.',
    visualHint: 'Gestures, objects, clothing, the setting of the ritual.',
    example: { term: 'The Quiet Hour', meaning: 'An hour of silence kept at dusk.', details: 'Observed across the river towns since the flood. Speaking aloud is thought to wake the drowned. Outsiders who break it are refused lodging.', visualCue: 'Shutters closing along a street, people touching two fingers to their lips.', usage: '"Finish your story after the Quiet Hour. Not before."' },
  },
  {
    id: 'concept',
    label: 'Concept or idea',
    summary: 'An idea, principle or technical term that the film explains rather than shows.',
    questions: ['What does it mean in one plain sentence?', 'What is it often confused with?', 'How does the film show it without naming it?', 'Who uses the word?'],
    detailsHint: 'What it means, what it is not, how it connects to the other ideas.',
    visualHint: 'The image that stands for it: an object, a gesture, a quality of light.',
    example: { term: 'Agni', meaning: 'The digestive fire, a central idea in classical Ayurveda.', details: 'Treated as a process of transformation rather than a single organ. Strong or weak agni is described through the day and the seasons.', visualCue: 'A small steady flame in a clay vessel beside a bowl of still water.', usage: '"Agni is closely tied to heat."' },
  },
  {
    id: 'creature',
    label: 'Creature',
    summary: 'An animal, monster or species.',
    questions: ['Where does it live?', 'Is it dangerous, and to whom?', 'What do people use it for or fear about it?', 'What is its silhouette?'],
    detailsHint: 'Habitat, behaviour, danger, how people deal with it.',
    visualHint: 'Size against a person, silhouette, skin or fur, how it moves.',
    example: { term: 'Marsh lantern', meaning: 'Glowing wading bird of the lowlands.', details: 'Harmless, but it gathers where the ground is deep. Travellers who follow its light at night walk into the bog.', visualCue: 'Heron-sized, pale blue glow under the throat, moving slowly through reeds in fog.', usage: '"If you see a lantern out there, walk the other way."' },
  },
  {
    id: 'slang',
    label: 'Slang or saying',
    summary: 'A word or phrase people in this world actually say.',
    questions: ['Who says it?', 'What does it really mean?', 'Is it polite, rude or secret?', 'Where did it come from?'],
    detailsHint: 'Who uses it, the tone, where the phrase comes from.',
    visualHint: 'Usually none. Add a gesture if one goes with the phrase.',
    example: { term: 'Paying in salt', meaning: 'Settling a debt with work instead of money.', details: 'Dock slang from the years when wages were paid in salt. Now used for any favour owed. Mildly insulting when said to a noble.', visualCue: 'Often said with a rub of thumb against fingers.', usage: '"He has no coin. He will be paying in salt until winter."' },
  },
  {
    id: 'event',
    label: 'Event or era',
    summary: 'Something that happened and still shapes the present.',
    questions: ['When did it happen?', 'Who won and who lost?', 'What changed because of it?', 'What trace of it is still visible?'],
    detailsHint: 'When, who was involved, what changed afterwards.',
    visualHint: 'Ruins, scars, memorials, anything left behind.',
    example: { term: 'The Long Winter', meaning: 'Three years without a harvest.', details: 'Ended forty years ago. The southern houses bought the north\'s land for grain, which is why the north still pays rent to them.', visualCue: 'Abandoned farmsteads with collapsed roofs, rows of unmarked cairns.', usage: '"My mother was born in the Long Winter. She never wastes bread."' },
  },
];

const CATEGORY_IDS = LORE_CATEGORIES.map((category) => category.id);

export const getLoreCategoryGuide = (id: WorldbuildingGlossaryCategory | undefined | null) =>
  LORE_CATEGORIES.find((category) => category.id === id) || null;

/** Accepts an id or a label ("Rank or title", "relic", "magic") and returns the category id. */
export const normalizeLoreCategory = (value: unknown): WorldbuildingGlossaryCategory | undefined => {
  if (typeof value !== 'string') return undefined;
  const key = value.trim().toLowerCase();
  if (!key) return undefined;
  if ((CATEGORY_IDS as string[]).includes(key)) return key as WorldbuildingGlossaryCategory;
  const byLabel = LORE_CATEGORIES.find((category) => category.label.toLowerCase() === key);
  if (byLabel) return byLabel.id;
  const aliases: Record<string, WorldbuildingGlossaryCategory> = {
    rank: 'title', person: 'title', role: 'title', location: 'place', relic: 'object', item: 'object', artifact: 'object', artefact: 'object',
    magic: 'power', spell: 'power', ability: 'power', tech: 'technology', device: 'technology', religion: 'faith', concept: 'concept', idea: 'concept', principle: 'concept', term: 'concept', doctrine: 'concept', custom: 'faith', ritual: 'faith', law: 'faith',
    monster: 'creature', animal: 'creature', species: 'creature', saying: 'slang', phrase: 'slang', history: 'event', era: 'event',
  };
  return aliases[key];
};

/** What a lore entry is still missing, as short phrases for a hint line. Empty when complete. */
export const loreEntryGaps = (entry: Pick<WorldbuildingGlossaryEntry, 'term' | 'meaning' | 'category' | 'details' | 'visualCue' | 'usage'>): string[] => {
  const gaps: string[] = [];
  if (!entry.term?.trim()) gaps.push('name');
  if (!entry.meaning?.trim()) gaps.push('short meaning');
  if (!entry.category) gaps.push('type');
  if (!entry.details?.trim()) gaps.push('details');
  // Slang rarely has a look; everything else should say how it appears on screen.
  if (entry.category !== 'slang' && !entry.visualCue?.trim()) gaps.push('on-screen look');
  return gaps;
};

export type LoreSuggestion = Omit<WorldbuildingGlossaryEntry, 'id'>;

const SCRIPT_LIMIT = 24000;

/** Prompt for the text model: propose lore entries the script implies but the world does not define yet. */
export const buildLoreSuggestionPrompt = (input: { script: string; worldSummary?: string; existingTerms?: string[] }): string => {
  const script = input.script.trim().slice(0, SCRIPT_LIMIT);
  const existing = (input.existingTerms || []).map((term) => term.trim()).filter(Boolean);
  return [
    'You are a script supervisor building the lore glossary for a film production.',
    'Read the script and list the named ranks, places, objects, powers, technology, customs, creatures, sayings and past events that a new crew member would need explained.',
    'Only include terms that appear in, or are clearly implied by, the script. Do not invent plot. Skip ordinary character names.',
    existing.length ? `These terms are already defined; do not repeat them: ${existing.join(', ')}.` : '',
    `Return at most 12 entries as a JSON array and nothing else. Each entry: {"term": string, "category": one of ${CATEGORY_IDS.join(' | ')}, "meaning": one short sentence, "details": two or three sentences, "visualCue": how it looks on screen in one sentence (empty for sayings), "usage": one line from or in the voice of the script}.`,
    input.worldSummary?.trim() ? `World so far:\n${input.worldSummary.trim()}` : '',
    `Script:\n${script}`,
  ].filter(Boolean).join('\n\n');
};

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** Reads the model's reply. Tolerates code fences and prose around the array; drops empty and already-known terms. */
export const parseLoreSuggestions = (reply: string, existingTerms: string[] = []): LoreSuggestion[] => {
  const raw = String(reply || '');
  const start = raw.indexOf('[');
  const end = raw.lastIndexOf(']');
  if (start < 0 || end <= start) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const seen = new Set(existingTerms.map((term) => term.trim().toLowerCase()).filter(Boolean));
  const out: LoreSuggestion[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const term = text(record.term);
    const meaning = text(record.meaning);
    if (!term || !meaning || seen.has(term.toLowerCase())) continue;
    seen.add(term.toLowerCase());
    const suggestion: LoreSuggestion = { term, meaning };
    const category = normalizeLoreCategory(record.category);
    if (category) suggestion.category = category;
    const details = text(record.details);
    if (details) suggestion.details = details;
    const visualCue = text(record.visualCue);
    if (visualCue) suggestion.visualCue = visualCue;
    const usage = text(record.usage);
    if (usage) suggestion.usage = usage;
    out.push(suggestion);
  }
  return out.slice(0, 12);
};

// ---------------------------------------------------------------------------
// Custom looks

export const CUSTOM_LOOK_PREFIX = 'custom:';
export const isCustomLookId = (id: string) => id.startsWith(CUSTOM_LOOK_PREFIX);

const LOOK_LIBRARY_KEY = 'world_custom_look_library_v1';

const cleanLook = (value: unknown): WorldbuildingCustomLook | null => {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id);
  const label = text(record.label);
  if (!id || !label) return null;
  const look: WorldbuildingCustomLook = { id, label, prompt: text(record.prompt) };
  if (text(record.avoid)) look.avoid = text(record.avoid);
  if (typeof record.imageUrl === 'string' && record.imageUrl) look.imageUrl = record.imageUrl;
  return look;
};

/** The user's personal looks, kept on this device so a look can be reused across projects. */
export const loadLookLibrary = (): WorldbuildingCustomLook[] => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LOOK_LIBRARY_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.map(cleanLook).filter((look): look is WorldbuildingCustomLook => Boolean(look)) : [];
  } catch {
    return [];
  }
};

const lookLibraryFile = () => (typeof window === 'undefined' ? undefined : window.electron?.lookLibrary);

/**
 * Returns false when the browser refused to store it (storage full or unavailable).
 * In the desktop app the list is also written to a file beside the app's data, which the build
 * step reads to turn these looks into built-in ones.
 */
export const saveLookLibrary = (looks: WorldbuildingCustomLook[]): boolean => {
  try {
    window.localStorage.setItem(LOOK_LIBRARY_KEY, JSON.stringify(looks));
  } catch {
    return false;
  }
  void lookLibraryFile()?.save({ looks }).catch(() => undefined);
  return true;
};

/**
 * Brings the browser copy and the file into line once, when the Look page opens: a file with looks
 * restores an empty browser copy, and a browser copy is written out when the file has none yet.
 * Returns the list to show, or null when nothing changed.
 */
export const syncLookLibraryWithFile = async (current: WorldbuildingCustomLook[]): Promise<WorldbuildingCustomLook[] | null> => {
  const file = lookLibraryFile();
  if (!file) return null;
  try {
    const stored = (await file.load()).looks.map(cleanLook).filter((look): look is WorldbuildingCustomLook => Boolean(look));
    if (current.length === 0 && stored.length > 0) {
      try { window.localStorage.setItem(LOOK_LIBRARY_KEY, JSON.stringify(stored)); } catch { /* shown from memory only */ }
      return stored;
    }
    if (current.length > 0 && JSON.stringify(stored) !== JSON.stringify(current)) await file.save({ looks: current });
  } catch { /* the browser copy still works on its own */ }
  return null;
};

/** A look the user added that a built-in look of the same name now covers. */
export const isCoveredByBuiltIn = (look: { label: string }, builtIn: ReadonlyArray<{ label: string }>): boolean =>
  builtIn.some((preset) => preset.label.trim().toLowerCase() === look.label.trim().toLowerCase());
