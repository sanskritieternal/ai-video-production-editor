// Character voices as a file, to carry them from one project to the next (a series keeps its characters across episodes) or to
// share them. The file holds, for each character with a locked voice, the name and the voice profile: engine, voice, speed,
// pitch, volume, when it was locked, and for a cloned or designed ElevenLabs voice where it came from and the consent that was
// recorded (including the name of the person who agreed). It holds no audio and no keys.
// An imported voice is matched to a character of the project by name; the file cannot make a voice usable where it is not:
// an ElevenLabs voice works only in the account that made it, a Windows voice only where it is installed, a custom-server voice
// only with that server. Pure code (no browser), so it runs under node's test runner.
import { describeProfile, normalizeName, sanitizeProfile, type CharacterVoiceProfile } from './characterVoice.ts';

export const VOICE_EXPORT_FORMAT = 'ai-video-editor-character-voices';
export const VOICE_EXPORT_VERSION = 1;
export const MAX_IMPORT_VOICES = 200;
const MAX_IMPORT_CHARS = 2_000_000;
const MAX_NAME_LENGTH = 80;

export type VoiceExportEntry = { name: string; profile: CharacterVoiceProfile };

export class VoiceImportError extends Error {
  constructor(message: string) { super(message); this.name = 'VoiceImportError'; }
}

/** The file's text for the characters that have a locked voice (the others are left out). */
export const buildVoiceExport = (characters: Array<{ name: string; voiceProfile?: CharacterVoiceProfile }>, now: string = new Date().toISOString()): string => {
  const seen = new Set<string>();
  const voices: VoiceExportEntry[] = [];
  for (const character of characters) {
    const name = String(character.name || '').trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH);
    if (!name || !character.voiceProfile) continue;
    const key = normalizeName(name);
    if (seen.has(key)) continue;
    seen.add(key);
    voices.push({ name, profile: character.voiceProfile });
  }
  return JSON.stringify({
    format: VOICE_EXPORT_FORMAT,
    version: VOICE_EXPORT_VERSION,
    exportedAt: now,
    note: 'Character voices. No audio and no keys are in this file; a reference voice is only the fingerprint of a voice (numbers), never a recording. An ElevenLabs voice works only in the account that made it.',
    voices,
  }, null, 2);
};

export const exportFileName = (now: string = new Date().toISOString()): string => `character-voices-${now.slice(0, 10)}.json`;

export type ParsedVoiceFile = { entries: VoiceExportEntry[]; /** Entries that could not be read, with the reason. */ skipped: string[]; exportedAt?: string };

/** The voices in a file, or a VoiceImportError saying what is wrong with it. An entry that cannot be read is skipped and listed. */
export const parseVoiceExport = (text: string): ParsedVoiceFile => {
  const raw = String(text || '');
  if (raw.length > MAX_IMPORT_CHARS) throw new VoiceImportError('This file is too large to be a character voices file.');
  let json: unknown;
  try { json = JSON.parse(raw.replace(/^﻿/, '')); } catch { throw new VoiceImportError('This is not a character voices file: it is not valid JSON.'); }
  const record = (json && typeof json === 'object' && !Array.isArray(json) ? json : {}) as Record<string, unknown>;
  if (record.format !== VOICE_EXPORT_FORMAT) throw new VoiceImportError('This is not a character voices file from this editor.');
  if (typeof record.version !== 'number' || record.version > VOICE_EXPORT_VERSION) throw new VoiceImportError('This file was made by a newer version of the editor. Update the editor to read it.');
  const list = Array.isArray(record.voices) ? record.voices : [];
  const entries: VoiceExportEntry[] = [];
  const skipped: string[] = [];
  list.slice(0, MAX_IMPORT_VOICES).forEach((item, index) => {
    const entry = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const name = typeof entry.name === 'string' ? entry.name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH) : '';
    const profile = sanitizeProfile(entry.profile);
    if (!name) { skipped.push(`Voice ${index + 1}: it has no name.`); return; }
    if (!profile) { skipped.push(`${name}: its voice could not be read.`); return; }
    entries.push({ name, profile });
  });
  if (list.length > MAX_IMPORT_VOICES) skipped.push(`Only the first ${MAX_IMPORT_VOICES} voices are read; ${list.length - MAX_IMPORT_VOICES} more are left out.`);
  return { entries, skipped, ...(typeof record.exportedAt === 'string' ? { exportedAt: record.exportedAt.slice(0, 40) } : {}) };
};

/** What the file cannot promise about a voice on this computer or in this account. */
export const importNotes = (profile: CharacterVoiceProfile): string[] => {
  const notes: string[] = [];
  if (profile.engine === 'elevenlabs') notes.push('An ElevenLabs voice works only in the account that made it: in another account it is not found.');
  if (profile.engine === 'windows') notes.push('A Windows voice must be installed on this computer too.');
  if (profile.engine === 'custom') notes.push('This voice is on a custom voice server: the same server must be set up here.');
  if (profile.clone?.requiresVerification) notes.push('ElevenLabs wanted this cloned voice verified before it can speak.');
  return notes;
};

export type CharacterForImport = { id: string; name: string; type?: string; voiceProfile?: CharacterVoiceProfile };

export type ImportRow = {
  entry: VoiceExportEntry;
  /** The character of this project with the same name (letters, case and punctuation ignored), or null. */
  matchId: string | null;
  /** Several characters have this name, so none is chosen for the user. */
  ambiguous: boolean;
  /** The voice the matched character has now, which the import replaces. */
  replaces: string | null;
  notes: string[];
};

/** Which character each voice goes to: the one with the same name. Nothing is guessed from part of a name. */
export const planVoiceImport = (entries: VoiceExportEntry[], characters: CharacterForImport[]): ImportRow[] => {
  const people = characters.filter((character) => !character.type || character.type === 'character');
  return entries.map((entry) => {
    const wanted = normalizeName(entry.name);
    const same = people.filter((character) => normalizeName(character.name) === wanted);
    const only = same.length === 1 ? same[0] : null;
    return {
      entry, matchId: only ? only.id : null, ambiguous: same.length > 1,
      replaces: only?.voiceProfile ? describeProfile(only.voiceProfile) : null,
      notes: importNotes(entry.profile),
    };
  });
};

export type ImportAssignment = { characterId: string; profile: CharacterVoiceProfile; name: string };

/**
 * What to apply: the voices whose row has a character chosen (`choices[index]`, the row's own match by default; null or "" skips it).
 * Two voices for one character are a conflict: nothing is applied for them and their rows are listed.
 */
export const resolveVoiceImport = (rows: ImportRow[], choices: Record<number, string | null | undefined> = {}): { assignments: ImportAssignment[]; conflicts: number[] } => {
  const chosen = rows.map((row, index) => (Object.prototype.hasOwnProperty.call(choices, index) ? choices[index] || null : row.matchId));
  const counts = new Map<string, number>();
  chosen.forEach((id) => { if (id) counts.set(id, (counts.get(id) ?? 0) + 1); });
  const conflicts: number[] = [];
  const assignments: ImportAssignment[] = [];
  rows.forEach((row, index) => {
    const id = chosen[index];
    if (!id) return;
    if ((counts.get(id) ?? 0) > 1) { conflicts.push(index); return; }
    assignments.push({ characterId: id, profile: row.entry.profile, name: row.entry.name });
  });
  return { assignments, conflicts };
};
