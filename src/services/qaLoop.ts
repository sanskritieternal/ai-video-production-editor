// The generate, inspect, regenerate loop with a ceiling (audit D-036, D-041).
//
// One take is made, inspected for specific defects, and made again with the defects written into the prompt, until the take passes, the number of
// passes is used up, the spending limit says no, or the person stops it. The best take (fewest, least serious defects) is kept, so a worse
// retry never replaces a better one. The providers are passed in, so tests run the loop with fakes and nothing is spent.
import { checkSpend, recordSpend, type SpendDecision } from './spendGuard.ts';

export type QaDefect = { code: string; message: string; severity: 'high' | 'medium' | 'low'; shot?: number; referenceId?: string };

export type QaLoopOptions<T> = {
  /** Makes one take from the prompt. May cost money. */
  generate: (prompt: string, pass: number) => Promise<T>;
  /** Looks at a take and lists what is wrong with it; empty means it passes. */
  inspect: (take: T, pass: number) => Promise<QaDefect[]>;
  prompt: string;
  /** Passes in all, the first included. Clamped to 1..5. */
  maxPasses: number;
  /** Provider name for the spending limit's price lookup. */
  provider?: string;
  /** Asked before each pass, like the batches do. Defaults to the app's spending limit. */
  spendCheck?: (startedInRun: number) => SpendDecision;
  /** Called for each pass that was allowed to start. Defaults to counting it against the spending limit. */
  onPassStarted?: () => void;
  signal?: AbortSignal;
};

export type QaLoopStop = 'passed' | 'max-passes' | 'spend-limit' | 'stopped' | 'error';

export type QaLoopResult<T> = {
  best: T | null;
  bestDefects: QaDefect[];
  passes: number;
  stop: QaLoopStop;
  /** Why the loop ended, in a sentence. */
  reason: string;
  history: Array<{ pass: number; defects: QaDefect[]; chosen: boolean }>;
};

const WEIGHT: Record<QaDefect['severity'], number> = { high: 10, medium: 3, low: 1 };
export const defectScore = (defects: QaDefect[]): number => defects.reduce((sum, defect) => sum + WEIGHT[defect.severity], 0);

/** The prompt of the next pass: the original plus one sentence per defect (at most four, the worst first), once each. */
export const promptWithDefects = (prompt: string, defects: QaDefect[]): string => {
  const lines = [...defects].sort((a, b) => WEIGHT[b.severity] - WEIGHT[a.severity]).slice(0, 4).map((defect) => defect.message.replace(/\s+/g, ' ').trim());
  const unique = lines.filter((line, index) => line && lines.indexOf(line) === index && !prompt.includes(line));
  return unique.length ? `${prompt.trim()}\nFix these problems from the last take: ${unique.join(' ')}` : prompt;
};

export const runQaLoop = async <T>(options: QaLoopOptions<T>): Promise<QaLoopResult<T>> => {
  const maxPasses = Math.max(1, Math.min(5, Math.floor(options.maxPasses) || 1));
  const spendCheck = options.spendCheck ?? ((started: number) => checkSpend({ runItems: started, provider: options.provider }));
  const onStart = options.onPassStarted ?? (() => recordSpend({ provider: options.provider }));
  const history: QaLoopResult<T>['history'] = [];
  let best: T | null = null;
  let bestDefects: QaDefect[] = [];
  let bestScore = Infinity;
  let prompt = options.prompt;
  let started = 0;
  const finish = (stop: QaLoopStop, reason: string): QaLoopResult<T> => ({ best, bestDefects, passes: started, stop, reason, history });
  for (let pass = 1; pass <= maxPasses; pass += 1) {
    if (options.signal?.aborted) return finish('stopped', 'Stopped by you.');
    const gate = spendCheck(started);
    if (!gate.ok) return finish('spend-limit', gate.reason || 'The spending limit was reached.');
    started += 1;
    onStart();
    let take: T;
    let defects: QaDefect[];
    try {
      take = await options.generate(prompt, pass);
      defects = await options.inspect(take, pass);
    } catch (error) {
      return finish('error', error instanceof Error ? error.message : String(error));
    }
    const score = defectScore(defects);
    const chosen = score < bestScore;
    if (chosen) { best = take; bestDefects = defects; bestScore = score; }
    history.push({ pass, defects, chosen });
    if (defects.length === 0) return finish('passed', `Pass ${pass} has no defects.`);
    prompt = promptWithDefects(options.prompt, defects);
  }
  return finish('max-passes', `Still ${bestDefects.length} defect${bestDefects.length === 1 ? '' : 's'} after ${started} pass${started === 1 ? '' : 'es'}; the best take was kept.`);
};
