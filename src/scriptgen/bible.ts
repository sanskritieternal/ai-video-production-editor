// Step 3 of a run, the production bible: the text of 3_Production_Bible.md in the generator's layout, the checks the screen shows (the
// generator's own checker on the rendered text, plus the narrator-voice rule), the prompts for each section and the strict reading of the
// model's answers. Plain functions only (they run under node's test runner).

import { briefToText, type Brief } from './brief.ts';
import {
  BASICS_FIELDS, CHARACTER_FIELDS, CHARACTER_KEYS, DNA_FIELDS, FILM_LOOK_FIELDS, LOOK_FIELDS, MOODBOARD_KEYS, PRE_PUSH_CHECKLIST, PROP_FIELDS, TIMES_OF_DAY, UNIVERSE_FIELDS,
} from './bibleFields.ts';
import { FILM_LOOKS } from '../data/filmLookData.ts';
import { resolveFilmLookId } from '../services/filmLook.ts';
import { parseFilmLookFields } from '../services/filmLookPackage.ts';
import { formatAgeVariants, formatOutfits, parseAgeVariants, parseOutfits } from '../services/characterWardrobe.ts';
import { checkProject, type CheckContext } from './checker/index.ts';
import { researchOf, researchToText } from './research.ts';
import type { Bible, BibleCharacter, BibleEnvironment, BibleProp, Niche, Research, ResearchSource, Run, Structure } from './types.ts';
import { slugify } from './types.ts';

const PRODUCTION_FORMATS = ['feature', 'short', 'microdrama', 'commercial', 'music-video', 'documentary', 'social', 'explainer', 'audiobook', 'animated-series', 'podcast', 'corporate', 'game-trailer'];
const keyed = (keys: string[]): Record<string, string> => Object.fromEntries(keys.map((key) => [key, '']));

export const emptyBible = (): Bible => ({
  basics: keyed(BASICS_FIELDS.map((f) => f.key)),
  moodboard: keyed(MOODBOARD_KEYS),
  universe: keyed(UNIVERSE_FIELDS.map((f) => f.key)),
  glossary: [],
  mapNote: '',
  factionsSummary: '',
  places: [],
  characters: [],
  props: [],
  look: keyed([...LOOK_FIELDS, ...FILM_LOOK_FIELDS].map((f) => f.key)),
  dna: keyed(DNA_FIELDS.map((f) => f.key)),
});

