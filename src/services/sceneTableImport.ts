// Scenes from a file that already has them (audit C-018): a spreadsheet (CSV) or JSON list of scenes or shots, including the file Script flow itself
// exports, and a Fountain screenplay read by its parts (scene headings, who speaks, what they say, what happens). The result is the scene list of
// Script flow, so a breakdown made elsewhere does not have to be typed again. Pure functions (node's test runner runs them); nothing here opens a file.

import type { ScenePiece } from './scriptFlow.ts';

export type ImportedScene = ScenePiece & { prompt?: string };

export type SceneTableResult = {
  scenes: ImportedScene[];
  /** The column or key names that were read, as the file wrote them, by what they became. */
  read: Record<string, string>;
  /** Column or key names the file has that nothing was done with (a duration, a camera note, ...). */
  unused: string[];
};

// ---- a table: CSV or JSON ------------------------------------------------------------------------------------------------------

/** Rows of cells. Handles quotes, a doubled quote inside quotes, a line break inside quotes, a BOM and a comma, semicolon or tab between cells. */
export const parseCsv = (input: string): string[][] => {
  const text = input.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const firstLine = text.split('\n', 1)[0] ?? '';
  const counts = [',', ';', '\t'].map((delimiter) => ({ delimiter, count: firstLine.split(delimiter).length - 1 }));
  const delimiter = counts.sort((a, b) => b.count - a.count)[0].count > 0 ? counts[0].delimiter : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') { cell += '"'; index += 1; } else quoted = false;
      } else cell += char;
    } else if (char === '"' && cell === '') quoted = true;
    else if (char === delimiter) { row.push(cell); cell = ''; }
    else if (char === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += char;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((cells) => cells.some((value) => value.trim() !== ''));
};

type Field = 'text' | 'slugline' | 'speaker' | 'mood' | 'prompt';
const ALIASES: Record<Field, string[]> = {
  text: ['narration', 'text', 'description', 'action', 'dialogue', 'dialog', 'line', 'voiceover', 'voice over', 'voiceovertext', 'script', 'content', 'scene text', 'shot description'],
  slugline: ['slugline', 'scene heading', 'heading', 'location', 'setting', 'scene name', 'scene title'],
  speaker: ['speaker', 'character', 'who', 'voice', 'name'],
  mood: ['mood', 'emotion', 'delivery', 'tone'],
  prompt: ['prompt', 'image prompt', 'video prompt', 'visual', 'visual prompt', 'shot prompt', 'picture prompt'],
};
const NUMBERING = new Set(['scene', 'shot', 'no', 'number', '#', 'id', 'scene number', 'shot number', 'shot no']);

const normKey = (key: string): string => key.toLowerCase().replace(/[_\-./]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Which field a column or key is about, or null. The first alias in the list's order wins when two columns could be the same field. */
const mapKeys = (keys: string[]): { map: Map<string, Field>; unused: string[] } => {
  const map = new Map<string, Field>();
  const taken = new Set<Field>();
  for (const field of Object.keys(ALIASES) as Field[]) {
    for (const alias of ALIASES[field]) {
      const key = keys.find((candidate) => normKey(candidate) === alias && !map.has(candidate));
      if (key && !taken.has(field)) { map.set(key, field); taken.add(field); break; }
    }
  }
  const unused = keys.filter((key) => !map.has(key) && !NUMBERING.has(normKey(key)) && key.trim() !== '');
  return { map, unused };
};

const scenesFromObjects = (objects: Array<Record<string, unknown>>): SceneTableResult => {
  const keys = [...new Set(objects.flatMap((object) => Object.keys(object)))];
  const { map, unused } = mapKeys(keys);
  const read: Record<string, string> = {};
  for (const [key, field] of map) read[key] = field;
  const scenes: ImportedScene[] = [];
  for (const object of objects) {
    const piece: ImportedScene = { text: '' };
    for (const [key, field] of map) {
      const value = object[key];
      const text = typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';
      if (!text) continue;
      if (field === 'text') piece.text = text.replace(/\s*\n\s*/g, ' ');
      else if (field === 'prompt') piece.prompt = text;
      else piece[field] = text;
    }
    // A row with a prompt but no narration still is a scene (a shot list has descriptions, not lines).
    if (!piece.text && piece.prompt) piece.text = piece.prompt;
    if (piece.text) scenes.push(piece);
  }
  return { scenes, read, unused };
};

/** Scenes from a CSV file: the first row names the columns. Throws a plain message when no column holds the text of a scene. */
export const scenesFromCsv = (text: string): SceneTableResult => {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error('The file needs a first row that names the columns and at least one row of scenes.');
  const header = rows[0].map((cell) => cell.trim());
  const objects = rows.slice(1).map((cells) => Object.fromEntries(header.map((name, index) => [name, cells[index] ?? ''])));
  const result = scenesFromObjects(objects);
  if (!Object.values(result.read).includes('text') && !Object.values(result.read).includes('prompt')) {
    throw new Error(`No column holds the scene text. Name one of them narration, text, description or dialogue (the file has: ${header.filter(Boolean).join(', ')}).`);
  }
  if (!result.scenes.length) throw new Error('No row of the file has any text.');
  return result;
};

/** Scenes from a JSON file: a list of objects, or an object with a "scenes" or "shots" list. */
export const scenesFromJson = (text: string): SceneTableResult => {
  let data: unknown;
  try { data = JSON.parse(text.replace(/^﻿/, '')); } catch { throw new Error('The file is not valid JSON.'); }
  const list = Array.isArray(data) ? data : data && typeof data === 'object' ? ((data as Record<string, unknown>).scenes ?? (data as Record<string, unknown>).shots) : null;
  if (!Array.isArray(list)) throw new Error('The JSON must be a list of scenes, or an object with a "scenes" or "shots" list.');
  const objects = list.filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry));
  const result = scenesFromObjects(objects);
  if (!result.scenes.length) throw new Error('No scene in the file has any text (looked for narration, text, description, dialogue or prompt).');
  return result;
};

