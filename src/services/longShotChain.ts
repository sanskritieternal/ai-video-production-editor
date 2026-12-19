// A shot longer than the video model's longest clip, filmed as chained clips and joined into one (plan 100, APP-960).
// Each clip after the first starts from the last frame of the one before, so the picture carries on; the joined clip is cut to the length
// that was asked for. Pure code, so it runs under node's test runner. The filming itself is in useShotVideoGeneration.ts.

export type DurationConfig = { supported: boolean; options: readonly number[]; fallback: number };

export const MAX_CHAINED_CLIPS = 12;

export type LongShotPlan = {
  /** The length of each clip, in play order (each one is a length the model offers). */
  segments: number[];
  /** The length of the joined clip: what was asked for. The clips together may be a little longer; the join cuts them. */
  total: number;
};

/** The seconds a script plans in a shot's header ("001 / S01-01 | 8s | WS"), or undefined (APP-945). */
export const plannedHeaderSeconds = (description: string | undefined | null): number | undefined => {
  const found = /\|\s*(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?\s*(?:\||$)/im.exec(String(description || '').split(/\r?\n/)[0] || '');
  const value = found ? Number(found[1]) : NaN;
  return Number.isFinite(value) && value > 0 && value <= 120 ? value : undefined;
};

/** The length the shot is wanted at: its own Length, else the seconds its script header plans, else the Seconds setting. */
export const wantedSeconds = (shot: { clipSeconds?: number; description?: string } | null | undefined, projectSeconds: number): number => {
  const own = shot?.clipSeconds;
  const planned = typeof own === 'number' && own > 0 ? own : plannedHeaderSeconds(shot?.description);
  return Math.max(1, Math.round(planned ?? (Number(projectSeconds) || 5)));
};

/**
 * The clips that make `wanted` seconds from the lengths the model offers: the fewest clips whose lengths add up to at least `wanted`
 * with the least left over (so 10 s on a model with 4, 6 and 8 is 6 + 4, not 8 + 4 cut). Null when the model has one fixed length,
 * when the wanted length fits in one clip, or when it would take more than MAX_CHAINED_CLIPS.
 */
export const planLongShot = (config: DurationConfig, wanted: number): LongShotPlan | null => {
  const options = [...new Set(config.options.filter((value) => Number.isFinite(value) && value > 0).map((value) => Math.round(value)))].sort((a, b) => b - a);
  if (!config.supported || options.length === 0) return null;
  const longest = options[0];
  const total = Math.max(1, Math.round(wanted));
  if (total <= longest) return null;
  const limit = total + longest;
  // best[t]: the fewest clips (as a list) that add up to exactly t seconds.
  const best: Array<number[] | null> = Array.from({ length: limit + 1 }, () => null);
  best[0] = [];
  for (let seconds = 1; seconds <= limit; seconds += 1) {
    for (const option of options) {
      const before = best[seconds - option];
      if (seconds - option < 0 || !before) continue;
      if (!best[seconds] || before.length + 1 < best[seconds]!.length) best[seconds] = [...before, option];
    }
  }
  for (let seconds = total; seconds <= limit; seconds += 1) {
    const found = best[seconds];
    if (!found) continue;
    if (found.length > MAX_CHAINED_CLIPS) return null;
    return { segments: [...found].sort((a, b) => b - a), total };
  }
  return null;
};

export const describePlan = (plan: LongShotPlan): string => {
  const sum = plan.segments.reduce((a, b) => a + b, 0);
  return `${plan.segments.length} chained clips (${plan.segments.join(' + ')} s) joined${sum > plan.total ? ` and cut to ${plan.total} s` : ` into ${plan.total} s`}`;
};
