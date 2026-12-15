// Small pure helpers for drawing storyboard frames (APP-926, APP-930): the timing line written to the log, and the "Gemini credits are
// depleted" latch that stops the per-shot Gemini helper calls for the rest of a batch.

import { classifyFailure } from '../../services/providerFailure.ts';

/** True when a Gemini call failed because the credit or quota is gone for good (HTTP 402, "credits depleted", a daily or billing quota).
 *  A 429 per-minute limit is NOT this: it passes by itself and keeps its own capped retries. */
export const isGeminiCreditsDepletedError = (error: unknown): boolean => {
    const text = error instanceof Error ? error.message : typeof error === 'string' ? error : (() => { try { return JSON.stringify(error) || ''; } catch { return String(error); } })();
    if (/\b402\b|credits?\s+(?:are\s+|is\s+|have\s+been\s+|has\s+been\s+)?(?:depleted|exhausted|run out)|depleted/i.test(text)) return true;
    return classifyFailure(error).kind === 'quota-exhausted';
};

export type GeminiCreditsLatch = {
    readonly tripped: boolean;
    /** Marks the credits as depleted. Returns true only the first time, so the caller shows its notice once. */
    trip: () => boolean;
    reset: () => void;
};

export const createGeminiCreditsLatch = (): GeminiCreditsLatch => {
    let tripped = false;
    return {
        get tripped() { return tripped; },
        trip: () => { if (tripped) return false; tripped = true; return true; },
        reset: () => { tripped = false; },
    };
};

/** The latch the storyboard batch shares between its lanes; reset when a batch starts. */
export const storyboardBatchCreditsLatch: GeminiCreditsLatch = createGeminiCreditsLatch();

export const GEMINI_CREDITS_DEPLETED_NOTICE = 'Gemini credits are depleted, so the per-frame continuity checks and Context Memory are skipped for the rest of this batch. The pictures still render with the model you picked. To check the key and its credit, open Settings -> AI providers -> Test key.';

export type StoryboardTimingKey = 'check' | 'refs' | 'render' | 'review' | 'refine' | 'rerender' | 'plate';
export type StoryboardTimings = Record<StoryboardTimingKey, number>;

export const createStoryboardTimings = (): StoryboardTimings => ({ check: 0, refs: 0, render: 0, review: 0, refine: 0, rerender: 0, plate: 0 });

const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Runs a step and adds the time it took (also when it throws) to the named total. */
export const timeStep = async <T>(timings: StoryboardTimings, key: StoryboardTimingKey, run: () => Promise<T>): Promise<T> => {
    const start = nowMs();
    try {
        return await run();
    } finally {
        timings[key] += nowMs() - start;
    }
};

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/** "[storyboard] shot 4: check 3.2s, refs 0.4s, render 21.0s, review 6.1s, refine 2.2s, re-render 19.5s, plate 0.0s, total 52.4s". */
export const formatStoryboardTiming = (shotLabel: string | number, timings: StoryboardTimings, totalMs: number, note?: string): string =>
    `[storyboard] shot ${shotLabel}: check ${seconds(timings.check)}, refs ${seconds(timings.refs)}, render ${seconds(timings.render)}, review ${seconds(timings.review)}, refine ${seconds(timings.refine)}, re-render ${seconds(timings.rerender)}, plate ${seconds(timings.plate)}, total ${seconds(totalMs)}${note ? ` (${note})` : ''}`;
