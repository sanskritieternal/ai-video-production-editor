/**
 * Reads a written project package (Brief, Research, Production Bible, Script, Shots — markdown
 * or plain text) into the shapes the project tools accept, and applies it to a project.
 *
 * Parsing is exact, not AI: it reads `key: value` blocks and tables as documented in
 * docs/PRODUCTION_BIBLE_FORMAT.md, guesses nothing, and reports what it could not place.
 * Both halves are pure so they can be previewed before anything changes and unit-tested.
 */
import type { CreativeDNAProfile, ExtraAsset, ReferenceItem, SceneWallReel, SceneWallState, ScriptRevision, ShotPrompt, StoryBible } from '../types';
import {
  cleanCreativeDNAFields, dropContextOfReference, findReference, mergeWorld, PRODUCTION_FORMAT_IDS, upsertReference, upsertShots,
} from './projectAgentTools.ts';
import { describeUnknownPresets, normalizeShotPresetFields, type ShotPresetField } from '../data/shotPresetIds.ts';

export type PackageFileKind = 'brief' | 'research' | 'bible' | 'script' | 'shots';
export type PackageFile = { name: string; text: string };

export type PackageReference = Record<string, unknown> & { code?: string; type: ReferenceItem['type']; name: string };
export type PackageShot = Record<string, unknown> & { shot: number; voiceCharacterName?: string };
export type PackageExtraAsset = { category: string; name: string; linkedConceptNames?: string[]; linkedShotNumbers?: number[]; linkedScriptExcerpt?: string; aspectRatio?: string };

export type ParsedProjectPackage = {
  /** Which file was read as which part. */
  files: Partial<Record<PackageFileKind, string>>;
  brief: Record<string, string>;
  story: Record<string, unknown>;
  world: Record<string, unknown>;
  references: PackageReference[];
  creativeDNA: Record<string, unknown>;
  researchSources: Array<{ url: string; title?: string; tags?: string[] }>;
  reels: Array<{ name: string; sceneStart: number; sceneEnd: number }>;
  shots: PackageShot[];
  extraAssets: PackageExtraAsset[];
  warnings: string[];
};

export type ProjectPackageState = {
  storyBible: StoryBible;
  references: ReferenceItem[];
  shotPrompts: ShotPrompt[];
  sceneWall: SceneWallState | null;
};

// ---------------------------------------------------------------------------
// Small readers

const EMPTY_VALUE = /^(none|n\/a|null|nil|-|—|–)?$/i;
const text = (value: string | undefined) => {
  const trimmed = (value || '').trim();
  return EMPTY_VALUE.test(trimmed) ? undefined : trimmed;
};
const list = (value: string | undefined, separator: RegExp = /,/) => {
  const items = (text(value) || '').split(separator).map((item) => item.trim()).filter((item) => !EMPTY_VALUE.test(item));
  return items.length ? items : undefined;
};
const number = (value: string | undefined) => {
  const raw = text(value);
  if (raw === undefined) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
};
const stripBom = (value: string) => value.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
const drop = <T extends Record<string, unknown>>(value: T) =>
  Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;

/** A top-level `key: value` line. URLs (`https://…`) are not keys: a key is followed by a space or the line end. */
const KEY_LINE = /^([A-Za-z][A-Za-z0-9 ./—–-]*?):(?:[ \t]+(.*))?$/;

/**
 * `key: value` lines into a map. `key: |` takes the indented lines that follow. A combined key
 * (`cameraYaw / cameraPitch: 0 / 5`) is split into its parts.
 */
export const readKeyValues = (lines: string[]): Record<string, string> => {
  const out: Record<string, string> = {};
  for (let index = 0; index < lines.length; index += 1) {
    const match = KEY_LINE.exec(lines[index]);
    if (!match) continue;
    const key = match[1].trim();
    let value = (match[2] || '').trim();
    if (value === '|' || value === '>') {
      const block: string[] = [];
      while (index + 1 < lines.length && (/^\s+\S/.test(lines[index + 1]) || (lines[index + 1].trim() === '' && /^\s+\S/.test(lines[index + 2] || '')))) {
        index += 1;
        block.push(lines[index]);
      }
      const indent = Math.min(...block.filter((line) => line.trim()).map((line) => /^\s*/.exec(line)![0].length), Infinity);
      value = block.map((line) => line.slice(Number.isFinite(indent) ? indent : 0)).join('\n').trim();
    }
    if (key.includes(' / ') && !/\s/.test(key.replace(/ \/ /g, ''))) {
      const keys = key.split(' / ');
      const values = value.split(' / ');
      keys.forEach((part, partIndex) => { out[part.trim()] = (values[partIndex] || '').trim(); });
      continue;
    }
    if (!(key in out)) out[key] = value;
  }
  return out;
};

