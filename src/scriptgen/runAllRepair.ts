/**
 * The repair that Run all tries when an approval is refused (APP-291): the same repairs as the Fix and Fix all buttons of step 5 (a shot prompt over
 * 40 words, a figure with no limit phrase, tags with spaces, a high rating on one weak source), applied to the errors that keep the step from being
 * approved. Plain functions; the model comes in as a function so this is tested without one.
 */
import { approvalErrors, type AgentLibrary } from './agentRoute.ts';
import { fixAll, fixesFor } from './fixes.ts';
import type { AskStructured } from './shots.ts';
import type { Run } from './types.ts';

export type RefusalRepair = { run: Run; notes: string[]; failure: string | null };

/** Repairs what the refused step names, or returns null when none of its errors has a repair (Run all then stops with the refusal, as before). */
export const repairRefusal = async (ask: AskStructured | null, run: Run, target: string, library: AgentLibrary, onStep?: (done: number, total: number, note: string) => void): Promise<RefusalRepair | null> => {
  const texts = approvalErrors(run, target, library);
  if (!fixesFor(texts).length) return null;
  return fixAll(ask, run, texts, onStep);
};