const cell = (text: string): string => text.replace(/\|/g, '/').replace(/\s*\n\s*/g, ' ').trim();
const line = (text: string): string => text.replace(/```/g, "'''").replace(/\s*\n\s*/g, ' ').trim();
const cap = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

/** The narrator's block, made from the brief. A narrator who is never seen is still a character; the voice word comes from the brief. */
export const narratorCharacter = (brief: Brief): BibleCharacter => {
  const voice = (brief.narratorVoice || 'man').toLowerCase();
  const language = (brief.narrationLanguage || 'English').split(/\s+/)[0];
  const fields = Object.fromEntries(CHARACTER_KEYS.map((key) => [key, ''])) as Record<string, string>;
  Object.assign(fields, {
    id: 'CH-NARRATOR', name: 'Narrator', description: `An unseen ${voice} who narrates the film; never shown on screen.`, prompt: 'voice-only narrator; not depicted on screen',
    backstory: "Invented for this film as the storyteller's voice; not a real person.", characterGoals: 'Tell the story clearly and keep each point easy to follow.',
    characterArc: 'Moves from a clear opening to a calm close.', personalityNotes: 'Warm, patient, clear.', voiceNotes: `${cap(voice)}, warm adult voice, unhurried.`,
    speechStyle: `clear, unhurried, ${language}`, gestureNotes: 'Not shown on screen.', doDontRules: 'Do keep every line clear and in the narration language. Don\'t rush the listener.',
    designNotes: 'No visual design — voice only.', consistencyNotes: 'Same voice in every narrated shot.', baseReferenceMode: 'auto', characterPerspective: 'auto', characterBackground: 'auto', tags: 'narrator',
  });
  return { id: 'CH-NARRATOR', fields };
};

/** A new bible for a run: the title, look and format from the brief, and the narrator. */
export const defaultBible = (run: Pick<Run, 'name' | 'brief'>): Bible => {
  const bible = emptyBible();
  bible.basics.title = run.brief.topic.trim().split(/\s+/).slice(0, 10).join(' ') || run.name;
  bible.basics.directorPersona = 'None';
  bible.basics.selectedStyle = run.brief.visualStyle || '';
  bible.basics.productionFormat = run.brief.productionFormat || '';
  // A brief that names one complete look by its id or name starts the film look block with it; a longer wish is for the AI draft or the form.
  const wantedLook = resolveFilmLookId(run.brief.filmLook, 'complete');
  if (wantedLook) bible.look.filmLook = FILM_LOOKS.find((look) => look.id === wantedLook)?.label ?? wantedLook;
  if (run.brief.narratorSetup !== 'characters only') bible.characters.push(narratorCharacter(run.brief));
  return bible;
};

export const bibleOf = (run: Run): Bible => run.bible ?? defaultBible(run);

// ---- the text -----------------------------------------------------------------------------------------------------------------

export type BibleTextExtras = {
  /** The research sources that have a link and that you opened (bible section 14 lists these). */
  sources: ResearchSource[];
  /** The chapters of bible section 13: from the script when it has scenes, otherwise a plan from the structure's beats (no scene ranges yet). */
  chapters: Array<{ name: string; from?: number; to?: number }>;
  /** Where each code first appears ("Chapter 3 / Scene 5"), from the script; blank until the script has scenes. */
  registry?: Record<string, string>;
  /** Section 15, the thumbnail row, from the shots. */
  marketing?: MarketingRow[];
};

export type MarketingRow = { category: string; name: string; concepts: string; shots: string; excerpt: string; aspectRatio: string };

export const sourcesForBible = (research: Research): ResearchSource[] => research.sources.filter((source) => source.url.trim() && source.checked);
export const beatNames = (structure: Pick<Structure, 'beats'> | null): string[] => (structure ? structure.beats.map((beat) => beat.name) : []);

const fence = (pairs: Array<[string, string]>): string => `\`\`\`\n${pairs.map(([key, value]) => (value.trim() ? `${key}: ${line(value)}` : `${key}:`)).join('\n')}\n\`\`\``;

export const bibleToText = (bible: Bible, extras: BibleTextExtras): string => {
  const title = bible.basics.title || 'Untitled';
  const codePrefix = (title.split(/\s+/)[0] || 'FILM').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'FILM';
  const out: string[] = [];
  out.push(`# Production Bible — ${line(title)}`, '', '# Part A — Project bible (fill once)', '');
  out.push('## 3. Project basics', '', fence(BASICS_FIELDS.map((f) => [f.key, bible.basics[f.key] ?? ''])), '');
  out.push('Moodboard (UI only):', '', fence(MOODBOARD_KEYS.map((key) => [key, bible.moodboard[key] ?? ''])), '');
  out.push('## 4. Universe', '', fence(UNIVERSE_FIELDS.map((f) => [f.key, bible.universe[f.key] ?? ''])), '', 'Glossary:', '', '| `term` | `meaning` |', '|---|---|');
  for (const entry of bible.glossary) out.push(`| ${cell(entry.term)} | ${cell(entry.meaning)} |`);
  out.push('');
  out.push('## 5. Map & Factions', '', bible.mapNote.trim() || 'N/A — nothing in this film turns on a map or on factions.', '', fence([['factionsSummary', bible.factionsSummary]]), '');
  out.push('## 6. Places / Environments', '', 'World-level (lore):', '', '| `name` | `containerType` | `linkedRegionId` | `biome` | `mood` | `purpose` | `description` | `hazards` | `resources` | `notes` (set design) |', '|---|---|---|---|---|---|---|---|---|---|', '');
  // The coverage zones column (APP-272) is there only when a place has zones, so a film without them reads as before.
  const zones = bible.places.some((p) => (p.coverageZones ?? '').trim());
  out.push('Production-level (shootable):', '', `| \`id\` | \`name\` | \`description\` | \`prompt\` | \`environmentTimeOfDay\` |${zones ? ' `coverageZones` |' : ''}`, `|---|---|---|---|---|${zones ? '---|' : ''}`);
  for (const place of bible.places) out.push(`| ${place.id} | ${cell(place.name)} | ${cell(place.description)} | ${cell(place.prompt)} | ${cell(place.timeOfDay)} |${zones ? ` ${cell(place.coverageZones ?? '')} |` : ''}`);
  out.push('');
  out.push('## 7. Characters', '');
  for (const character of bible.characters) out.push(fence(CHARACTER_KEYS.map((key) => [key, key === 'id' ? character.id : character.fields[key] ?? ''])), '');
  if (bible.characters.length) out.push(bible.characters.some((c) => (c.fields.outfits ?? '').trim()) ? 'Outfits: written in the outfits field of each character above.' : 'Outfits: none — each character wears one outfit.', '');
  const leave = bible.props.some((p) => (p.leaveOut ?? '').trim());
  out.push('## 8. Props & Products', '', `| \`id\` | type | \`name\` | \`description\` | \`prompt\` | \`propStatePrompt\` | \`brandingColorNotes\` | \`brandingApplicationPrompt\` |${leave ? ' `leaveOut` |' : ''}`, `|---|---|---|---|---|---|---|---|${leave ? '---|' : ''}`);
  for (const prop of bible.props) out.push(`| ${prop.id} | ${cell(prop.type)} | ${cell(prop.name)} | ${cell(prop.description)} | ${cell(prop.prompt)} | ${cell(prop.propStatePrompt)} | ${cell(prop.brandingColorNotes)} | ${cell(prop.brandingApplicationPrompt)} |${leave ? ` ${cell(prop.leaveOut ?? '')} |` : ''}`);
  out.push('');
  out.push('## 9. Project-wide look', '', fence(LOOK_FIELDS.map((f) => [f.key, bible.look[f.key] ?? ''])), '');
  // The optional film look (APP-239): its own block, written only when a key is filled, so a project without one reads as before.
  if (FILM_LOOK_FIELDS.some((f) => (bible.look[f.key] ?? '').trim())) out.push('### 9a. Film look (optional)', '', fence(FILM_LOOK_FIELDS.map((f) => [f.key, (bible.look[f.key] ?? '').trim()])), '');
  out.push('## 10. Director / Creative DNA', '', fence(DNA_FIELDS.map((f) => [f.key, bible.dna[f.key] ?? ''])), '');
  out.push('## 13. Chapters / Batches', '', '| `name` | `sceneRange` | `sceneCode` prefix convention (UI only) |', '|---|---|---|');
  extras.chapters.forEach((chapter, index) => {
    const range = chapter.from && chapter.to ? `${chapter.from}–${chapter.to}` : '';
    out.push(`| ${cell(chapter.name)} | ${range ? `${range} |` : '|'} ${codePrefix}_001_${String((index + 1) * 10).padStart(4, '0')} |`);
  });
  out.push('');
  out.push('## 14. Research sources', '', '| `url` | `title` | `tags` |', '|---|---|---|');
  for (const source of extras.sources) out.push(`| ${cell(source.url)} | ${cell(source.title)} | ${cell(source.tags)} |`);
  out.push('');
  out.push('## 15. Marketing / extra deliverables', '', '| `category` | `name` | `linkedConceptIds` | `linkedShotNumbers` | `linkedScriptExcerpt` | `aspectRatio` |', '|---|---|---|---|---|---|');
  for (const row of extras.marketing ?? []) out.push(`| ${cell(row.category)} | ${cell(row.name)} | ${cell(row.concepts)} | ${cell(row.shots)} | ${cell(row.excerpt)} | ${cell(row.aspectRatio)} |`);
  out.push('');
  out.push('---', '', '# Part D — Bookkeeping', '', '## Reference ID registry', '', '| ID | Type | Name | First appears (batch/scene) |', '|---|---|---|---|');
  const first = (id: string): string => (extras.registry?.[id] ? ` ${extras.registry[id]} ` : ' ');
  for (const character of bible.characters) out.push(`| ${character.id} | character | ${cell(character.fields.name ?? '')} |${first(character.id)}|`);
  for (const place of bible.places) out.push(`| ${place.id} | environment | ${cell(place.name)} |${first(place.id)}|`);
  for (const prop of bible.props) out.push(`| ${prop.id} | prop | ${cell(prop.name)} |${first(prop.id)}|`);
  out.push('', '## Pre-push checklist', '');
  for (const item of PRE_PUSH_CHECKLIST) out.push(`- [ ] ${item}`);
  return `${out.join('\n')}\n`;
};

// ---- the checks ---------------------------------------------------------------------------------------------------------------

export type BibleIssue = { level: 'error' | 'warning'; text: string };

const normName = (name: string): string => name.trim().toLowerCase();

/** The extras the text needs, from the run. */
export const extrasOf = (run: Run): BibleTextExtras => {
  const script = run.script;
  const planned = beatNames(run.snapshots.structure);
  let chapters: BibleTextExtras['chapters'];
  if (script && script.scenes.length && script.chapters.length) {
    chapters = script.chapters.map((chapter, index) => {
      const at = script.scenes.map((scene, i) => (scene.chapter === index ? i + 1 : 0)).filter(Boolean);
      return { name: `Chapter ${index + 1}: ${chapter.title.trim() || chapter.beat || 'Untitled'}`, from: at.length ? Math.min(...at) : undefined, to: at.length ? Math.max(...at) : undefined };
    });
  } else {
    chapters = planned.map((beat, index) => ({ name: `Chapter ${index + 1}: ${beat}` }));
  }
  return { sources: sourcesForBible(researchOf(run)), chapters, registry: registryOf(run) };
};

/** The scene each code first appears in, as the generator writes it: "Chapter 1 / Scene 2" (the narrator's is "(voice)"). */
export const registryOf = (run: Run): Record<string, string> => {
  const script = run.script;
  const out: Record<string, string> = {};
  if (!script || !script.scenes.length) return out;
  const where = (index: number): string => `Chapter ${script.scenes[index].chapter + 1} / Scene ${index + 1}`;
  script.scenes.forEach((scene, index) => {
    for (const code of [scene.environment, ...scene.characters]) if (code && !out[code]) out[code] = where(index);
    if (!out['CH-NARRATOR'] && scene.lines.some((l) => /^NARRATOR/i.test(l.speaker))) out['CH-NARRATOR'] = `${where(index)} (voice)`;
  });
  return out;
};

/**
 * What the screen tells you about the bible: the generator's checker on the rendered text (every line about 3_Production_Bible.md),
 * the narrator's voice, and whether everything the research said to show has a block. Errors stop the approval.
 */
export const bibleIssues = (run: Run, ctx: CheckContext): BibleIssue[] => {
  const bible = bibleOf(run);
  const issues: BibleIssue[] = [];
  const result = checkProject({ brief: briefToText(run.brief, run.defaulted), research: researchToText(researchOf(run), run.name), bible: bibleToText(bible, extrasOf(run)) }, ctx);
  // The chapter ranges (section 13) need the scenes, so until the script has some they are filled in later, not reported.
  const rangesPending = !(run.script && run.script.scenes.length);
  const reported = (text: string) => text.startsWith('3_Production_Bible.md') && !(rangesPending && text.startsWith('3_Production_Bible.md §13:'));
  for (const text of result.errors) if (reported(text)) issues.push({ level: 'error', text });
  for (const text of result.warnings) if (reported(text)) issues.push({ level: 'warning', text });
  const voice = (run.brief.narratorVoice || '').toLowerCase();
  const narrator = bible.characters.find((c) => c.id === 'CH-NARRATOR');
  if (run.brief.narratorSetup !== 'characters only') {
    if (!narrator) issues.push({ level: 'error', text: 'The brief has a narrator, so the bible needs the character CH-NARRATOR (an unseen narrator is still a character).' });
    else if (voice) {
      const first = (narrator.fields.voiceNotes || '').trim().split(/[\s,.;:]+/)[0]?.toLowerCase();
      if (first !== voice) issues.push({ level: 'error', text: `The narrator's voice notes must start with "${cap(voice)}" (the brief's narrator voice), then the voice. Now: "${(narrator.fields.voiceNotes || '').slice(0, 40)}".` });
      if (!new RegExp(`\\b${voice}\\b`, 'i').test(narrator.fields.description || '')) issues.push({ level: 'error', text: `The narrator's description must say "${voice}" too (for example "An unseen ${voice} who narrates ...").` });
    }
  }
  const have = new Set([...bible.characters.map((c) => normName(c.fields.name ?? '')), ...bible.places.map((p) => normName(p.name)), ...bible.props.map((p) => normName(p.name))]);
  for (const item of researchOf(run).show) {
    if (item.what.trim() && !have.has(normName(item.what))) issues.push({ level: 'warning', text: `The research says to show "${item.what}" (${item.kind}), but the bible has no ${item.kind === 'character' ? 'character' : item.kind === 'environment' ? 'place' : 'prop'} with that name.` });
  }
  return issues;
};

// ---- asking the model ---------------------------------------------------------------------------------------------------------

export type BibleSection = 'world' | 'places' | 'characters' | 'props';
export type BibleAiContext = { niche: Pick<Niche, 'name' | 'sections'> | null; structure: Pick<Structure, 'name' | 'beats'> | null };

const researchDigest = (research: Research): string => [
  research.question ? `Research question: ${research.question}` : '',
  research.facts.length ? `Facts:\n${research.facts.map((f) => `- ${f.id}: ${f.fact}`).join('\n')}` : '',
  research.terms.length ? `Terms:\n${research.terms.map((t) => `- ${t.term}: ${t.meaning}${t.note ? ` (${t.note})` : ''}`).join('\n')}` : '',
  research.show.length ? `To show:\n${research.show.map((s) => `- ${s.kind}: ${s.what} — ${s.why}`).join('\n')}` : '',
  research.doNotClaim.length ? `Do not claim:\n${research.doNotClaim.map((d) => `- ${d}`).join('\n')}` : '',
].filter(Boolean).join('\n');

const rules = (title: string, items: string[]): string => (items.length ? `${title}:\n${items.map((i) => `- ${i}`).join('\n')}` : '');

const sharedContext = (run: Run, context: BibleAiContext): string => [
  `Topic: ${run.brief.topic}`,
  `Look: ${run.brief.visualStyle}`,
  `Format: ${run.brief.productionFormat}; aspect ratio ${run.brief.aspectRatio}; tone: ${run.brief.tone}; narration language: ${run.brief.narrationLanguage}.`,
  run.brief.mustInclude ? `Must include: ${run.brief.mustInclude}` : '',
  run.brief.mustAvoid ? `Must avoid: ${run.brief.mustAvoid}` : '',
  context.niche ? rules(`Niche (${context.niche.name}) rules for the bible — follow them`, context.niche.sections.bible) : '',
  context.niche ? rules('The content must', context.niche.sections.must) : '',
  context.niche ? rules('The content never', context.niche.sections.never) : '',
  context.structure ? `Structure: ${context.structure.name}: ${context.structure.beats.map((b) => b.name).join(', ')}.` : '',
  '',
  'Research (the bible may state nothing as fact that is not here):',
  researchDigest(researchOf(run)),
].filter((l) => l !== '').join('\n');

const JSON_RULE = 'Return only the JSON asked for. Write single lines of plain text in every value.';

const str = { type: 'STRING' };
const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: 'OBJECT', properties, required });
const arr = (items: unknown) => ({ type: 'ARRAY', items });
const strings = (keys: string[]) => Object.fromEntries(keys.map((key) => [key, str]));

