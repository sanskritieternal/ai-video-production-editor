// Several speakers in one script: "Narrator: …", "Ravi: …" or "राधा: …" at the start of a line, also written
// "[Ravi]: …", "**Ravi:** …", "- Ravi: …" and with a mood, "Ravi (angry): …" or "Ravi [angry]: …".
// Pure logic for the Voice page: split the script into lines with their speaker, list the speakers,
// and give each speaker a default voice (first speaker: the main voice; the others alternate
// female/male voices of the same language where the voice list has them).
import { voiceLanguage } from './voiceFallback.ts';
import { isCommentLine } from './voiceComment.ts';

export type ScriptLine = {
  /** Speaker name as written, or null for lines before the first speaker. */
  speaker: string | null;
  /** What is spoken; the speaker name is not part of it. */
  text: string;
  /** How the line is said, from "Ravi (angry): …": kept for the pictures and never spoken. */
  mood?: string;
};

export type VoiceOption = { id: string; label?: string; locale?: string; gender?: string };

// A name of 1–3 words (letters with their combining marks, digits, ' . -), then a colon. The first character must be a letter,
// so times ("10:30") are not names. Around it: a list dash ("- Ravi:"), bold ("**Ravi:**"), brackets ("[Ravi]:") and a mood in
// round or square brackets ("Ravi (angry):"). A bracket that is not closed right after the name ("[emotion: sad] …") is a directive.
const NAME = String.raw`[\p{L}][\p{L}\p{M}\p{N}'’._-]*(?:[ \t]+[\p{L}\p{M}\p{N}'’._-]+){0,2}`;
const MOOD = String.raw`[\p{L}\p{M}][\p{L}\p{M} ,'’-]{0,23}`;
const SPEAKER_PREFIX = new RegExp(
  String.raw`^\s*(?:[-*•][ \t]+)?(?:\*\*|__)?(?:\[(${NAME})\]|(${NAME}))(?:[ \t]*(?:\((${MOOD})\)|\[(${MOOD})\]))?(?:\*\*|__)?[ \t]*[:：](?:\*\*|__)?(.*)$`,
  'u',
);
const MAX_NAME_LENGTH = 40;

/** The speaker name (and mood, when written) at the start of a line, or null. URLs ("https://…") are not speakers. */
export const speakerPrefix = (line: string): { speaker: string; rest: string; mood?: string } | null => {
  const match = SPEAKER_PREFIX.exec(line);
  if (!match) return null;
  const speaker = (match[1] || match[2] || '').trim();
  const mood = (match[3] || match[4] || '').trim();
  const rest = match[5];
  if (!speaker || speaker.length > MAX_NAME_LENGTH || rest.startsWith('//')) return null;
  return { speaker, rest: rest.trim(), ...(mood ? { mood } : {}) };
};

/**
 * A speaker line cut in two exactly as it is written: `head` is everything up to and including the colon ("- **Ravi (angry):**"), `rest` what
 * is said (as written, spaces and all). Null for a line that has no speaker name. Nothing is lost: head + rest is the line.
 */
export const splitSpeakerPrefix = (line: string): { head: string; rest: string; speaker: string; mood?: string } | null => {
  const text = String(line ?? '');
  const match = SPEAKER_PREFIX.exec(text);
  const prefix = speakerPrefix(text);
  if (!match || !prefix) return null;
  const rest = match[5];
  return { head: text.slice(0, text.length - rest.length), rest, speaker: prefix.speaker, ...(prefix.mood ? { mood: prefix.mood } : {}) };
};

/** True when at least one line starts with a speaker name. */
export const hasSpeakerLines = (text: string) => String(text || '').split(/\r\n?|\n/).some((line) => speakerPrefix(line) !== null);

/**
 * One entry per non-empty line, in order. A line without a name continues the previous speaker (and its mood);
 * a name with nothing after it ("Ravi:") applies to the lines that follow.
 */
