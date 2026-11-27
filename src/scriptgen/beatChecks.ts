import type { Beat } from './types.ts';

/** The live checks shown under a structure's beats (the rules the checker applies to a run's shot shares). */
export const checkBeats = (beats: Beat[]): Array<{ ok: boolean; text: string }> => {
  const min = beats.reduce((sum, beat) => sum + beat.shareMin, 0);
  const max = beats.reduce((sum, beat) => sum + beat.shareMax, 0);
  const growers = beats.filter((beat) => beat.chapters === '1+').length;
  return [
    { ok: beats.length > 0, text: beats.length ? `${beats.length} beats = at least ${beats.length} chapters` : 'No beats yet' },
    { ok: min <= 100 && max >= 100, text: `Shares can add to 100% (minimums ${min}%, maximums ${max}%)` },
    { ok: growers <= 1, text: growers <= 1 ? 'At most one beat grows with the film (1+)' : `${growers} beats are marked 1+ (at most one is allowed)` },
    { ok: beats.every((beat) => beat.shareMin <= beat.shareMax), text: 'Each beat has its minimum at or below its maximum' },
  ];
};

/** The look line of a style with a variation's words added, as it would go into the brief. */
export const combineLookLine = (line: string, variationWords: string): string => {
  const base = line.trim().replace(/[,.\s]+$/, '');
  const extra = variationWords.trim();
  return extra ? `${base}, ${extra}` : base;
};