/** The film look instruction of the world and direction prompt: nothing unless the brief names a film look (APP-239), then the keys and the only names the app knows. */
const filmLookPromptLines = (wish: string | undefined): string[] => {
  const asked = (wish ?? '').replace(/\s+/g, ' ').trim();
  if (!asked || /^(none|n\/a|no|off|-)$/i.test(asked)) return [];
  const names = (complete: boolean) => FILM_LOOKS.filter((look) => (look.type === 'complete') === complete).map((look) => look.label).join(', ');
  return [
    `- filmLook: the brief asks for a film look: "${asked}". Fill the keys filmLook (one complete look), filmLookSecondary (optional, lighter, needs filmLook), filmLookSecondaryShare (10 to 50, only with a second look), filmLookLayers (palette, atmosphere, film, tonal or optical looks separated by semicolons; only if the brief asks for them), filmLookIntensity (0 to 100, only if the brief gives a strength), filmLookLocked and filmLookSceneAdapt (yes or no; no unless the brief asks). Write ONLY names from these lists, exactly as listed; leave a key empty when the brief does not say.`,
    `  - complete looks: ${names(true)}`,
    `  - layers: ${names(false)}`,
  ];
};

export const buildBiblePrompt = (section: BibleSection, run: Run, context: BibleAiContext): string => {
  const head = ['You are writing part of the production bible for a video made with an AI production editor.', JSON_RULE, '', sharedContext(run, context), ''];
  if (section === 'world') {
    return [...head,
      'Write the world and the direction:',
      '- title: three to ten words. logline: two lines on what the film is and what happens.',
      `- moodboard: short phrases for ${MOODBOARD_KEYS.join(', ')} (empty string where it does not apply).`,
      '- universe: universeName, genre (a word for the feel; never "family" or "kids"), tone (three words at most), era, coreConflict, magicSystem (say what is impossible), technologyLevel, rules (how the world works: things a shot can obey or break; NOT rules about what shots show), history, lookNotes (palette, light and what is never shown; say how the film looks, keep text and title rules out).',
      '- glossary: names and terms from the research, with their meaning in one line.',
      '- mapNote: "N/A — <why>" when no map or factions matter to this film, otherwise a short note; factionsSummary: one line.',
      '- dna: the seven Creative DNA values, each chosen from its allowed list, and notes (the one or two rules that matter most, including rules about what shots show).',
      ...DNA_FIELDS.filter((f) => f.options).map((f) => `  - ${f.key}: ${f.options!.join(' | ')}`),
      ...filmLookPromptLines(run.brief.filmLook),
    ].join('\n');
  }
  if (section === 'places') {
    return [...head,
      'Write the places the shots use, from the research items to show with kind environment and anything else the topic needs. When a place is one of those items, copy its name exactly as the research writes it (the check matches names), and add the time of day as the timeOfDay field, not in the name.',
      '- One entry for each place and each time of day (a place seen at dawn and at night is two entries). name; description; prompt: a full image prompt for the EMPTY place (no people, no creatures, no text); timeOfDay: one of auto, day, night, sunset, sunrise; coverageZones: only for a place the shots see from several sides, three to six short names of its areas separated by semicolons ("the stage; the river steps; the market lane"), empty otherwise.',
    ].join('\n');
  }
  if (section === 'characters') {
    const voice = run.brief.narratorSetup === 'characters only' ? '' : `The narrator CH-NARRATOR is added by the app (a ${run.brief.narratorVoice} voice); do not write it.`;
    return [...head,
      'Write the on-screen characters, deities and speaking voices from the research items to show with kind character; when a character is one of those items, copy its name exactly as the research writes it (the check matches names). ' + voice,
      '- name; kind: person, deity or creature; speaks: true when it has lines.',
      '- description (who they are and how they look; every age word must agree with baseAge), prompt (ONE character alone on a plain background, no bystanders or creatures behind), backstory (say whether the figure is traditional, historical or invented for this film), characterGoals, characterArc, personalityNotes.',
      '- voiceNotes and speechStyle for EVERY character, silent ones too (the check asks for the whole sheet of anyone who appears in two or more shots): for anyone who speaks, voiceNotes starts with exactly one of Man, Woman, Boy or Girl, then the voice; for a silent character write for example "Man, silent; never speaks" and speechStyle "silent, gestures only". speechStyle: two to four short descriptors separated by commas. gestureNotes. doDontRules: what they say or never say; for a presence that is felt but never shown, what it must not look like.',
      '- relationships: who this character is to the other characters you write here, as "Name: kind (optional note)" separated by semicolons (kind such as mentor, student, best friend, rival, ally, family); only names of characters in this list; empty for a narrator or a character alone.',
      '- outfits: only when the script gives a character more than one distinct costume (a festival day, a disguise, work clothes): "Name = what is worn | when: why or when" separated by semicolons, the clothes only (colours, fabric, details), at most 3, and leave it empty for a character who wears one look. ageVariants: only when the film shows the character at another age: "Label = age" separated by semicolons, such as "Child = 8; Elder = 72"; empty otherwise.',
      '- baseReferenceMode: neutral for a person who changes costumes (the base picture is a plain base layer), outfit for a creature, a uniform or armour (the look as described), otherwise auto. characterPerspective: one of auto, close_up, full_body, side, profile_full, back (auto unless the character needs one view). characterBackground: one of auto, white, black, green, natural (auto unless the look needs a studio colour). scaleReferenceNote: only when size matters to the story ("a head taller than the door frame"), otherwise empty. Leave useNotesInPrompts empty.',
      '- designNotes, consistencyNotes, consistencyLocks (short, literal, semicolon-separated details that must never change, such as "seven-ray gold crown"), lockStates (leave empty unless a lock is not strict: "lock = flexible" or "lock = scene-dependent", semicolon-separated, only locks from consistencyLocks), recognitionSignature (one short line: what makes the character recognisable at a glance), baseAge (a number), tags (lowercase, hyphens, comma-separated).',
    ].join('\n');
  }
  return [...head,
    'Write the props and products: only objects that recur or carry meaning, from the research items to show with kind prop; when a prop is one of those items, copy its name exactly as the research writes it (the check matches names).',
    '- name; type: prop or product; description; prompt: the OBJECT ONLY (what it is, material, colour, details, 12 to 30 words; no people, place, style, text, or "no ..." rules); propStatePrompt when the object changes state ("silent: ...; ringing: ..."); brandingColorNotes and brandingApplicationPrompt only for a product; leaveOut: only when the picture of the object tends to get something wrong, a short phrase ("any text, any hands"), otherwise empty.',
  ].join('\n');
};

