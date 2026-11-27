// What a Filming batch does with Gemini besides filming. With a Gemini key set, "Continuity & context memory" is on by
// default: the app ranks the references of each shot (Gemini embeddings) and reviews every finished clip with a Gemini
// model, whichever provider makes the clips. Self-refine films a clip again when that review marks it as drifted, up to
// three films per shot. In the Agni live test (2026-11-27) VEO Studio made the clips, two shots were filmed three times,
// and the Gemini daily limit was used up by the reviews, with no word about it in the batch dialog.
export const FILMING_SELF_REFINE_MAX_FILMS = 3;

/** The line the batch dialog shows when self-refine is on; empty when it is off. */
export const selfRefineBatchWarning = (selfRefineOn: boolean, clipCount: number): string => {
  if (!selfRefineOn || clipCount <= 0) return '';
  const most = clipCount * FILMING_SELF_REFINE_MAX_FILMS;
  return `Self-refine is on: after each clip a Gemini review runs, and a clip it marks as drifted is filmed again, up to ${FILMING_SELF_REFINE_MAX_FILMS} films per shot (up to ${most} films for these ${clipCount}). Each extra film spends video credits and takes as long as the first. Turn it off under "Continuity & context memory" to film every shot once.`;
};

/** What the batch dialog says about Gemini: the context memory (ranking and review) and self-refine. Empty when Gemini is not used. */
export const filmingGeminiWarning = (contextMemoryOn: boolean, selfRefineOn: boolean, clipCount: number): string => {
  if (!contextMemoryOn || clipCount <= 0) return '';
  const memory = `This batch also uses Gemini (your Gemini key and its daily limit), whichever provider makes the clips: it ranks the references of each shot and reviews every finished clip. Turn off "Continuity & context memory" on this page to film without it.`;
  return [memory, selfRefineBatchWarning(selfRefineOn, clipCount)].filter(Boolean).join('\n\n');
};

export type GeminiSideStep = 'review' | 'context';

const STEP_LABEL: Record<GeminiSideStep, string> = {
  review: 'review of finished clips',
  context: 'ranking of the references',
};

/**
 * One on-screen notice when a Gemini step of a Filming batch fails, so the batch no longer carries on without a word.
 * The first failure of a kind is announced, then none for `windowMs` (a batch of 38 clips would otherwise show 38 notices).
 */
export const createGeminiStepAnnouncer = (now: () => number = Date.now, windowMs = 30 * 60 * 1000) => {
  const last = new Map<GeminiSideStep, number>();
  return (step: GeminiSideStep, error: unknown): string | null => {
    const at = now();
    const before = last.get(step);
    if (before !== undefined && at - before < windowMs) return null;
    last.set(step, at);
    const reason = (error instanceof Error ? error.message : String(error || '')).replace(/\s+/g, ' ').trim().slice(0, 260);
    return `The Gemini ${STEP_LABEL[step]} stopped${reason ? `: ${reason}` : '.'} Clips are still filmed, without it.`;
  };
};

export const geminiStepAnnouncer = createGeminiStepAnnouncer();
