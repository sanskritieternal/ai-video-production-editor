/**
 * "Run all" of the Script Generator (APP-244): the app's own model goes through the steps one after another, drafting what is empty and approving
 * what is ready, the way a person presses the buttons. It stops where a person has to: at the research step's sources (each has to be opened
 * and ticked by you), at an approval the app refuses (an error is left in the step), when the model fails, when you press Stop, and at step 7
 * (the import into a project, which you choose yourself). The loop is pure: the steps themselves come in as functions, so it is tested without a model.
 */
import type { NextAction } from './agentRoute.ts';
import type { Run } from './types.ts';

export type RunAllStopKind = 'done' | 'research-tick' | 'refused' | 'failed' | 'cancelled' | 'stuck';
export type RunAllResult = { run: Run; stop: { kind: RunAllStopKind; text: string; /** For a refused approval: the step that was refused (brief, research, bible, script, shots, check, extras). */ target?: string }; log: string[] };

export type RunAllDeps = {
  /** What is next for the run (agentRoute.nextAction). */
  next: (run: Run) => NextAction;
  /** Asks the model for one step and returns the changed run. May throw the step's own message. */
  draft: (run: Run, step: string) => Promise<Run>;
  /** The approval of one step with the wizard's own checks; throws its message when it refuses. */
  approve: (run: Run, target: string) => Run;
  /** How many research sources have a link that is not ticked yet. */
  unticked: (run: Run) => number;
  /** Saves the run after every step, so a stop or a crash loses nothing. */
  save: (run: Run) => void | Promise<void>;
  cancelled?: () => boolean;
  progress?: (text: string) => void;
};

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export const runAll = async (start: Run, deps: RunAllDeps, maxSteps = 80): Promise<RunAllResult> => {
  let run = start;
  const log: string[] = [];
  const drafted = new Map<string, number>();
  const stop = (kind: RunAllStopKind, text: string, target?: string): RunAllResult => ({ run, stop: { kind, text, ...(target ? { target } : {}) }, log });
  for (let i = 0; i < maxSteps; i += 1) {
    if (deps.cancelled?.()) return stop('cancelled', 'Stopped. Everything done so far is saved; press Run all to carry on.');
    const next = deps.next(run);
    if (next.action === 'done') return stop('done', 'Steps 1 to 6 are done. Step 7 puts the package into a project; open it and choose the project yourself.');
    if (next.action === 'approve') {
      if (next.target === 'research') {
        const open = deps.unticked(run);
        if (open > 0) return stop('research-tick', `Step 2 has ${open} source${open === 1 ? '' : 's'} with a link that you have not opened and ticked yet. Open each link, tick it, then press Run all again.`);
      }
      deps.progress?.(`Approving ${next.target}…`);
      try { run = deps.approve(run, next.target); } catch (error) { return stop('refused', message(error), next.target); }
      log.push(`approved ${next.target}`);
      await deps.save(run);
      continue;
    }
    const tries = (drafted.get(next.step) ?? 0) + 1;
    drafted.set(next.step, tries);
    if (tries > 2) return stop('stuck', `The model's answer for "${next.step}" did not fill it in after two tries (${next.why}). Open that step, look at what is missing and carry on by hand.`);
    deps.progress?.(`Asking the model for ${next.step}…`);
    try { run = await deps.draft(run, next.step); } catch (error) { return stop('failed', `The model could not do "${next.step}": ${message(error)} Everything done so far is saved.`); }
    log.push(`drafted ${next.step}`);
    await deps.save(run);
  }
  return stop('stuck', `Run all stopped after ${maxSteps} steps without finishing. Everything done so far is saved.`);
};