/** Fenced ``` blocks, each as its lines. */
const fencedBlocks = (lines: string[]): string[][] => {
  const blocks: string[][] = [];
  let current: string[] | null = null;
  for (const line of lines) {
    if (/^```/.test(line.trim())) {
      if (current) { blocks.push(current); current = null; } else current = [];
      continue;
    }
    if (current) current.push(line);
  }
  return blocks;
};

const splitRow = (line: string) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, '|'));
/** A header cell to its field name: the backticked word when there is one, else the words before any bracket. */
const headerKey = (cell: string) => {
  const ticked = /`([^`]+)`/.exec(cell);
  return (ticked ? ticked[1] : cell.replace(/\(.*$/, '')).trim().toLowerCase();
};

/** Markdown tables in the lines, each as rows keyed by lower-cased header name. */
export const readTables = (lines: string[]): Array<Array<Record<string, string>>> => {
  const tables: Array<Array<Record<string, string>>> = [];
  let inFence = false;
  for (let index = 0; index < lines.length; index += 1) {
    if (/^```/.test(lines[index].trim())) { inFence = !inFence; continue; }
    if (inFence || !lines[index].trim().startsWith('|')) continue;
    const separator = lines[index + 1] || '';
    if (!/^\s*\|?\s*:?-{2,}/.test(separator)) continue;
    const headers = splitRow(lines[index]).map(headerKey);
    const rows: Array<Record<string, string>> = [];
    index += 2;
    while (index < lines.length && lines[index].trim().startsWith('|')) {
      const cells = splitRow(lines[index]);
      rows.push(Object.fromEntries(headers.map((header, cellIndex) => [header, cells[cellIndex] || ''])));
      index += 1;
    }
    index -= 1;
    tables.push(rows);
  }
  return tables;
};

const SLUGLINE = /^\s*(INT\.?\/EXT\.?|INT\.?|EXT\.?|I\/E\.?)[ .]/i;

/** What a file is, from its name first and its first heading second. */
export const classifyPackageFile = (file: PackageFile): PackageFileKind | null => {
  const name = file.name.toLowerCase();
  const body = stripBom(file.text);
  const heading = (/^#\s+(.+)$/m.exec(body)?.[1] || '').toLowerCase();
  if (/shots?\b|shot[_-]?list/.test(name) || heading.startsWith('shots')) return 'shots';
  if (/bible/.test(name) || heading.startsWith('production bible')) return 'bible';
  if (/research/.test(name) || heading.startsWith('research')) return 'research';
  if (/brief/.test(name) || heading.startsWith('brief')) return 'brief';
  if (/script|screenplay/.test(name) || /\.(txt|fountain)$/.test(name)) return 'script';
  if (!heading && body.split('\n').some((line) => SLUGLINE.test(line))) return 'script';
  return null;
};

// ---------------------------------------------------------------------------
// Parsing

type Registry = Map<string, { name: string; type?: string }>;

const CHARACTER_TEXT = ['backstory', 'characterGoals', 'characterArc', 'personalityNotes', 'voiceNotes', 'speechStyle', 'gestureNotes', 'doDontRules', 'designNotes', 'consistencyNotes', 'elevenLabsVoiceId', 'elevenLabsModelId', 'elevenLabsOutputFormat'] as const;
const VOICE_ONLY = /\b(voice only|no visual|never (appears|seen|shown) on screen|unseen)\b/i;

const parseBible = (body: string, pkg: ParsedProjectPackage, registry: Registry) => {
  const lines = body.split('\n');
  const sections = new Map<string, string[]>();
  let current = 'top';
  for (const line of lines) {
    const numbered = /^##\s+(\d+)\.\s/.exec(line);
    const named = /^##\s+(.+)$/.exec(line);
    if (numbered) current = numbered[1];
    else if (named) current = named[1].trim().toLowerCase();
    else if (/^#\s/.test(line)) current = `part:${line}`;
    if (!sections.has(current)) sections.set(current, []);
    sections.get(current)!.push(line);
  }
  const section = (key: string) => sections.get(key) || [];
  const remember = (code: string | undefined, name: string, type: string) => { if (code && name) registry.set(code.toUpperCase(), { name, type }); };

  // §3 Project basics
  const basics = readKeyValues(fencedBlocks(section('3'))[0] || []);
  const format = text(basics.productionFormat);
  if (format && !(PRODUCTION_FORMAT_IDS as string[]).includes(format)) pkg.warnings.push(`Production format "${format}" is not one the app knows; it was left unchanged.`);
  Object.assign(pkg.story, drop({
    title: text(basics.title) || text(/^#\s+Production Bible\s+[—–-]\s+(.+)$/m.exec(body)?.[1]),
    logline: text(basics.logline),
    selectedStyle: text(basics.selectedStyle),
    productionFormat: format && (PRODUCTION_FORMAT_IDS as string[]).includes(format) ? format : undefined,
    directorPersona: text(basics.directorPersona),
    directorPersonaPrompt: text(basics.directorPersonaPrompt),
  }));

  // §4 Universe, §5 factions summary
  const universe = readKeyValues(fencedBlocks(section('4'))[0] || []);
  const factions = readKeyValues(fencedBlocks(section('5'))[0] || []);
  const glossary = (readTables(section('4')).find((rows) => rows[0] && 'term' in rows[0]) || [])
    .map((row) => ({ term: row.term, meaning: row.meaning })).filter((row) => text(row.term) && text(row.meaning));
  Object.assign(pkg.world, drop({
    universeName: text(universe.universeName), genre: text(universe.genre), tone: text(universe.tone), era: text(universe.era),
    coreConflict: text(universe.coreConflict), magicSystem: text(universe.magicSystem), technologyLevel: text(universe.technologyLevel),
    rules: text(universe.rules), history: text(universe.history), mapLegend: text(universe.mapLegend), lookNotes: text(universe.lookNotes),
    lookStyleIds: list(universe.lookStyleIds), factionsSummary: text(factions.factionsSummary),
    glossary: glossary.length ? glossary : undefined,
  }));

  // §6 Environments (production-level table: the one with an id column)
  for (const rows of readTables(section('6'))) {
    for (const row of rows) {
      const name = text(row.name);
      if (!name || !('id' in row)) continue;
      remember(text(row.id), name, 'environment');
      pkg.references.push(drop({
        code: text(row.id), type: 'environment' as const, name, description: text(row.description), prompt: text(row.prompt),
        environmentTimeOfDay: text(row.environmenttimeofday),
      }));
    }
  }

  // §7 Characters: one fenced block each
  for (const block of fencedBlocks(section('7'))) {
    const fields = readKeyValues(block);
    const name = text(fields.name);
    if (!name) continue;
    remember(text(fields.id), name, 'character');
    const reference: PackageReference = drop({
      code: text(fields.id), type: 'character' as const, name, description: text(fields.description), prompt: text(fields.prompt),
      consistencyLocks: list(fields.consistencyLocks, /;/), baseReferenceMode: text(fields.baseReferenceMode), baseAge: number(fields.baseAge),
      perspective: text(fields.characterPerspective), background: text(fields.characterBackground), tags: list(fields.tags),
      voiceOnly: VOICE_ONLY.test(`${fields.prompt || ''} ${fields.description || ''}`) ? true : undefined,
    });
    for (const field of CHARACTER_TEXT) { const value = text(fields[field]); if (value) reference[field] = value; }
    if (text(fields.ageVariants)) pkg.warnings.push(`${name}: age variants are set in the app by hand and were not imported.`);
    pkg.references.push(reference);
  }
  if (readTables(section('7')).some((rows) => rows.length)) pkg.warnings.push('Outfits are not imported yet; add them in the Concept step.');

  // §8 Props & products
  for (const rows of readTables(section('8'))) {
    for (const row of rows) {
      const name = text(row.name);
      if (!name) continue;
      const type = /product/i.test(row.type || '') ? 'product' as const : 'prop' as const;
      remember(text(row.id), name, type);
      pkg.references.push(drop({
        code: text(row.id), type, name, description: text(row.description), prompt: text(row.prompt),
        propStatePrompt: text(row.propstateprompt), brandingColorNotes: text(row.brandingcolornotes), brandingApplicationPrompt: text(row.brandingapplicationprompt),
      }));
    }
  }

  // §9 Project-wide look
  const look = readKeyValues(fencedBlocks(section('9'))[0] || []);
  Object.assign(pkg.story, drop({ styleWeight: number(look.styleWeight), midjourneyParams: text(look.midjourneyParams), styleReferences: list(look.styleReferences) }));

  // §10 Creative DNA
  const dna = readKeyValues(fencedBlocks(section('10'))[0] || []);
  for (const [key, value] of Object.entries(dna)) { const cleaned = text(value); if (cleaned) pkg.creativeDNA[key] = cleaned; }

  // §13 Chapters
  for (const row of readTables(section('13'))[0] || []) {
    const name = text(row.name);
    const range = /(\d+)\s*(?:[–—-]|to)\s*(\d+)/.exec(row.scenerange || '') || /(\d+)/.exec(row.scenerange || '');
    if (!name || !range) continue;
    pkg.reels.push({ name, sceneStart: Number(range[1]), sceneEnd: Number(range[2] || range[1]) });
  }

  // §14 Research sources
  for (const row of readTables(section('14'))[0] || []) addSource(pkg, row.url, row.title, row.tags);

  // §15 Extra deliverables
  for (const row of readTables(section('15'))[0] || []) {
    const name = text(row.name);
    const category = (text(row.category) || '').toLowerCase().replace(/[\s-]+/g, '_');
    if (!name || !category) continue;
    pkg.extraAssets.push(drop({
      category, name, linkedConceptNames: list(row.linkedconceptids),
      linkedShotNumbers: list(row.linkedshotnumbers)?.map(Number).filter(Number.isFinite),
      linkedScriptExcerpt: text(row.linkedscriptexcerpt), aspectRatio: text(row.aspectratio),
    }));
  }

  // Part D registry: fills in codes the sections above did not declare.
  for (const row of readTables(section('reference id registry'))[0] || []) {
    const code = text(row.id)?.toUpperCase();
    const name = text(row.name);
    if (code && name && !registry.has(code)) registry.set(code, { name, type: text(row.type) });
  }
};

const addSource = (pkg: ParsedProjectPackage, url?: string, title?: string, tags?: string) => {
  const cleanUrl = text(url);
  if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) return;
  const existing = pkg.researchSources.find((source) => source.url === cleanUrl);
  if (existing) return;
  pkg.researchSources.push(drop({ url: cleanUrl, title: text(title), tags: list(tags) }));
};

const SHOT_TEXT = ['shotLabel', 'sceneSlugline', 'prompt', 'description', 'keyMessage', 'cameraAngle', 'shotTypePresetId', 'lightingPresetId', 'cameraPresetId', 'lensPresetId', 'directorPersonaOverride', 'motionPrompt', 'cameraMovementPreset', 'voiceoverText'] as const;

const parseShots = (body: string, pkg: ParsedProjectPackage, registry: Registry) => {
  const lines = body.split('\n');
  const starts = lines.map((line, index) => (/^#{2,4}\s+Shot\b/i.test(line.trim()) ? index : -1)).filter((index) => index >= 0);
  const unknown = new Set<string>();
  const nameOf = (code: string) => {
    const hit = registry.get(code.toUpperCase());
    if (hit) return hit.name;
    // Already a name rather than a code.
    if (!/^[A-Z]{2,5}-[A-Z0-9-]+$/.test(code)) return code;
    unknown.add(code);
    return undefined;
  };
  const seen = new Set<number>();
  starts.forEach((start, position) => {
    const block = lines.slice(start + 1, starts[position + 1] ?? lines.length).filter((line) => !/^```/.test(line.trim()));
    const fields = readKeyValues(block);
    const shotNumber = number(fields.shot);
    if (shotNumber === undefined) { pkg.warnings.push(`A shot block (${lines[start].trim()}) has no shot number and was skipped.`); return; }
    if (seen.has(shotNumber)) pkg.warnings.push(`Shot ${shotNumber} appears twice; the later one wins.`);
    seen.add(shotNumber);
    const shot: PackageShot = { shot: shotNumber };
    for (const field of SHOT_TEXT) { const value = text(fields[field]); if (value) shot[field] = value; }
    // "none" normally means "left empty", but for camera movement it is a preset of its own
    // ("No Movement"): keep it, so the shot says what the file says instead of nothing.
    if (/^(none|no movement)$/i.test((fields.cameraMovementPreset || '').trim())) shot.cameraMovementPreset = 'none';
    Object.assign(shot, drop({
      sceneNumber: number(fields.sceneNumber), sceneShotNumber: number(fields.sceneShotNumber),
      cameraYaw: number(fields.cameraYaw), cameraPitch: number(fields.cameraPitch),
      voiceoverDurationSeconds: number(fields.voiceoverDurationSeconds),
      speakerType: text(fields.speakerType)?.toLowerCase(),
      voiceChangerEnabled: /^(true|false)$/i.test(fields.voiceChangerEnabled || '') ? /^true$/i.test(fields.voiceChangerEnabled) : undefined,
      visualTriggers: list(fields.visualTriggers),
      analysisNotes: text(fields.analysisNotes) ? [text(fields.analysisNotes)!] : undefined,
    }));
    const environment = text(fields.environment);
    if (environment) { const name = nameOf(environment); if (name) shot.environment = name; }
    for (const field of ['characters', 'products'] as const) {
      if (!(field in fields)) continue;
      shot[field] = (list(fields[field]) || []).map(nameOf).filter((name): name is string => Boolean(name));
    }
    const voice = text(fields.voiceCharacterId);
    if (voice) { const name = nameOf(voice); if (name) shot.voiceCharacterName = name; }
    const override = text(fields.creativeDNAOverride);
    if (override) {
      const parsed = Object.fromEntries(override.split(',').map((part) => part.split(':').map((piece) => piece.trim())).filter((pair) => pair.length === 2 && pair[0] && pair[1]));
      if (Object.keys(parsed).length) shot.creativeDNAOverride = parsed;
    }
    // Sources cited by this shot join the project's research sources.
    for (const line of block) {
      const cells = line.split('|').map((cell) => cell.trim());
      if (/^https?:\/\//i.test(cells[0] || '')) addSource(pkg, cells[0], cells[1], cells[2]);
    }
    pkg.shots.push(shot);
  });
  pkg.shots.sort((a, b) => a.shot - b.shot);
  if (unknown.size) pkg.warnings.push(`Codes used by shots but not defined in the bible: ${[...unknown].sort().join(', ')}.`);
  const declared = /(\d+)\s+shots?\b/i.exec(lines.slice(0, 12).join('\n'));
  if (declared && Number(declared[1]) !== pkg.shots.length) pkg.warnings.push(`The shots file says ${declared[1]} shots but ${pkg.shots.length} were found.`);
};

const parseBrief = (body: string, pkg: ParsedProjectPackage) => {
  const fields = readKeyValues(body.split('\n'));
  for (const [key, value] of Object.entries(fields)) { const cleaned = text(value); if (cleaned) pkg.brief[key] = cleaned; }
};

const parseResearch = (body: string, pkg: ParsedProjectPackage) => {
  for (const rows of readTables(body.split('\n'))) for (const row of rows) if ('url' in row) addSource(pkg, row.url, row.title, row.tags);
};

/** Read the files of a package. Files that are not recognised are reported, never guessed at. */
export const parseProjectPackage = (files: PackageFile[]): ParsedProjectPackage => {
  const pkg: ParsedProjectPackage = { files: {}, brief: {}, story: {}, world: {}, references: [], creativeDNA: {}, researchSources: [], reels: [], shots: [], extraAssets: [], warnings: [] };
  const byKind = new Map<PackageFileKind, PackageFile>();
  for (const file of files) {
    const kind = classifyPackageFile(file);
    if (!kind) { pkg.warnings.push(`"${file.name}" was not recognised as a brief, research, bible, script or shots file and was skipped.`); continue; }
    if (byKind.has(kind)) { pkg.warnings.push(`"${file.name}" is a second ${kind} file and was skipped; "${byKind.get(kind)!.name}" is used.`); continue; }
    byKind.set(kind, file);
    pkg.files[kind] = file.name;
  }
  const body = (kind: PackageFileKind) => (byKind.has(kind) ? stripBom(byKind.get(kind)!.text) : undefined);
  const registry: Registry = new Map();

  const brief = body('brief');
  if (brief) parseBrief(brief, pkg);
  const bible = body('bible');
  if (bible) parseBible(bible, pkg, registry);
  const research = body('research');
  if (research) parseResearch(research, pkg);
  const script = body('script');
  if (script?.trim()) pkg.story.script = script.trim();
  const shots = body('shots');
  if (shots) parseShots(shots, pkg, registry);
  const unknownPresets: Array<{ shot: number; field: ShotPresetField; value: string }> = [];
  for (const shot of pkg.shots) {
    const presets = normalizeShotPresetFields(shot);
    Object.assign(shot, presets.patch);
    for (const entry of presets.unknown) unknownPresets.push({ shot: shot.shot, ...entry });
  }
  pkg.warnings.push(...describeUnknownPresets(unknownPresets));

  // The brief fills what the bible left open.
  if (!pkg.story.title && pkg.brief.topic) pkg.story.title = pkg.brief.topic;
  if (!pkg.story.selectedStyle && pkg.brief.visualStyle) pkg.story.selectedStyle = pkg.brief.visualStyle;
  if (pkg.brief.audience) pkg.story.targetAudience = pkg.brief.audience;
  if (!pkg.story.productionFormat && (PRODUCTION_FORMAT_IDS as string[]).includes(pkg.brief.productionFormat)) pkg.story.productionFormat = pkg.brief.productionFormat;

  // Cross-checks a person would otherwise find only after generating.
  const names = new Set<string>();
  for (const reference of pkg.references) {
    const key = `${reference.type}:${reference.name.toLowerCase()}`;
    if (names.has(key)) pkg.warnings.push(`Two ${reference.type} entries are named "${reference.name}"; they will be merged into one.`);
    names.add(key);
  }
  if (pkg.shots.length && typeof pkg.story.script === 'string') {
    const sluglines = pkg.story.script.split('\n').filter((line) => SLUGLINE.test(line)).length;
    const scenes = new Set(pkg.shots.map((shot) => shot.sceneNumber).filter((value) => value !== undefined)).size;
    if (sluglines && scenes && sluglines !== scenes) pkg.warnings.push(`The script has ${sluglines} scene headings but the shots cover ${scenes} scenes; scene numbers may not line up.`);
  }
  if (pkg.shots.length && !pkg.references.length) pkg.warnings.push('Shots were found but no bible, so shots are not linked to characters or places.');
  if (!byKind.size) pkg.warnings.push('No project files were recognised.');
  return pkg;
};

// ---------------------------------------------------------------------------
// Preview

export type ProjectPackageSummary = {
  title?: string;
  scriptWords: number;
  characters: number; environments: number; props: number;
  newReferences: number; updatedReferences: number;
  shots: number; scenes: number; narratedShots: number; newShots: number; updatedShots: number;
  chapters: number; sources: number; glossaryTerms: number; extraAssets: number;
  replacesScript: boolean;
  /** Reference images and shot frames that do not exist yet once the package is applied. */
  missingReferenceImages: number; missingShotImages: number;
};

export const summarizeProjectPackage = (pkg: ParsedProjectPackage, state?: ProjectPackageState): ProjectPackageSummary => {
  const existing = state?.references || [];
  const matched = pkg.references.map((reference) => findReference(existing, { name: reference.name, type: reference.type }));
  const existingShots = new Map((state?.shotPrompts || []).map((shot) => [shot.shot, shot]));
  const script = typeof pkg.story.script === 'string' ? pkg.story.script : '';
  return {
    title: typeof pkg.story.title === 'string' ? pkg.story.title : undefined,
    scriptWords: script ? script.trim().split(/\s+/).length : 0,
    characters: pkg.references.filter((reference) => reference.type === 'character').length,
    environments: pkg.references.filter((reference) => reference.type === 'environment').length,
    props: pkg.references.filter((reference) => reference.type === 'prop' || reference.type === 'product').length,
    newReferences: matched.filter((hit) => !hit).length,
    updatedReferences: matched.filter(Boolean).length,
    shots: pkg.shots.length,
    scenes: new Set(pkg.shots.map((shot) => shot.sceneNumber).filter((value) => value !== undefined)).size,
    narratedShots: pkg.shots.filter((shot) => typeof shot.voiceoverText === 'string' && shot.voiceoverText).length,
    newShots: pkg.shots.filter((shot) => !existingShots.has(shot.shot)).length,
    updatedShots: pkg.shots.filter((shot) => existingShots.has(shot.shot)).length,
    chapters: pkg.reels.length,
    sources: pkg.researchSources.length,
    glossaryTerms: Array.isArray(pkg.world.glossary) ? pkg.world.glossary.length : 0,
    extraAssets: pkg.extraAssets.length,
    replacesScript: Boolean(script && state?.storyBible.script?.trim() && state.storyBible.script.trim() !== script),
    missingReferenceImages: pkg.references.filter((reference, index) => !reference.voiceOnly && !matched[index]?.imageUrl).length,
    missingShotImages: pkg.shots.filter((shot) => !existingShots.get(shot.shot)?.imageUrl).length,
  };
};

// ---------------------------------------------------------------------------
// Apply

const DEFAULT_DNA: CreativeDNAProfile = { directorMode: 'documentary', emotionalVector: 'restrained', pacingMode: 'measured', characterEnergy: 'stoic', cameraBehavior: 'locked', editRhythm: 'invisible', lightingIntent: 'natural' };
const EXTRA_ASSET_CATEGORIES: ExtraAsset['category'][] = ['poster', 'thumbnail', 'social_media', 'promo', 'custom'];
const REEL_COLORS = ['#a78bfa', '#f59e0b', '#34d399', '#f472b6', '#60a5fa'];
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export type ApplyPackageOptions = {
  /** Drop shots the package does not list (default: keep them, merge by shot number). */
  replaceShots?: boolean;
  now?: () => number;
};

/**
 * Merge a parsed package into a project. Existing references and shots are matched by name and
 * shot number, so generated images survive a re-import; only fields the package sets change.
 */
export const applyProjectPackage = (state: ProjectPackageState, pkg: ParsedProjectPackage, options: ApplyPackageOptions = {}) => {
  const now = options.now || Date.now;
  let counter = 0;
  const makeId = (prefix: string) => `${prefix}-import-${now()}-${(counter += 1)}`;
  const skipped: string[] = [];
  let storyBible: StoryBible = { ...state.storyBible };

  // Story
  const storyFields = ['title', 'logline', 'script', 'selectedStyle', 'targetAudience', 'productionFormat', 'directorPersona', 'directorPersonaPrompt', 'midjourneyParams'] as const;
  for (const field of storyFields) {
    const value = pkg.story[field];
    if (typeof value === 'string' && value) (storyBible as Record<string, unknown>)[field] = value;
  }
  if (typeof pkg.story.styleWeight === 'number') storyBible.styleWeight = Math.max(0, Math.min(1000, pkg.story.styleWeight));
  const previousScript = state.storyBible.script;
  if (typeof pkg.story.script === 'string' && previousScript?.trim() && previousScript !== pkg.story.script) {
    storyBible.scriptRevisions = [
      ...((state.storyBible.scriptRevisions || []) as ScriptRevision[]),
      { id: makeId('rev'), label: 'Before file import', createdAt: new Date(now()).toISOString(), script: previousScript },
    ].slice(-20);
  }

  // World
  if (Object.keys(pkg.world).length) storyBible.worldbuilding = mergeWorld(storyBible.worldbuilding, pkg.world, makeId);

  // Creative DNA
  if (Object.keys(pkg.creativeDNA).length) {
    try {
      storyBible.creativeDNA = { ...DEFAULT_DNA, ...(storyBible.creativeDNA || {}), ...cleanCreativeDNAFields(pkg.creativeDNA) };
    } catch (error) { skipped.push(`Creative DNA: ${(error as Error).message}`); }
  }

  // Research sources
  if (pkg.researchSources.length) {
    const sources = [...(storyBible.researchSources || [])];
    for (const source of pkg.researchSources) {
      const index = sources.findIndex((entry) => entry.url === source.url);
      if (index >= 0) sources[index] = { ...sources[index], ...drop({ title: source.title, tags: source.tags }) };
      else sources.push({ id: makeId('source'), url: source.url, title: source.title || source.url, tags: source.tags, addedAt: new Date(now()).toISOString() });
    }
    storyBible.researchSources = sources;
  }

  // References
  let references = state.references;
  let shotPrompts = state.shotPrompts;
  let createdReferences = 0;
  let updatedReferences = 0;
  for (const { code: _code, ...input } of pkg.references) {
    try {
      const result = upsertReference(references, input, () => makeId('ref'));
      references = result.references;
      if (result.created) createdReferences += 1; else updatedReferences += 1;
      if (result.reference.type === 'character' && result.reference.voiceOnly) shotPrompts = dropContextOfReference(shotPrompts, result.reference);
    } catch (error) { skipped.push(`${input.name}: ${(error as Error).message}`); }
  }

  // Shots (the voice is linked by reference id in the app)
  let touchedShots = 0;
  if (pkg.shots.length) {
    const inputs = pkg.shots.map(({ voiceCharacterName, ...shot }) => {
      const voice = voiceCharacterName ? findReference(references, { name: voiceCharacterName, type: 'character' }) : undefined;
      return voice ? { ...shot, voiceCharacterId: voice.id } : shot;
    });
    const valid: Array<Record<string, unknown>> = [];
    for (const input of inputs) {
      try { upsertShots([], [input]); valid.push(input); } catch (error) { skipped.push(`Shot ${input.shot}: ${(error as Error).message}`); }
    }
    const result = upsertShots(shotPrompts, valid, options.replaceShots === true);
    shotPrompts = result.shots;
    touchedShots = result.touched.length;
  }

  // Chapters
  let sceneWall = state.sceneWall;
  if (pkg.reels.length) {
    const reels: SceneWallReel[] = [...(sceneWall?.reels || [])];
    for (const reel of pkg.reels) {
      const index = reels.findIndex((entry) => sameName(entry.name, reel.name));
      const sceneRange = { start: reel.sceneStart, end: reel.sceneEnd };
      if (index >= 0) reels[index] = { ...reels[index], sceneRange };
      else reels.push({ id: makeId('reel'), name: reel.name, index: reels.length, sceneRange, color: REEL_COLORS[reels.length % REEL_COLORS.length] });
    }
    sceneWall = { ...(sceneWall || { scenes: [] }), reels } as SceneWallState;
  }

  // Extra deliverables
  if (pkg.extraAssets.length) {
    const assets = [...(storyBible.extraAssets?.assets || [])];
    for (const asset of pkg.extraAssets) {
      const category = asset.category as ExtraAsset['category'];
      if (!EXTRA_ASSET_CATEGORIES.includes(category)) { skipped.push(`Extra "${asset.name}": category "${asset.category}" is not one the app knows.`); continue; }
      // A linked concept is written as a bible code or as a name; the app stores the reference id.
      const linkedConceptIds = asset.linkedConceptNames
        ?.map((key) => pkg.references.find((ref) => ref.code?.toUpperCase() === key.toUpperCase())?.name || key)
        .map((name) => references.find((ref) => sameName(ref.name, name))?.id)
        .filter((id): id is string => Boolean(id));
      const patch = drop({ linkedConceptIds: linkedConceptIds?.length ? linkedConceptIds : undefined, linkedShotNumbers: asset.linkedShotNumbers, linkedScriptExcerpt: asset.linkedScriptExcerpt, aspectRatio: asset.aspectRatio });
      const index = assets.findIndex((entry) => entry.category === category && sameName(entry.name, asset.name));
      if (index >= 0) assets[index] = { ...assets[index], ...patch };
      else assets.push({ id: makeId('asset'), category, name: asset.name, imageUrl: null, createdAt: new Date(now()).toISOString(), ...patch } as unknown as ExtraAsset);
    }
    storyBible.extraAssets = { ...(storyBible.extraAssets || {}), assets };
  }

  return {
    state: { storyBible, references, shotPrompts, sceneWall } as ProjectPackageState,
    report: { createdReferences, updatedReferences, shots: touchedShots, skipped },
  };
};
