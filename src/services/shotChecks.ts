// Rules that turn measurements into plain flags on a shot: loud peaks, sound where none was
// planned, extra or missing words on a card, a character who looks the wrong age. Pure functions;
// the measuring (ffmpeg, a vision model) happens elsewhere.

export type ShotFlag = { code: string; message: string };

export type AudioStats = { hasAudio: boolean; meanDb: number | null; maxDb: number | null };

/**
 * A peak at or above this level has no headroom and may clip. It was -0.5 dB, and a normal clip from a video model peaks at -1
 * to 0 dB, so 16 of the 38 clips of one film were flagged (Agni live test); at -0.1 dB only the clips that really reach 0 dB are.
 * The export's "Limit peaks" is on by default and keeps a clip that is close to 0 dB from clipping.
 */
export const CLIP_PEAK_DB = -0.1;
/** A mean level above this on a clip with nothing to say is more than room tone. */
export const UNPLANNED_SOUND_MEAN_DB = -28;

export const audioFlags = (stats: AudioStats, context: { hasNarration: boolean; audioRemoved?: boolean }): ShotFlag[] => {
  const flags: ShotFlag[] = [];
  if (!stats.hasAudio) return flags;
  if (stats.maxDb !== null && stats.maxDb >= CLIP_PEAK_DB) flags.push({ code: 'audio-peak', message: `The sound peaks at ${stats.maxDb.toFixed(1)} dB and may clip. Turn on "Limit peaks" when exporting.` });
  if (!context.hasNarration && !context.audioRemoved && stats.meanDb !== null && stats.meanDb > UNPLANNED_SOUND_MEAN_DB) {
    flags.push({ code: 'audio-unplanned', message: `This clip has no narration but carries sound (average ${stats.meanDb.toFixed(1)} dB). Use "Remove sound from this clip" if it should be silent.` });
  }
  return flags;
};

const words = (text: string) => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, ' ').split(/\s+/).filter(Boolean);

/** The numerals of a clock face or dial, Roman or Arabic: they belong to the object, they are not lettering the model added. */
const CLOCK_NUMERALS = new Set(['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']);

/**
 * Three or more different clock numerals read together are a clock face (the vision model read "xii, i, ii ... xi" off the clock
 * in the Juno film and the check called it text that should not be there; tracker APP-110). One numeral alone stays: "I" is a word.
 */
export const withoutClockNumerals = (tokens: string[]): string[] => {
  const distinct = new Set(tokens.filter((token) => CLOCK_NUMERALS.has(token)));
  return distinct.size >= 3 ? tokens.filter((token) => !CLOCK_NUMERALS.has(token)) : tokens;
};

const readWords = (found: string[]) => withoutClockNumerals(found.flatMap((line) => words(line)));

/**
 * Compares the words a card should show with the words read from the frame. Missing words mean the
 * card is wrong or incomplete; extra words mean the model added text of its own.
 */
export const textFlags = (expected: string, found: string[]): ShotFlag[] => {
  const want = words(expected);
  const have = readWords(found);
  const flags: ShotFlag[] = [];
  const haveSet = new Set(have);
  const wantSet = new Set(want);
  const missing = want.filter((word) => !haveSet.has(word));
  const extra = have.filter((word) => !wantSet.has(word));
  if (missing.length) flags.push({ code: 'text-missing', message: `The card should read "${expected}" but these words were not found: ${[...new Set(missing)].join(', ')}.` });
  if (extra.length) flags.push({ code: 'text-extra', message: `Extra text in the frame that is not in the script: ${[...new Set(extra)].join(', ')}.` });
  return flags;
};

/** Flags text in a frame that should have none (no card, no sign). */
export const unexpectedTextFlags = (found: string[]): ShotFlag[] => {
  const have = readWords(found);
  return have.length ? [{ code: 'text-unexpected', message: `Text appears in a frame that should have none: ${[...new Set(have)].join(', ')}.` }] : [];
};

/** The stated age against the age the vision model sees; a gap of more than 12 years is flagged. */
export const ageFlags = (statedAge: number | undefined, seenAge: number | null | undefined, name: string): ShotFlag[] => {
  if (!statedAge || !seenAge || !Number.isFinite(seenAge)) return [];
  const gap = seenAge - statedAge;
  if (Math.abs(gap) <= 12) return [];
  return [{ code: 'age', message: `${name} is set to ${statedAge} but looks about ${Math.round(seenAge)} in this frame.` }];
};

export type ShotQa = { at: string; flags: ShotFlag[]; checked: Array<'audio' | 'text' | 'age'> };

/** After a clip's sound is removed the sound flags no longer apply. */
export const clearAudioFlags = (qa: ShotQa | undefined): ShotQa | undefined => (qa ? { ...qa, flags: qa.flags.filter((flag) => !flag.code.startsWith('audio')) } : qa);

export const mergeQa = (previous: ShotQa | undefined, flags: ShotFlag[], checked: ShotQa['checked'], at: string): ShotQa => {
  const kept = (previous?.flags || []).filter((flag) => !checked.some((kind) => flag.code.startsWith(kind === 'audio' ? 'audio' : kind === 'text' ? 'text' : 'age')));
  return { at, flags: [...kept, ...flags], checked: Array.from(new Set([...(previous?.checked || []), ...checked])) };
};

/** What the vision model is asked about a frame, as strict JSON. */
export const VISION_QUESTION = 'Look at this film frame. Return only JSON like {"text":["every separate piece of readable text in the frame, exactly as written"],"personAge":null or the apparent age in years of the main visible person}. Use an empty list when there is no text and null when no person is visible.';

export const parseVisionAnswer = (raw: string): { text: string[]; personAge: number | null } | null => {
  const match = /\{[\s\S]*\}/.exec(String(raw || ''));
  if (!match) return null;
  try {
    const data = JSON.parse(match[0]) as { text?: unknown; personAge?: unknown };
    const text = Array.isArray(data.text) ? data.text.filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0) : [];
    const age = typeof data.personAge === 'number' && Number.isFinite(data.personAge) ? data.personAge : null;
    return { text, personAge: age };
  } catch { return null; }
};