// ---- Fountain ------------------------------------------------------------------------------------------------------------------

const HEADING = /^(?:\.(?!\.)|(?:INT|EXT|EST|INT\.?\/EXT|EXT\.?\/INT|I\/E)[. ])/i;
const TITLE_KEY = /^(?:title|credit|author|authors|source|draft date|date|contact|copyright|notes|revision)\s*:/i;
const hasLower = (text: string): boolean => /\p{Ll}/u.test(text);
const hasLetter = (text: string): boolean => /\p{L}/u.test(text);

/** True when the text reads like Fountain: a scene heading on a line of its own, or a character cue with a line under it. */
export const looksLikeFountain = (text: string): boolean => {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  let headings = 0;
  let cues = 0;
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const blankBefore = index === 0 || !lines[index - 1].trim();
    if (blankBefore && HEADING.test(trimmed)) headings += 1;
    else if (blankBefore && lines[index + 1]?.trim() && hasLetter(trimmed) && !hasLower(trimmed) && trimmed.length < 40 && !/TO:$/.test(trimmed)) cues += 1;
  });
  return headings >= 1 && (headings + cues >= 2);
};

/** Scenes from a Fountain screenplay: each action paragraph is a scene with no speaker, each spoken speech a scene with the speaker and, when given, the parenthetical as its mood. */
export const scenesFromFountain = (input: string): ImportedScene[] => {
  const text = input.replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\[\[[\s\S]*?\]\]/g, '');
  const blocks = text.split(/\n[ \t]*\n/).map((block) => block.split('\n').map((line) => line.replace(/\s+$/, '')).filter((line, index, all) => line.trim() || all.length === 1));
  // A title page: the first block, made of "Key: value" lines.
  if (blocks.length && blocks[0].length && TITLE_KEY.test(blocks[0][0].trim())) blocks.shift();
  const out: ImportedScene[] = [];
  let slugline: string | undefined;
  for (const block of blocks) {
    const lines = block.map((line) => line.trim()).filter(Boolean);
    if (!lines.length) continue;
    const first = lines[0];
    if (/^={3,}$/.test(first) || first.startsWith('#') || first.startsWith('=')) continue;
    if (HEADING.test(first)) {
      slugline = first.replace(/^\./, '').replace(/\s*#[^#]+#\s*$/, '').trim().toUpperCase();
      // A heading with its action under it in the same block.
      const rest = lines.slice(1).join(' ').trim();
      if (rest) out.push({ text: rest, ...(slugline ? { slugline } : {}) });
      continue;
    }
    if (/^>.*[^<]$/.test(first) || /TO:$/.test(first) && !hasLower(first)) continue;
    const forcedCue = first.startsWith('@');
    const cueText = first.replace(/^@/, '').replace(/\s*\^$/, '');
    const isCue = lines.length > 1 && (forcedCue || (hasLetter(cueText) && !hasLower(cueText.replace(/\([^)]*\)/g, '')) && !first.startsWith('!')));
    if (isCue) {
      const speaker = cueText.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
      let mood: string | undefined;
      const spoken: string[] = [];
      for (const line of lines.slice(1)) {
        if (/^\(.*\)$/.test(line)) { if (!mood) mood = line.slice(1, -1).trim() || undefined; continue; }
        spoken.push(line.replace(/^~/, ''));
      }
      const words = spoken.join(' ').replace(/\s+/g, ' ').trim();
      if (words && speaker) out.push({ text: words, speaker, ...(mood ? { mood } : {}), ...(slugline ? { slugline } : {}) });
      continue;
    }
    const action = lines.join(' ').replace(/^!/, '').replace(/^>\s*(.*?)\s*<$/, '$1').replace(/\s+/g, ' ').trim();
    if (action) out.push({ text: action, ...(slugline ? { slugline } : {}) });
  }
  return out;
};
