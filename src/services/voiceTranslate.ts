// Translate then speak (see future-improve/voice-repos-research.md D2 and D3, and multi-language-voice-proposal.md stage 3):
// the script is translated by the text provider chosen in Settings, line by line, and comes back as a script again.
// - Speaker names, [pause …], [interrupt] and [[shown|spoken]] are carried over untouched: the model only sees the words.
// - A line of "Name: words" keeps its name, so a character's locked voice still finds it.
// - "Match the time" tells the model how long each line takes to say, so the translation does not run long.
// - After speaking, the measured length of each line is compared with the original (fitVerdict): the exact answer, because
//   a table of speaking speeds per language would only be a guess.
// The model call is passed in (`ask`), so this runs under node's test runner.
import { directiveSpans } from './voiceScript.ts';
import { speakerPrefix } from './voiceSpeakers.ts';
import { isCommentLine } from './voiceComment.ts';

export type Language = {
  code: string;
  name: string;
  native: string;
  /** Unicode scripts the language is written in. */
  scripts: string[];
};

export const LANGUAGES: Language[] = [
  { code: 'en', name: 'English', native: 'English', scripts: ['Latin'] },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', scripts: ['Devanagari'] },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', scripts: ['Gujarati'] },
  { code: 'mr', name: 'Marathi', native: 'मराठी', scripts: ['Devanagari'] },
  { code: 'bn', name: 'Bengali', native: 'বাংলা', scripts: ['Bengali'] },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்', scripts: ['Tamil'] },
  { code: 'te', name: 'Telugu', native: 'తెలుగు', scripts: ['Telugu'] },
  { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', scripts: ['Kannada'] },
  { code: 'ml', name: 'Malayalam', native: 'മലയാളം', scripts: ['Malayalam'] },
  { code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', scripts: ['Gurmukhi'] },
  { code: 'ur', name: 'Urdu', native: 'اردو', scripts: ['Arabic'] },
  { code: 'de', name: 'German', native: 'Deutsch', scripts: ['Latin'] },
  { code: 'fr', name: 'French', native: 'Français', scripts: ['Latin'] },
  { code: 'es', name: 'Spanish', native: 'Español', scripts: ['Latin'] },
  { code: 'pt', name: 'Portuguese', native: 'Português', scripts: ['Latin'] },
  { code: 'it', name: 'Italian', native: 'Italiano', scripts: ['Latin'] },
  { code: 'nl', name: 'Dutch', native: 'Nederlands', scripts: ['Latin'] },
  { code: 'tr', name: 'Turkish', native: 'Türkçe', scripts: ['Latin'] },
  { code: 'id', name: 'Indonesian', native: 'Bahasa Indonesia', scripts: ['Latin'] },
  { code: 'ru', name: 'Russian', native: 'Русский', scripts: ['Cyrillic'] },
  { code: 'ar', name: 'Arabic', native: 'العربية', scripts: ['Arabic'] },
  { code: 'ja', name: 'Japanese', native: '日本語', scripts: ['Hiragana', 'Katakana', 'Han'] },
  { code: 'zh', name: 'Chinese', native: '中文', scripts: ['Han'] },
  { code: 'ko', name: 'Korean', native: '한국어', scripts: ['Hangul'] },
];

export const findLanguage = (code: string | null | undefined): Language | undefined => {
  const base = String(code || '').toLowerCase().split(/[-_]/)[0];
  return LANGUAGES.find((language) => language.code === base);
};

// --- Scripts and voices -------------------------------------------------------------------------------------

const SCRIPT_TEST: Record<string, RegExp> = {
  Latin: /\p{Script=Latin}/u, Devanagari: /\p{Script=Devanagari}/u, Gujarati: /\p{Script=Gujarati}/u, Bengali: /\p{Script=Bengali}/u,
  Tamil: /\p{Script=Tamil}/u, Telugu: /\p{Script=Telugu}/u, Kannada: /\p{Script=Kannada}/u, Malayalam: /\p{Script=Malayalam}/u,
  Gurmukhi: /\p{Script=Gurmukhi}/u, Arabic: /\p{Script=Arabic}/u, Cyrillic: /\p{Script=Cyrillic}/u, Han: /\p{Script=Han}/u,
  Hiragana: /\p{Script=Hiragana}/u, Katakana: /\p{Script=Katakana}/u, Hangul: /\p{Script=Hangul}/u,
};

/** Letters (with their vowel signs) in the text, and how many of them are in each script. */
export const scriptCounts = (text: string): { letters: number; byScript: Record<string, number> } => {
  const byScript: Record<string, number> = {};
  let letters = 0;
  for (const char of String(text || '')) {
    if (!/[\p{L}\p{M}]/u.test(char)) continue;
    letters += 1;
    for (const [name, test] of Object.entries(SCRIPT_TEST)) {
      if (test.test(char)) { byScript[name] = (byScript[name] || 0) + 1; break; }
    }
  }
  return { letters, byScript };
};

/** The script most of the text is written in, or null for text with fewer than 8 letters. */
export const dominantScript = (text: string): { script: string; share: number } | null => {
  const { letters, byScript } = scriptCounts(text);
  if (letters < 8) return null;
  const best = Object.entries(byScript).sort((a, b) => b[1] - a[1])[0];
  return best ? { script: best[0], share: best[1] / letters } : null;
};

/** "hi" for "hi-IN-SwaraNeural" (Edge and Azure names). Empty for any other kind of voice name. */
export const voiceLanguageCode = (voice: string): string => (String(voice || '').match(/^([a-z]{2,3})-[A-Za-z0-9]+-/)?.[1] || '').toLowerCase();

const voiceShortName = (voice: string) => voice.split('-').slice(2).join(' ').replace(/Neural$/, '').replace(/Multilingual/, ' Multilingual').trim() || voice;

/**
 * A warning when a voice speaks a language whose letters are not what the text is written in (Devanagari text with an English
 * voice), or null. Multilingual voices, voices of other engines and short texts are never warned about.
 */
export const voiceLanguageNote = (text: string, voice: string): string | null => {
  const language = findLanguage(voiceLanguageCode(voice));
  if (!language || /Multilingual/i.test(voice)) return null;
  const { letters, byScript } = scriptCounts(text);
  if (letters < 8) return null;
  const inLanguage = language.scripts.reduce((sum, script) => sum + (byScript[script] || 0), 0);
  if (inLanguage / letters >= 0.3) return null;
  const dominant = dominantScript(text);
  if (!dominant) return null;
  const spoken = LANGUAGES.filter((entry) => entry.scripts.includes(dominant.script)).map((entry) => entry.name);
  return `${voiceShortName(voice)} speaks ${language.name}, but the text is mostly in ${dominant.script} letters${spoken.length ? ` (${spoken.slice(0, 3).join(', ')}…)` : ''}. Choose a voice for that language.`;
};

export type VoiceChoice = { name: string; locale: string; gender?: string };

/** The voice to offer for a language: a non-multilingual voice of that language, the same gender as `preferGender` when there is one. */
export const suggestVoiceFor = (code: string, voices: VoiceChoice[], preferGender?: string): VoiceChoice | undefined => {
  const language = findLanguage(code);
  if (!language) return undefined;
  const ofLanguage = voices.filter((voice) => voice.locale.toLowerCase().split('-')[0] === language.code);
  const plain = ofLanguage.filter((voice) => !/Multilingual/i.test(voice.name));
  const pool = plain.length ? plain : ofLanguage;
  const gender = String(preferGender || '').toLowerCase();
  return (gender && pool.find((voice) => String(voice.gender || '').toLowerCase() === gender)) || pool[0];
};

// --- Carrying the directives through a translation ---------------------------------------------------------------

export type ProtectedLine = {
  raw: string;
  speaker: string | null;
  /** The mood written after the name ("Ravi (angry):"); it is kept as it is, not translated. */
  mood?: string;
  /** Directives at the very start and the very end of the words: they are put back there, not sent. */
  lead: string;
  tail: string;
  /** The words, with <t1/>, <t2/>… where a directive sits in the middle of them. */
  body: string;
  /** markers[0] is what <t1/> stands for. */
  markers: string[];
  hasSpeech: boolean;
};

const MARKER = /<\s*t(\d+)\s*\/?\s*>/g;

export const protectLine = (raw: string): ProtectedLine => {
  // A comment line (starting with //) is a note for the writer: it is kept as it is and never sent to the model.
  if (isCommentLine(raw)) return { raw, speaker: null, lead: '', tail: '', body: String(raw || '').trim(), markers: [], hasSpeech: false };
  const prefix = speakerPrefix(raw);
  const speaker = prefix ? prefix.speaker : null;
  const rest = (prefix ? prefix.rest : String(raw || '')).trim();
  const spans = directiveSpans(rest);
  let from = 0;
  let to = rest.length;
  const leadParts: string[] = [];
  const tailParts: string[] = [];
  let first = 0;
  let last = spans.length;
  while (first < last && rest.slice(from, spans[first].start).trim() === '') { leadParts.push(spans[first].text); from = spans[first].end; first += 1; }
  while (last > first && rest.slice(spans[last - 1].end, to).trim() === '') { tailParts.unshift(spans[last - 1].text); to = spans[last - 1].start; last -= 1; }
  const middle = spans.slice(first, last);
  const markers: string[] = [];
  let body = '';
  let at = from;
  for (const span of middle) {
    body += rest.slice(at, span.start);
    markers.push(span.text);
    body += `<t${markers.length}/>`;
    at = span.end;
  }
  body += rest.slice(at, to);
  const words = body.replace(MARKER, ' ');
  return { raw, speaker, ...(prefix?.mood ? { mood: prefix.mood } : {}), lead: leadParts.join(' '), tail: tailParts.join(' '), body: body.trim(), markers, hasSpeech: /[\p{L}\p{N}]/u.test(words) };
};

/** The line again with the translated words: the name, the directives at the start and end, and the ones in the middle where the model left their markers. */
export const restoreLine = (line: ProtectedLine, translated: string): { text: string; notes: string[] } => {
  const notes: string[] = [];
  const used = new Set<number>();
  let body = String(translated || '').replace(MARKER, (_all, id: string) => {
    const n = Number(id);
    if (!n || n > line.markers.length || used.has(n)) { notes.push('A stray marker in the translation was removed.'); return ''; }
    used.add(n);
    return line.markers[n - 1];
  });
  line.markers.forEach((marker, index) => {
    if (used.has(index + 1)) return;
    body = `${body.trimEnd()} ${marker}`;
    notes.push(`${marker} was moved to the end of the line: the translation did not keep its place.`);
  });
  body = body.replace(/[ \t]{2,}/g, ' ').trim();
  const text = [line.speaker ? `${line.speaker}${line.mood ? ` (${line.mood})` : ''}:` : '', line.lead, body, line.tail].filter(Boolean).join(' ');
  return { text, notes };
};

// --- The request to the model ------------------------------------------------------------------------------------

export type GlossaryEntry = { source: string; target: string };

/** Lines like "Ekadashi = एकादशी" are glossary entries (always translated that way); other lines are names to keep. */
export const parseKeepList = (value: string): { keep: string[]; glossary: GlossaryEntry[] } => {
  const keep: string[] = [];
  const glossary: GlossaryEntry[] = [];
  for (const row of String(value || '').split(/\r\n?|\n|;/)) {
    const line = row.trim();
    if (!line) continue;
    const at = line.indexOf('=');
    if (at > 0) {
      const source = line.slice(0, at).trim();
      const target = line.slice(at + 1).trim();
      if (source && target) glossary.push({ source, target });
    } else if (at < 0) {
      keep.push(line);
    }
  }
  return { keep: [...new Set(keep)], glossary };
};

export type PromptLine = { id: number; speaker: string | null; text: string; seconds?: number };

export type PromptOptions = {
  target: Language;
  source?: Language | null;
  mode: 'same' | 'fit';
  keep: string[];
  glossary: GlossaryEntry[];
};

export const buildTranslationPrompt = (lines: PromptLine[], options: PromptOptions): string => {
  const { target } = options;
  const from = options.source ? options.source.name : 'the original language';
  const rules = [
    `You translate a voice-over script from ${from} into ${target.name} (${target.native}). The translation is spoken aloud by a voice, not read.`,
    'Translate the meaning and the tone, in natural spoken language with short sentences. Do not explain, add stage directions, or leave anything out.',
    `Write ${target.name} in its own script (${target.scripts[0]}), not in romanised letters.`,
    'Each line has a "speaker" (empty if none): where the language marks the speaker\'s gender in verbs or adjectives, use the form that fits that speaker, judged from the name. Never translate or return the speaker.',
    'Keep markers such as <t1/> exactly as they are, once each, at the matching place in the sentence. Do not add markers.',
    'Numbers and units: write them the way a spoken line in the target language would.',
  ];
  if (options.mode === 'fit') {
    rules.push('Each line has "seconds": how long the original takes to say. Make the translation take about as long to say aloud, never longer; shorter is fine. If it would run long, drop filler words and repetition before changing the meaning.');
  }
  if (options.keep.length) rules.push(`These are names, not words: do not translate them, only write them in the target script the way ${target.name} speakers say them: ${options.keep.join(', ')}.`);
  if (options.glossary.length) rules.push(`Always translate these terms this way: ${options.glossary.map((entry) => `${entry.source} = ${entry.target}`).join('; ')}.`);
  rules.push('Answer with JSON only, no other text: {"lines":[{"id":1,"text":"…"}]} with exactly one entry for every input line, the same ids, in the same order.');
  return `${rules.map((rule) => `- ${rule}`).join('\n')}\n\nInput:\n${JSON.stringify({ lines })}`;
};

/** What a reply held: the translated text by line id, and the ids that did not come back. */
export const parseTranslationReply = (reply: string, ids: number[]): { byId: Map<number, string>; missing: number[] } => {
  const byId = new Map<number, string>();
  const text = String(reply || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  let parsed: unknown;
  const tryParse = (value: string) => { try { return JSON.parse(value); } catch { return undefined; } };
  parsed = tryParse(text);
  if (parsed === undefined) {
    const object = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
    const array = text.slice(text.indexOf('['), text.lastIndexOf(']') + 1);
    parsed = (object.length > 1 ? tryParse(object) : undefined) ?? (array.length > 1 ? tryParse(array) : undefined);
  }
  const list: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object'
      ? ((parsed as Record<string, unknown>).lines ?? (parsed as Record<string, unknown>).translations ?? (parsed as Record<string, unknown>).translation ?? []) as unknown[]
      : [];
  const arrayOfText = Array.isArray(list) ? list : [];
  arrayOfText.forEach((entry, position) => {
    if (typeof entry === 'string') {
      if (arrayOfText.length === ids.length) byId.set(ids[position], entry);
      return;
    }
    if (!entry || typeof entry !== 'object') return;
    const record = entry as Record<string, unknown>;
    const id = Number(record.id);
    const value = typeof record.text === 'string' ? record.text : typeof record.translation === 'string' ? record.translation : undefined;
    if (ids.includes(id) && typeof value === 'string' && value.trim()) byId.set(id, value);
  });
  return { byId, missing: ids.filter((id) => !byId.has(id)) };
};

// --- Translating a whole script ------------------------------------------------------------------------------------

export type TranslatedLine = {
  /** The line as it was in the script, and as it is after translating (the same when nothing was translated). */
  raw: string;
  translated: string;
  speaker: string | null;
  /** False for blank lines, lines that are only a name or only directives, and lines the model did not answer for. */
  wasTranslated: boolean;
  notes: string[];
  /** How long the original takes to say: measured when known, else estimated from the words. */
  sourceSeconds?: number;
  sourceMeasured?: boolean;
};

export type TranslateOptions = {
  target: Language;
  source?: Language | null;
  mode: 'same' | 'fit';
  keep?: string[];
  glossary?: GlossaryEntry[];
  /** The measured length of the original line, if it has been spoken. */
  secondsFor?: (raw: string) => number | undefined;
  /** One call to the text provider: the prompt in, the reply text out. */
  ask: (prompt: string) => Promise<string>;
  /**
   * Replies kept from earlier (voiceAnswers.ts): a prompt with a kept reply that still answers every line of its batch is not asked again, and a
   * reply is kept only when it did answer every line (a reply that left lines out is not worth keeping).
   */
  answers?: { get: (prompt: string) => Promise<string | undefined>; set: (prompt: string, reply: string) => unknown };
  /** Ask the provider again even where a reply was kept, and keep the new reply in its place. */
  fresh?: boolean;
  batchLines?: number;
  isCancelled?: () => boolean;
  onProgress?: (done: number, total: number) => void;
};

export type TranslationResult = {
  lines: TranslatedLine[]; text: string; translatedCount: number; unanswered: number;
  /** How many of the provider's replies came from the kept ones instead of a new call. */
  reused?: number;
};

const estimateSeconds = (body: string) => Math.max(0.5, Math.round((body.replace(MARKER, ' ').split(/\s+/).filter(Boolean).length / 2.5) * 10) / 10);

/** Translates a script line by line and returns it as a script again, blank lines and all. */
export const translateScript = async (script: string, options: TranslateOptions): Promise<TranslationResult> => {
  const rawLines = String(script || '').split(/\r\n?|\n/);
  const protectedLines = rawLines.map((raw) => (raw.trim() ? protectLine(raw) : null));
  const result: TranslatedLine[] = rawLines.map((raw, index) => ({ raw, translated: raw, speaker: protectedLines[index]?.speaker ?? null, wasTranslated: false, notes: [] }));
  const todo: Array<{ id: number; index: number; line: ProtectedLine; seconds: number; measured: boolean }> = [];
  protectedLines.forEach((line, index) => {
    if (!line || !line.hasSpeech) return;
    const measured = options.secondsFor?.(line.raw);
    const seconds = measured && measured > 0 ? Math.round(measured * 10) / 10 : estimateSeconds(line.body);
    todo.push({ id: todo.length + 1, index, line, seconds, measured: Boolean(measured && measured > 0) });
    result[index].sourceSeconds = seconds;
    result[index].sourceMeasured = Boolean(measured && measured > 0);
  });
  const promptOptions: PromptOptions = { target: options.target, source: options.source, mode: options.mode, keep: options.keep || [], glossary: options.glossary || [] };
  const toPrompt = (entry: (typeof todo)[number]): PromptLine => ({ id: entry.id, speaker: entry.line.speaker, text: entry.line.body, ...(options.mode === 'fit' ? { seconds: entry.seconds } : {}) });
  const limit = Math.max(1, options.batchLines ?? 25);
  const batches: Array<typeof todo> = [];
  for (let at = 0; at < todo.length; at += limit) batches.push(todo.slice(at, at + limit));
  let done = 0;
  let unanswered = 0;
  let reused = 0;
  /** The answers for these lines: from a kept reply that answers all of them, else from the provider (and kept when it answered all of them). */
  const answersFor = async (prompt: string, ids: number[]): Promise<Map<number, string>> => {
    if (options.answers && !options.fresh) {
      // A keeper that fails, even before it answers, is a keeper that kept nothing.
      const kept = await Promise.resolve().then(() => options.answers!.get(prompt)).catch(() => undefined);
      if (typeof kept === 'string') {
        const parsed = parseTranslationReply(kept, ids).byId;
        if (ids.every((id) => parsed.has(id))) { reused += 1; return parsed; }
      }
    }
    const reply = await options.ask(prompt);
    const parsed = parseTranslationReply(reply, ids).byId;
    if (options.answers && ids.every((id) => parsed.has(id))) {
      try { void Promise.resolve(options.answers.set(prompt, reply)).catch(() => undefined); } catch { /* the translation is used either way */ }
    }
    return parsed;
  };
  for (const batch of batches) {
    if (options.isCancelled?.()) break;
    const ids = batch.map((entry) => entry.id);
    let answers = await answersFor(buildTranslationPrompt(batch.map(toPrompt), promptOptions), ids);
    const missing = ids.filter((id) => !answers.has(id));
    if (missing.length && !options.isCancelled?.()) {
      // One more try for the lines the model left out.
      const again = await answersFor(buildTranslationPrompt(batch.filter((entry) => missing.includes(entry.id)).map(toPrompt), promptOptions), missing);
      answers = new Map([...answers, ...again]);
    }
    for (const entry of batch) {
      const answer = answers.get(entry.id);
      const target = result[entry.index];
      if (answer === undefined) { unanswered += 1; target.notes.push('The model gave no translation for this line, so it is left as it was.'); continue; }
      const restored = restoreLine(entry.line, answer);
      target.translated = restored.text;
      target.wasTranslated = true;
      target.notes.push(...restored.notes);
      for (const term of options.glossary || []) {
        if (entry.line.body.toLowerCase().includes(term.source.toLowerCase()) && !restored.text.includes(term.target)) target.notes.push(`"${term.source}" was not translated as "${term.target}".`);
      }
    }
    done += batch.length;
    options.onProgress?.(done, todo.length);
  }
  return { lines: result, text: result.map((line) => line.translated).join('\n'), translatedCount: result.filter((line) => line.wasTranslated).length, unanswered, ...(options.answers ? { reused } : {}) };
};

// --- A shorter line ----------------------------------------------------------------------------------------------------

export const buildShortenPrompt = (args: { line: ProtectedLine; target: Language; seconds: number; currentSeconds: number }): string => [
  `Shorten this ${args.target.name} voice-over line so it takes about ${Math.round(args.seconds * 10) / 10} seconds to say aloud (now about ${Math.round(args.currentSeconds * 10) / 10} seconds).`,
  `Keep the meaning and the tone, drop filler and repetition first, and keep markers such as <t1/> exactly where they are. Speaker: ${args.line.speaker || 'none'}.`,
  'Answer with the shortened line only, in the same language and script, with no quotes and no explanation.',
  '',
  args.line.body,
].join('\n');

export const parseShortenReply = (reply: string): string => String(reply || '').trim().replace(/^```[a-z]*\s*/i, '').replace(/\s*```$/i, '').replace(/^["“'‘]+|["”'’]+$/g, '').trim();

/** Asks the model for a shorter version of one script line; the name and the directives at its ends stay. */
export const shortenLine = async (raw: string, options: { target: Language; seconds: number; currentSeconds: number; ask: (prompt: string) => Promise<string> }): Promise<{ text: string; notes: string[] }> => {
  const line = protectLine(raw);
  if (!line.hasSpeech) return { text: raw, notes: [] };
  const shorter = parseShortenReply(await options.ask(buildShortenPrompt({ line, target: options.target, seconds: options.seconds, currentSeconds: options.currentSeconds })));
  if (!shorter) return { text: raw, notes: ['The model gave no shorter line.'] };
  return restoreLine(line, shorter);
};

// --- Does the translation fit? ---------------------------------------------------------------------------------------------

export type FitVerdict = { level: 'fits' | 'tight' | 'long' | 'short'; ratio: number; label: string };

const round1 = (value: number) => Math.round(value * 10) / 10;

/** The measured length of a spoken translation against the original: fits up to 5% longer, tight up to 20%, longer than that will not fit. */
export const fitVerdict = (sourceSeconds: number, translatedSeconds: number): FitVerdict => {
  const ratio = sourceSeconds > 0 ? translatedSeconds / sourceSeconds : 1;
  const percent = Math.round((ratio - 1) * 100);
  if (ratio > 1.2) return { level: 'long', ratio, label: `Won't fit: +${round1(translatedSeconds - sourceSeconds)} s (${translatedSeconds.toFixed(1)} s for ${sourceSeconds.toFixed(1)} s)` };
  if (ratio > 1.05) return { level: 'tight', ratio, label: `Tight: +${percent}% (${translatedSeconds.toFixed(1)} s for ${sourceSeconds.toFixed(1)} s)` };
  if (ratio < 0.6) return { level: 'short', ratio, label: `Much shorter: ${translatedSeconds.toFixed(1)} s for ${sourceSeconds.toFixed(1)} s` };
  return { level: 'fits', ratio, label: `Fits: ${translatedSeconds.toFixed(1)} s for ${sourceSeconds.toFixed(1)} s` };
};
