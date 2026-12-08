/**
 * Filming review of a finished clip by its own frames (APP-502 stage 1d). The chosen vision model looks at frames
 * sampled from the saved clip, next to the shot's reference pictures, and the answer is turned into the verdict
 * shape the Filming page already uses. A repeat review of the same frames is reused from history. Nothing here
 * reads the keys itself: the caller passes them in.
 */
import { VISION_CRITERIA, DEFAULT_VISION_THRESHOLDS, runVisionReview, type CriterionJudgement, type VisionProviderId, type VisionReference, type VisionReviewResult } from './visionReview.ts';
import { sendVisionReview, type VisionTransport } from './visionReviewProviders.ts';
import { extractClipFrames, type ExtractFramesFn } from './visionReviewFrames.ts';
import { createVisionReviewHistory, fingerprint, resultFromHistory, visionReviewCacheKey, type VisionHistoryEntry, type VisionReviewHistory } from './visionReviewHistory.ts';
import type { VisualContinuityVerdict } from '../utils/visualContinuity.ts';

export type FilmedClipReviewInput = {
  /** Absolute path to the saved clip file. */
  filePath: string;
  /** Length used to space the sampled frames. The app does not store the real length, so the caller passes a safe value. */
  durationSec: number;
  shotDescription: string;
  references: VisionReference[];
  provider: VisionProviderId;
  model: string;
  maxFrames?: number;
};

export type FilmedClipReviewDeps = {
  extractFrames: ExtractFramesFn;
  transport: VisionTransport;
  /** The key for one provider, read by the caller from its own storage. Empty string when none is set. */
  readKey: (provider: VisionProviderId) => string;
  history: VisionReviewHistory;
};

export type FilmedClipReviewOutcome = {
  verdict: VisualContinuityVerdict;
  source: VisionReviewResult['source'];
  cached: boolean;
  provider: VisionProviderId;
  model: string;
  /** Frames that could not be read; the review still ran on the others. */
  framesFailed: number;
};

/** Map a vision answer to the verdict shape the Filming page already shows (score, status, issues, prompt fix). */
export const verdictFromVisionResult = (result: Pick<VisionReviewResult, 'verdict' | 'criteria' | 'correction'>): VisualContinuityVerdict => {
  const criteria = result.criteria;
  const score = criteria.length ? Math.round(criteria.reduce((sum, entry) => sum + entry.score, 0) / criteria.length) : 0;
  const status: VisualContinuityVerdict['status'] = result.verdict === 'PASS' ? 'aligned' : result.verdict === 'DRIFT' ? 'drift' : 'watch';
  const weakest = [...criteria].sort((a, b) => a.score - b.score)[0];
  const issues = criteria
    .filter((entry: CriterionJudgement) => entry.score < DEFAULT_VISION_THRESHOLDS.passAt)
    .map((entry) => ({
      category: entry.criterion,
      severity: (entry.score < DEFAULT_VISION_THRESHOLDS.driftBelow ? 'high' : 'medium') as 'high' | 'medium',
      message: entry.explanation || `${entry.criterion} scored ${entry.score} against the references.`,
    }));
  return {
    score,
    status,
    summary: weakest ? `Clip checked by frames: ${result.verdict === 'PASS' ? 'matches the references' : `${weakest.criterion} is the weakest (${weakest.score})`}.` : 'Clip checked by frames.',
    issues,
    promptFix: result.correction || '',
    needsReverseAngle: false,
    reverseYaw: null,
    reverseReason: '',
  };
};

/** The verdict from a history entry, so a reused review reads the same as a new one. */
const verdictFromEntry = (entry: VisionHistoryEntry): VisualContinuityVerdict => verdictFromVisionResult(resultFromHistory(entry));

/**
 * Review one saved clip by its frames. Throws when the review cannot give an answer (no key, no frames, provider
 * failure, bad answer), so the caller can fall back to the still-picture review and say so.
 */
export const reviewFilmedClip = async (input: FilmedClipReviewInput, deps: FilmedClipReviewDeps): Promise<FilmedClipReviewOutcome> => {
  const apiKey = deps.readKey(input.provider);
  if (!apiKey.trim()) throw new Error(`No ${input.provider} key is set, so the clip was not reviewed.`);

  const extracted = await extractClipFrames({ filePath: input.filePath, durationSec: input.durationSec, maxFrames: input.maxFrames ?? 3 }, deps.extractFrames);
  const clipKey = `${input.filePath}#${fingerprint(extracted.frames.map((frame) => frame.base64).join('|'))}`;
  const key = visionReviewCacheKey({
    clipKey,
    references: input.references.map((ref) => ({ name: ref.name, base64: ref.base64 })),
    provider: input.provider,
    model: input.model,
    criteria: VISION_CRITERIA,
    thresholds: DEFAULT_VISION_THRESHOLDS,
    shotDescription: input.shotDescription,
  });

  const cached = deps.history.get(key);
  if (cached && cached.source === 'vision') {
    return { verdict: verdictFromEntry(cached), source: 'vision', cached: true, provider: input.provider, model: input.model, framesFailed: extracted.failed.length };
  }

  let failure = 'The vision review did not answer.';
  const result = await runVisionReview(
    { shotDescription: input.shotDescription, references: input.references, frames: extracted.frames, criteria: VISION_CRITERIA },
    {
      provider: input.provider,
      model: input.model,
      reviewWith: async (provider, model, request) => {
        try {
          return await sendVisionReview(provider, model, apiKey, request, { transport: deps.transport });
        } catch (error) {
          failure = error instanceof Error ? error.message : failure;
          throw error;
        }
      },
      // No embedding check here: the caller decides what to do when the vision review gives no answer.
      embeddingFallback: async (reason) => {
        throw new Error(reason || failure);
      },
    },
  );

  deps.history.record({
    key,
    shot: input.filePath,
    provider: input.provider,
    model: input.model,
    verdict: result.verdict,
    source: result.source,
    correction: result.correction,
    criteria: result.criteria,
    fallbackReason: result.fallbackReason,
  });
  return { verdict: verdictFromVisionResult(result), source: result.source, cached: false, provider: input.provider, model: input.model, framesFailed: extracted.failed.length };
};