export const parseSpeakerLines = (text: string): ScriptLine[] => {
  const lines: ScriptLine[] = [];
  let current: string | null = null;
  let mood: string | undefined;
  for (const raw of String(text || '').split(/\r\n?|\n/)) {
    // A comment line (starting with //) is a note for the writer: it is nobody's line.
    if (isCommentLine(raw)) continue;
    const prefix = speakerPrefix(raw);
    if (prefix) {
      current = prefix.speaker;
      mood = prefix.mood;
      if (prefix.rest) lines.push({ speaker: current, text: prefix.rest, ...(mood ? { mood } : {}) });
      continue;
    }
    const clean = raw.trim();
    if (clean) lines.push({ speaker: current, text: clean, ...(current && mood ? { mood } : {}) });
  }
  return lines;
};

/**
 * The text of a speaker line as the voice is given it: a mood written after the name ("Ravi (angry): …") travels as a [mood: …] tag, like any
 * other directive, so it reaches every voice call, take and memory key. Without a mood the text is returned as it is.
 */
export const lineWithMood = (line: { text: string; mood?: string }): string => (line.mood ? `[mood: ${line.mood}] ${line.text}` : line.text);

/** Speakers in order of first appearance (names compared exactly as written). */
export const listSpeakers = (lines: ScriptLine[]): string[] => [...new Set(lines.map((line) => line.speaker).filter((name): name is string => Boolean(name)))];

export type SpeakerGroup = { speaker: string | null; lines: number; words: number };

/** How many lines and words each speaker has, in order of first appearance (lines before any name come first, as null). */
export const groupBySpeaker = (lines: ScriptLine[]): SpeakerGroup[] => {
  const groups = new Map<string | null, SpeakerGroup>();
  for (const line of lines) {
    const group = groups.get(line.speaker) || { speaker: line.speaker, lines: 0, words: 0 };
    group.lines += 1;
    group.words += line.text.split(/\s+/).filter(Boolean).length;
    groups.set(line.speaker, group);
  }
  return [...groups.values()];
};

const baseLanguage = (option: VoiceOption | undefined, id: string) =>
  ((option?.locale ? option.locale.split('-')[0] : voiceLanguage(id)) || '').toLowerCase();
const normalGender = (gender?: string) => {
  const value = String(gender || '').toLowerCase();
  return value === 'female' ? 'Female' : value === 'male' ? 'Male' : '';
};

/**
 * A voice for every speaker. Valid saved choices are kept; the first speaker otherwise gets the main voice,
 * the others the next unused voice of the main voice's language, alternating the opposite and the same
 * gender (same locale preferred). With no such voice left (or no list at all) a speaker shares the main voice.
 */
export const assignSpeakerVoices = (
  speakers: string[],
  mainVoice: string,
  options: VoiceOption[],
  chosen: Record<string, string> = {},
): Record<string, string> => {
  const known = new Set(options.map((option) => option.id));
  const valid = (id: string | undefined): id is string => Boolean(id) && (!options.length || known.has(id!));
  const main = options.find((option) => option.id === mainVoice);
  const language = baseLanguage(main, mainVoice);
  const mainGender = normalGender(main?.gender);
  const opposite = mainGender === 'Female' ? 'Male' : mainGender === 'Male' ? 'Female' : '';
  const result: Record<string, string> = {};
  const used = new Set<string>();
  for (const speaker of speakers) {
    if (valid(chosen[speaker])) { result[speaker] = chosen[speaker]; used.add(chosen[speaker]); }
  }
  const sameLanguage = (option: VoiceOption) => !language || !option.locale && !voiceLanguage(option.id) || baseLanguage(option, option.id) === language;
  speakers.forEach((speaker, index) => {
    if (result[speaker]) return;
    if (index === 0 || !options.length) { result[speaker] = mainVoice; used.add(mainVoice); return; }
    const want = index % 2 === 1 ? opposite : mainGender;
    const pool = options.filter((option) => option.id !== mainVoice && !used.has(option.id) && sameLanguage(option));
    const sameLocale = (option: VoiceOption) => Boolean(main?.locale) && option.locale === main!.locale;
    const pick = (want && pool.find((option) => sameLocale(option) && normalGender(option.gender) === want))
      || (want && pool.find((option) => normalGender(option.gender) === want))
      || pool.find(sameLocale)
      || pool[0];
    result[speaker] = pick ? pick.id : mainVoice;
    used.add(result[speaker]);
  });
  return result;
};