export const bibleJsonSchema = (section: BibleSection): Record<string, unknown> => {
  if (section === 'world') {
    return obj({
      title: str, logline: str,
      moodboard: obj(strings(MOODBOARD_KEYS)),
      universe: obj(strings(UNIVERSE_FIELDS.map((f) => f.key))),
      glossary: arr(obj({ term: str, meaning: str }, ['term', 'meaning'])),
      mapNote: str, factionsSummary: str,
      dna: obj(strings(DNA_FIELDS.map((f) => f.key))),
      filmLook: obj(strings(FILM_LOOK_FIELDS.map((f) => f.key))),
    }, ['title', 'logline', 'universe', 'dna']);
  }
  if (section === 'places') return obj({ places: arr(obj({ name: str, description: str, prompt: str, timeOfDay: str, coverageZones: str }, ['name', 'description', 'prompt', 'timeOfDay'])) }, ['places']);
  if (section === 'characters') {
    return obj({ characters: arr(obj({ name: str, kind: str, speaks: { type: 'BOOLEAN' }, ...strings(CHARACTER_KEYS.filter((k) => !['id', 'name', 'useNotesInPrompts', 'elevenLabsVoiceId', 'elevenLabsModelId', 'elevenLabsOutputFormat'].includes(k))) }, ['name', 'kind', 'description', 'prompt'])) }, ['characters']);
  }
  return obj({ props: arr(obj(strings(PROP_FIELDS.map((f) => f.key)), ['name', 'type', 'description', 'prompt'])) }, ['props']);
};

