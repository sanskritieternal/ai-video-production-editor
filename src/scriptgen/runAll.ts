/**
 * "Run all" of the Script Generator (APP-244): the app's own model goes through the steps one after another, drafting what is empty and approving
 * what is ready, the way a person presses the buttons. It stops where a person has to: at the research step's sources with a link (each has to be opened
 * and ticked by you; a book or manuscript cited by edition and page is accepted without a link, C-016), at an approval the app refuses (an error is left in the step), when the model fails, when you press Stop, and at step 7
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
  /**
   * What a person would do when an approval is refused: press Fix (APP-291). Gets the run and the refused step; returns the repaired run with a note
   * for each repair, or null when nothing can be repaired. Run all tries it up to twice for a step and then stops with the refusal.
   */
  /** Before the package check is approved: the repairs that need no model for its warnings (APP-290). Returns null when there is nothing to do. */
  tidy?: (run: Run, target: string) => Promise<{ run: Run; notes: string[]; failure?: string | null } | null>;
  repair?: (run: Run, target: string) => Promise<{ run: Run; notes: string[]; failure?: string | null } | null>;
  /** How many research sources have a link that is not ticked yet. */
  unticked: (run: Run) => number;
  /** How many research sources are accepted by edition and page instead of a link (C-016). They need no tick, so Run all goes on and says so in the log. */
  cited?: (run: Run) => number;
  /** Saves the run after every step, so a stop or a crash loses nothing. */
  save: (run: Run) => void | Promise<void>;
  cancelled?: () => boolean;
  progress?: (text: string) => void;
};

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** How many times Run all repairs and asks again for one refused approval before it stops (APP-291). */
const MAX_REPAIR_ROUNDS = 2;

export const runAll = async (start: Run, deps: RunAllDeps, maxSteps = 80): Promise<RunAllResult> => {
  let run = start;
  const log: string[] = [];
  const drafted = new Map<string, number>();
  const repairs = new Map<string, number>();
  const stop =(kind: RunAllStopKind, text: string, target?: string): RunAllResult => ({ run, stop: { kind, text, ...(target ? { target } : {}) }, log });
  for (let i = 0; i < maxSteps; i += 1) {
    if (deps.cancelled?.()) return stop('cancelled', 'Stopped. Everything done so far is saved; press Run all to carry on.');
    const next = deps.next(run);
    if (next.action === 'done') return stop('done', 'Steps 1 to 6 are done. Step 7 puts the package into a project; open it and choose the project yourself.');
    if (next.action === 'approve') {
      if (next.target === 'research') {
        const open = deps.unticked(run);
        if (open > 0) return stop('research-tick', `Step 2 has ${open} source${open === 1 ? '' : 's'} with a link that you have not opened and ticked yet. Open each link, tick it, then press Run all again.`);
      }
      if (next.target === 'research' && deps.cited) {
        const cited = deps.cited(run);
        if (cited > 0) log.push(`accepted ${cited} book or manuscript source${cited === 1 ? '' : 's'} by edition and page (no link to tick)`);
      }
      if (deps.tidy && next.target === 'check' && !repairs.has('tidy')) {
        repairs.set('tidy', 1);
        const tidied = await deps.tidy(run, next.target);
        if (tidied && tidied.notes.length) { run = tidied.run; for (const note of tidied.notes) log.push(`tidied: ${note}`); await deps.save(run); }
      }
      deps.progress?.(`Approving ${next.target}…`);
      for (;;) {
        try { run = deps.approve(run, next.target); break; } catch (error) {
          // A refusal that the app can repair (a shot prompt over 40 words, a tag with spaces) is repaired once or twice before Run all gives up (APP-291).
          const rounds = repairs.get(next.target) ?? 0;
          if (!deps.repair || rounds >= MAX_REPAIR_ROUNDS) return stop('refused', message(error), next.target);
          repairs.set(next.target, rounds + 1);
          deps.progress?.(`Repairing what ${next.target} was refused for…`);
          let fixed: Awaited<ReturnType<NonNullable<RunAllDeps['repair']>>>;
          try { fixed = await deps.repair(run, next.target); } catch (failure) { return stop('refused', `${message(error)} Run all tried to repair it: ${message(failure)}`, next.target); }
          if (!fixed || !fixed.notes.length) return stop('refused', `${message(error)}${fixed?.failure ? ` Run all tried to repair it: ${fixed.failure}` : ''}`, next.target);
          run = fixed.run;
          for (const note of fixed.notes) log.push(`repaired: ${note}`);
          await deps.save(run);
        }
      }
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
