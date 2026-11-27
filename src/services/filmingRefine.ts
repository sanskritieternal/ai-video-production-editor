// Self-refine of filmed continuity films a clip again when the Gemini review marks it as drifted, up to
// three films per shot. It is on by default whenever a Gemini key is set, also when the clips are made
// by another provider, so the batch dialog has to say so: in the Agni live test (2026-11-27) two shots
// were filmed three times each and took 13 and 10 minutes instead of 3.
export const FILMING_SELF_REFINE_MAX_FILMS = 3;

/** The line the batch dialog shows when self-refine is on; empty when it is off. */
export const selfRefineBatchWarning = (selfRefineOn: boolean, clipCount: number): string => {
  if (!selfRefineOn || clipCount <= 0) return '';
  const most = clipCount * FILMING_SELF_REFINE_MAX_FILMS;
  return `Self-refine is on: after each clip a Gemini review runs, and a clip it marks as drifted is filmed again, up to ${FILMING_SELF_REFINE_MAX_FILMS} films per shot (up to ${most} films for these ${clipCount}). Each extra film spends video credits and takes as long as the first. Turn it off under "Continuity & context memory" to film every shot once.`;
};
