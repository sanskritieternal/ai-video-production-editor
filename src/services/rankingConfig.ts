/**
 * The ranking weights and thresholds the person can change (APP-502). They live in localStorage under their own key,
 * apply to every project, and are read each time a shot is ranked. Anything missing or out of range falls back to the
 * default or is clamped, so a bad stored value never blocks a batch.
 */
import { DEFAULT_RANKING_CONFIG, type RankingConfig } from './referenceRanking.ts';

export const RANKING_CONFIG_KEY = 'reference-ranking-config';

export const RANKING_CONFIG_LIMITS = {
  weight: { min: 0, max: 3, step: 0.1 },
  minScore: { min: 0, max: 100, step: 1 },
  maxResults: { min: 1, max: 8, step: 1 },
  candidateLimit: { min: 5, max: 60, step: 1 },
} as const;

const number = (value: unknown, fallback: number, min: number, max: number, whole = false): number => {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.max(min, Math.min(max, n));
  return whole ? Math.round(clamped) : Math.round(clamped * 100) / 100;
};

/** Turn anything (a stored value, a form field) into a valid config. */
export const normalizeRankingConfig = (raw: unknown): RankingConfig => {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof RankingConfig, unknown>> & { weights?: Partial<Record<keyof RankingConfig['weights'], unknown>> };
  const weights = input.weights && typeof input.weights === 'object' ? input.weights : {};
  const { weight, minScore, maxResults, candidateLimit } = RANKING_CONFIG_LIMITS;
  const defaults = DEFAULT_RANKING_CONFIG;
  return {
    weights: {
      model: number(weights.model, defaults.weights.model, weight.min, weight.max),
      approval: number(weights.approval, defaults.weights.approval, weight.min, weight.max),
      priority: number(weights.priority, defaults.weights.priority, weight.min, weight.max),
    },
    minScore: number(input.minScore, defaults.minScore, minScore.min, minScore.max, true),
    maxResults: number(input.maxResults, defaults.maxResults, maxResults.min, maxResults.max, true),
    candidateLimit: number(input.candidateLimit, defaults.candidateLimit, candidateLimit.min, candidateLimit.max, true),
  };
};

export const readRankingConfig = (): RankingConfig => {
  if (typeof localStorage === 'undefined') return DEFAULT_RANKING_CONFIG;
  try {
    const raw = localStorage.getItem(RANKING_CONFIG_KEY);
    return raw ? normalizeRankingConfig(JSON.parse(raw)) : DEFAULT_RANKING_CONFIG;
  } catch {
    return DEFAULT_RANKING_CONFIG;
  }
};

/** Save a config (normalized first) and return what was saved. */
export const writeRankingConfig = (config: unknown): RankingConfig => {
  const clean = normalizeRankingConfig(config);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(RANKING_CONFIG_KEY, JSON.stringify(clean));
    } catch {
      // Storage full or blocked: the values still apply for this session through the component state.
    }
  }
  return clean;
};

export const resetRankingConfig = (): RankingConfig => {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(RANKING_CONFIG_KEY);
    } catch {
      // Nothing to clean up.
    }
  }
  return DEFAULT_RANKING_CONFIG;
};