/** Named areas of a place as a semicolon list: at most 8 names of up to 40 characters, each once. */
const zonesOf = (value: string): string => [...new Set(value.split(';').map((z) => z.trim().slice(0, 40)).filter(Boolean))].slice(0, 8).join('; ');
const text = (value: unknown, max = 700): string => (typeof value === 'string' ? value.replace(/\s*\n\s*/g, ' ').replace(/```/g, "'''").trim().slice(0, max) : '');
const pickOption = (value: string, options: string[]): string | null => options.find((o) => o.toLowerCase() === value.toLowerCase()) ?? null;

/** A reference code from a name: CH-JUNO, ENV-BELL-ROOM-DAY, PROP-NEST. Unique among the codes given. */
export const codeFor = (prefix: 'CH' | 'DV' | 'ENV' | 'PROP', name: string, taken: Iterable<string>): string => {
  const used = new Set(taken);
  let base = slugify(name).toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'ITEM';
  // A model's long name must not make a long code: keep whole words up to 30 characters.
  if (base.length > 30) { const cut = base.slice(0, 31); base = cut.includes('-') ? cut.replace(/-[^-]*$/, '') : cut.slice(0, 30); }
  let code = `${prefix}-${base}`;
  for (let n = 2; used.has(code); n += 1) code = `${prefix}-${base}-${n}`;
  return code;
};

export type BibleMerge = { bible: Bible; ignored: string[] };

const namesInUse = (bible: Bible, except: BibleSection): Set<string> => new Set([
  ...(except === 'characters' ? [] : bible.characters.map((c) => normName(c.fields.name ?? ''))),
  ...(except === 'places' ? [] : bible.places.map((p) => normName(p.name))),
  ...(except === 'props' ? [] : bible.props.map((p) => normName(p.name))),
]);

/** Reads the model's answer for one section into the bible. Only that section changes; unknown keys and values that are not allowed are ignored and reported. */
export const mergeAiSection = (bible: Bible, section: BibleSection, answer: unknown, brief: Brief): BibleMerge => {
  const data = (answer && typeof answer === 'object' ? answer : {}) as Record<string, any>;
  const ignored: string[] = [];
  const next: Bible = JSON.parse(JSON.stringify(bible));
  if (section === 'world') {
    for (const key of ['title', 'logline']) if (text(data[key])) next.basics[key] = text(data[key], key === 'title' ? 100 : 400);
    for (const key of MOODBOARD_KEYS) if (typeof data.moodboard?.[key] === 'string') next.moodboard[key] = text(data.moodboard[key], 300);
    for (const field of UNIVERSE_FIELDS) if (typeof data.universe?.[field.key] === 'string') next.universe[field.key] = text(data.universe[field.key], 900);
    // An answer with no usable glossary leaves the glossary as it was.
    const glossary = (Array.isArray(data.glossary) ? data.glossary : []).slice(0, 40).map((entry: any) => ({ term: text(entry?.term, 80), meaning: text(entry?.meaning, 250) })).filter((entry: { term: string; meaning: string }) => entry.term && entry.meaning);
    if (glossary.length) next.glossary = glossary;
    if (text(data.mapNote)) next.mapNote = text(data.mapNote, 300);
    if (typeof data.factionsSummary === 'string') next.factionsSummary = text(data.factionsSummary, 300);
    for (const field of DNA_FIELDS) {
      const value = text(data.dna?.[field.key], 700);
      if (!value) continue;
      if (field.options) {
        const match = pickOption(value, field.options);
        if (!match) { ignored.push(`${field.key}: "${value}" is not allowed (${field.options.join(', ')})`); continue; }
        next.dna[field.key] = match;
      } else next.dna[field.key] = value;
    }
    // The optional film look (APP-239): taken only when every name in it is one the app knows and every number is in range; otherwise the whole answer is left out and said so.
    const film = Object.fromEntries(FILM_LOOK_FIELDS.map((f) => [f.key, text(data.filmLook?.[f.key], 200)])) as Record<string, string>;
    if (FILM_LOOK_FIELDS.some((f) => film[f.key])) {
      const read = parseFilmLookFields(film);
      if (read.warnings.length) ignored.push(`film look: ${read.warnings.map((warning) => warning.replace(/^Project look: /, '')).join(' ')}`);
      else for (const f of FILM_LOOK_FIELDS) if (film[f.key]) next.look[f.key] = film[f.key];
    }
    return { bible: next, ignored };
  }
  const taken = namesInUse(next, section);
  if (section === 'places') {
    const places: BibleEnvironment[] = [];
    for (const raw of (Array.isArray(data.places) ? data.places : []).slice(0, 40)) {
      const name = text(raw?.name, 120); const description = text(raw?.description); const prompt = text(raw?.prompt);
      if (!name || !description || !prompt) { if (name) ignored.push(`place "${name}": needs a description and a prompt`); continue; }
      if (taken.has(normName(name))) { ignored.push(`place "${name}": another reference already has this name`); continue; }
      taken.add(normName(name));
      places.push({ id: codeFor('ENV', name, places.map((p) => p.id)), name, description, prompt, timeOfDay: pickOption(text(raw?.timeOfDay, 20), TIMES_OF_DAY) ?? 'auto', coverageZones: zonesOf(text(raw?.coverageZones, 400)) });
    }
    next.places = places;
    return { bible: next, ignored };
  }
  if (section === 'characters') {
    const kept = next.characters.filter((c) => c.id === 'CH-NARRATOR');
    const characters: BibleCharacter[] = [...kept];
    for (const raw of (Array.isArray(data.characters) ? data.characters : []).slice(0, 30)) {
      const name = text(raw?.name, 100); const description = text(raw?.description); const prompt = text(raw?.prompt);
      if (!name || !description || !prompt) { if (name) ignored.push(`character "${name}": needs a description and a prompt`); continue; }
      if (/^narrator$/i.test(name)) { ignored.push('the narrator is added by the app'); continue; }
      if (taken.has(normName(name))) { ignored.push(`character "${name}": another reference already has this name`); continue; }
      taken.add(normName(name));
      const kind = text(raw?.kind, 20).toLowerCase();
      const id = codeFor(kind === 'deity' ? 'DV' : 'CH', name, characters.map((c) => c.id));
      const fields = Object.fromEntries(CHARACTER_KEYS.map((key) => [key, ''])) as Record<string, string>;
      for (const key of CHARACTER_KEYS) if (!['id', 'elevenLabsVoiceId', 'elevenLabsModelId', 'elevenLabsOutputFormat'].includes(key)) fields[key] = text(raw?.[key], 900);
      fields.id = id; fields.name = name;
      fields.baseAge = (fields.baseAge.match(/\d+/) ?? [''])[0];
      // Outfits and age variants keep only the entries that fit their form (the same readers as the importer), at most three outfits.
      const outfits = parseOutfits(fields.outfits);
      for (const entry of outfits.skipped) ignored.push(`character "${name}": the outfit "${entry}" needs the form "Name = what is worn | when: note" and was left out`);
      if (outfits.outfits.length > 3) ignored.push(`character "${name}": only the first 3 outfits were kept`);
      fields.outfits = formatOutfits(outfits.outfits.slice(0, 3));
      const ages = parseAgeVariants(fields.ageVariants);
      for (const entry of ages.skipped) ignored.push(`character "${name}": the age variant "${entry}" needs the form "Label = age" and was left out`);
      fields.ageVariants = formatAgeVariants(ages.variants);
      fields.tags = fields.tags.toLowerCase().split(',').map((t) => t.trim().replace(/\s+/g, '-')).filter(Boolean).join(', ');
      // The three framing choices are the app's own lists; anything else is auto. useNotesInPrompts stays the editor's default unless a person sets it.
      const choice = (key: string): string => { const options = CHARACTER_FIELDS.find((f) => f.key === key)?.options ?? ['auto']; const asked = text(raw?.[key], 30).toLowerCase().replace(/[\s-]+/g, '_'); const hit = options.find((o) => o === asked); if (asked && !hit) ignored.push(`character "${name}": ${key} "${asked}" is not one of ${options.join(', ')}, so it is auto`); return hit ?? 'auto'; };
      fields.baseReferenceMode = choice('baseReferenceMode'); fields.characterPerspective = choice('characterPerspective'); fields.characterBackground = choice('characterBackground');
      fields.useNotesInPrompts = '';
      characters.push({ id, fields });
    }
    next.characters = characters;
    return { bible: next, ignored };
  }
  const props: BibleProp[] = [];
  for (const raw of (Array.isArray(data.props) ? data.props : []).slice(0, 40)) {
    const name = text(raw?.name, 100); const description = text(raw?.description); const prompt = text(raw?.prompt);
    if (!name || !description || !prompt) { if (name) ignored.push(`prop "${name}": needs a description and a prompt`); continue; }
    if (taken.has(normName(name))) { ignored.push(`prop "${name}": another reference already has this name`); continue; }
    taken.add(normName(name));
    props.push({
      id: codeFor('PROP', name, props.map((p) => p.id)), type: pickOption(text(raw?.type, 20), ['prop', 'product']) ?? 'prop', name, description, prompt,
      propStatePrompt: text(raw?.propStatePrompt), brandingColorNotes: text(raw?.brandingColorNotes), brandingApplicationPrompt: text(raw?.brandingApplicationPrompt), leaveOut: text(raw?.leaveOut, 200),
    });
  }
  next.props = props;
  void brief;
  return { bible: next, ignored };
};

export type AskStructured = (prompt: string, schema: Record<string, unknown>) => Promise<string>;

const parseJson = (reply: string): unknown => {
  const cleaned = reply.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  try { return JSON.parse(cleaned); } catch { return null; }
};

const countIn = (bible: Bible, section: BibleSection): number => (section === 'world' ? bible.glossary.length + (bible.universe.universeName ? 1 : 0) + (bible.dna.directorMode ? 1 : 0) : section === 'places' ? bible.places.length : section === 'characters' ? bible.characters.filter((c) => c.id !== 'CH-NARRATOR').length : bible.props.length);

/** One round trip for one section. Throws a readable message when nothing usable came back; the bible is not changed then. */
export const draftBibleSection = async (ask: AskStructured, section: BibleSection, run: Run, context: BibleAiContext): Promise<BibleMerge> => {
  const answer = parseJson(await ask(buildBiblePrompt(section, run, context), bibleJsonSchema(section)));
  if (!answer || typeof answer !== 'object') throw new Error('The model did not return JSON, so the bible was not changed. Try again, or choose another text model in Settings.');
  const before = bibleOf(run);
  const result = mergeAiSection(before, section, answer, run.brief);
  const left = result.ignored.length ? ` Left out: ${result.ignored.slice(0, 4).join('; ')}.` : '';
  // A list section is replaced by the answer, so an answer with nothing usable must not wipe what is there.
  if (section !== 'world' && countIn(result.bible, section) === 0) throw new Error(`The model's answer had nothing usable for this section, so the bible was not changed.${left}`);
  if (JSON.stringify(result.bible) === JSON.stringify(before)) throw new Error(`The model's answer changed nothing, so the bible was not changed.${left}`);
  return result;
};

// ---- the run ------------------------------------------------------------------------------------------------------------------

export const withBible = (run: Run, bible: Bible, now: string = new Date().toISOString()): Run => ({ ...run, bible, updatedAt: now });

/** Approving step 3 needs the brief and the research approved first. */
export const approveBible = (run: Run, now: string = new Date().toISOString()): Run => {
  if (!run.approved.includes(1) || !run.approved.includes(2)) throw new Error('Approve the brief and the research first.');
  return { ...run, approved: [...new Set([...run.approved, 3])].sort((a, b) => a - b), step: Math.max(run.step, 3), updatedAt: now };
};

export const reopenBible = (run: Run, now: string = new Date().toISOString()): Run => ({ ...run, approved: run.approved.filter((step) => step < 3), script: run.script ? { ...run.script, approved: false } : run.script, updatedAt: now });

export { PRODUCTION_FORMATS };
