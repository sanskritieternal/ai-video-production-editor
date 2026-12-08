/**
 * Hybrid vision review, stage 1a (APP-502, future-improvements/53): a vision-capable model looks at a finished
 * clip's sampled frames next to the shot's reference images and judges them. Pure logic lives here: the request
 * and answer types, the verdict rules, frame sampling and the fallback order. The HTTP side is in
 * visionReviewProviders.ts. Gemini embedding similarity stays as the secondary check and the fallback.
 */

export const VISION_CRITERIA = [
  'identity',
  'face',
  'clothing',
  'environment',
  'composition',
  'art-style',
  'camera-angle',
  'continuity',
  'reference-adherence',
] as const;

export type VisionCriterion = (typeof VISION_CRITERIA)[number];
export type VisionVerdict = 'PASS' | 'DRIFT' | 'NEEDS_REVIEW';
export type VisionProviderId = 'gemini' | 'openai' | 'anthropic' | 'moonshot' | 'deepseek';

export type VisionImage = { mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; base64: string };

export type VisionReference = VisionImage & { name: string };

export type VisionFrame = VisionImage & { timestampSec: number };

export type VisionReviewRequest = {
  shotDescription: string;
  references: VisionReference[];
  frames: VisionFrame[];
  criteria?: readonly VisionCriterion[];
};

export type VisionReviewThresholds = {
  /** A criterion scoring below this (with enough confidence) is DRIFT. */
  driftBelow: number;
  /** Every criterion must reach this for PASS. */
  passAt: number;
  /** Below this confidence a criterion cannot decide the verdict on its own. */
  minConfidence: number;
};

export const DEFAULT_VISION_THRESHOLDS: VisionReviewThresholds = { driftBelow: 60, passAt: 80, minConfidence: 0.5 };

export type CriterionJudgement = {
  criterion: VisionCriterion;
  score: number;
  confidence: number;
  frameTimestamps: number[];
  explanation: string;
};

export type VisionModelAnswer = {
  criteria: CriterionJudgement[];
  correction: string;
};

export type VisionReviewResult = {
  verdict: VisionVerdict;
  source: 'vision' | 'embedding-fallback';
  provider?: VisionProviderId;
  model?: string;
  criteria: CriterionJudgement[];
  correction: string;
  /** Why the vision answer was not used, when source is the fallback. Never contains a key. */
  fallbackReason?: string;
};

/** Parse the model's JSON answer. Throws on anything that does not match the contract, so the caller can fall back. */
export const parseVisionAnswer = (raw: string, wanted: readonly VisionCriterion[] = VISION_CRITERIA): VisionModelAnswer => {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let data: unknown;
  try {
    data = JSON.parse(trimmed);
  } catch {
    throw new Error('The vision model did not return JSON.');
  }
  const record = data as { criteria?: unknown; correction?: unknown };
  if (!record || !Array.isArray(record.criteria)) throw new Error('The vision model answer has no criteria list.');
  const criteria: CriterionJudgement[] = record.criteria.map((item: any) => {
    const score = Number(item?.score);
    const confidence = Number(item?.confidence);
    if (!VISION_CRITERIA.includes(item?.criterion)) throw new Error(`Unknown criterion: ${String(item?.criterion)}.`);
    if (!Number.isFinite(score) || score < 0 || score > 100) throw new Error(`Score out of range for ${item.criterion}.`);
    if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) throw new Error(`Confidence out of range for ${item.criterion}.`);
    return {
      criterion: item.criterion as VisionCriterion,
      score,
      confidence,
      frameTimestamps: Array.isArray(item.frameTimestamps) ? item.frameTimestamps.map(Number).filter(Number.isFinite) : [],
      explanation: String(item.explanation ?? '').slice(0, 400),
    };
  });
  const missing = wanted.filter((criterion) => !criteria.some((entry) => entry.criterion === criterion));
  if (missing.length) throw new Error(`The vision model left out: ${missing.join(', ')}.`);
  return { criteria, correction: typeof record.correction === 'string' ? record.correction.slice(0, 600) : '' };
};

/** The verdict rules. DRIFT if any confident criterion is below driftBelow; PASS only if all reach passAt with confidence; else NEEDS_REVIEW. */
export const decideVisionVerdict = (
  criteria: readonly CriterionJudgement[],
  thresholds: VisionReviewThresholds = DEFAULT_VISION_THRESHOLDS,
): VisionVerdict => {
  if (criteria.length === 0) return 'NEEDS_REVIEW';
  if (criteria.some((entry) => entry.confidence >= thresholds.minConfidence && entry.score < thresholds.driftBelow)) return 'DRIFT';
  const allConfident = criteria.every((entry) => entry.confidence >= thresholds.minConfidence);
  const allPass = criteria.every((entry) => entry.score >= thresholds.passAt);
  return allConfident && allPass ? 'PASS' : 'NEEDS_REVIEW';
};

/** Evenly spaced frame times across the clip, the first and last frame excluded because they are often black or a cut. */
export const sampleFrameTimes = (durationSec: number, maxFrames = 4): number[] => {
  if (!Number.isFinite(durationSec) || durationSec <= 0 || maxFrames < 1) return [];
  const count = Math.min(maxFrames, Math.max(1, Math.floor(durationSec)));
  return Array.from({ length: count }, (_, index) => Number((((index + 1) * durationSec) / (count + 1)).toFixed(2)));
};

export type VisionReviewRunOptions = {
  provider: VisionProviderId;
  model: string;
  /** Called only with the provider's own key; never echoed into a result. */
  reviewWith: (provider: VisionProviderId, model: string, request: VisionReviewRequest) => Promise<string>;
  /** The Gemini embedding check, run when the vision review cannot give an answer. */
  /** Called with the reason when the vision review gave no answer. */
  embeddingFallback: (reason: string) => Promise<{ verdict: VisionVerdict; criteria: CriterionJudgement[] }>;
  thresholds?: VisionReviewThresholds;
};

/** Run one vision review. Any failure (network, provider error, bad answer) falls back to the embedding check and says why. */
export const runVisionReview = async (request: VisionReviewRequest, options: VisionReviewRunOptions): Promise<VisionReviewResult> => {
  const wanted = request.criteria?.length ? request.criteria : VISION_CRITERIA;
  try {
    if (request.frames.length === 0) throw new Error('No frames were sampled from the clip.');
    const raw = await options.reviewWith(options.provider, options.model, { ...request, criteria: wanted });
    const answer = parseVisionAnswer(raw, wanted);
    return {
      verdict: decideVisionVerdict(answer.criteria, options.thresholds),
      source: 'vision',
      provider: options.provider,
      model: options.model,
      criteria: answer.criteria,
      correction: answer.correction,
    };
  } catch (error) {
    const fallbackReason = error instanceof Error ? error.message.slice(0, 200) : 'The vision review failed.';
    const fallback = await options.embeddingFallback(fallbackReason);
    return { verdict: fallback.verdict, source: 'embedding-fallback', criteria: fallback.criteria, correction: '', fallbackReason };
  }
};