/**
 * Speaker voices in the backup when the free Edge voices fail, so every speaker keeps a distinct voice:
 * - Azure has the same voice names, so each speaker keeps exactly the voice chosen for Edge.
 * - Gemini, Windows and the local voices: the first speaker gets the backup voice set for the language (`firstVoice`); the
 *   others get a different Gemini voice, or a different installed Windows or local voice of that language
 *   (alternating female/male), from `candidates` while there are unused ones.
 * - ElevenLabs and MiniMax: there is no voice list to choose from, so every speaker uses the backup voice.
 */
export const assignBackupSpeakerVoices = (
  engine: string,
  speakers: string[],
  primaryVoices: Record<string, string>,
  firstVoice: string,
  candidates: VoiceOption[],
): Record<string, string> => {
  if (engine === 'azure') return { ...primaryVoices };
  if (engine !== 'gemini' && engine !== 'windows' && engine !== 'local') return Object.fromEntries(speakers.map((speaker) => [speaker, firstVoice]));
  return assignSpeakerVoices(speakers, firstVoice, candidates);
};

/** Settings key for a line: its speaker's voice, or the main voice for lines before any name. */
export const voiceForLine = (line: ScriptLine, voices: Record<string, string>, mainVoice: string) =>
  (line.speaker && voices[line.speaker]) || mainVoice;

const FOUNTAIN_CUE = /^[A-Z][A-Z0-9 .'’\-]{0,38}(\s*\((?:V\.O\.|O\.S\.|O\.C\.|CONT'D)\))?\^?$/;
const FOUNTAIN_SCENE = /^(INT|EXT|EST|INT\.?\/EXT|I\/E)[. ]/i;

const titleCase = (name: string) => name.toLowerCase().replace(/(^|[\s'’\-])([a-z])/g, (_all, lead: string, letter: string) => lead + letter.toUpperCase());

/** Fountain screenplay text to `Name: line` lines: only dialogue is kept, cues become speaker names. */
export const fountainToSpeakerLines = (text: string): string => {
  const lines = String(text || '').split(/\r\n?|\n/);
  const out: string[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    const before = i === 0 ? '' : lines[i - 1].trim();
    const after = lines[i + 1]?.trim() || '';
    if (!line || before || !after || FOUNTAIN_SCENE.test(line) || /TO:$/.test(line) || !FOUNTAIN_CUE.test(line)) continue;
    const name = titleCase(line.replace(/\s*\([^)]*\)/, '').replace(/\^$/, '').trim());
    const spoken: string[] = [];
    for (i += 1; i < lines.length && lines[i].trim(); i += 1) {
      const dialogue = lines[i].trim();
      if (!/^\(.*\)$/.test(dialogue)) spoken.push(dialogue);
    }
    i -= 1;
    if (spoken.length) out.push(`${name}: ${spoken.join(' ')}`);
  }
  return out.join('\n');
};

/** Text for the Voice box from a loaded script file: plain text as it is, a screenplay as speaker lines. */
export const scriptFileToText = (fileName: string, content: string): string => {
  const clean = String(content || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n').trim();
  if (/\.fountain$/i.test(fileName) || (!hasSpeakerLines(clean) && /^(INT|EXT)[. ]/im.test(clean))) {
    const converted = fountainToSpeakerLines(clean);
    if (converted) return converted;
  }
  return clean;
};
