/**
 * The repair that Run all tries when an approval is refused (APP-291): the same repairs as the Fix and Fix all buttons of step 5 (a shot prompt over
 * 40 words, a figure with no limit phrase, tags with spaces, a high rating on one weak source), applied to the errors that keep the step from being
 * approved. Plain functions; the model comes in as a function so this is tested without one.
 */
import { approvalErrors, type AgentLibrary } from './agentRoute.ts';
import { applyFix, fixAll, fixesFor } from './fixes.ts';
import { checkMessages } from './agentRoute.ts';
import type { AskStructured } from './shots.ts';
import type { Run } from './types.ts';

export type RefusalRepair = { run: Run; notes: string[]; failure: string | null };

/** The repairs that need no model, for the warnings of the package check (a card with no source, a blank sound cue, a long title or meaning, tags); null when there is none (APP-290). */
export const tidyCheck = async (run: Run, library: AgentLibrary): Promise<RefusalRepair | null> => {
  const list = fixesFor(checkMessages(run, library)).filter((fix) => !fix.ai);
  if (!list.length) return null;
  let current = run; const notes: string[] = [];
  for (const fix of list) { const result = await applyFix(null, current, fix); current = result.run; notes.push(result.note); }
  return { run: current, notes, failure: null };
};

/** Repairs what the refused step names, or returns null when none of its errors has a repair (Run all then stops with the refusal, as before). */
export const repairRefusal = async (ask: AskStructured | null, run: Run, target: string, library: AgentLibrary, onStep?: (done: number, total: number, note: string) => void): Promise<RefusalRepair | null> => {
  const texts = approvalErrors(run, target, library);
  if (!fixesFor(texts).length) return null;
  return fixAll(ask, run, texts, onStep);
};
