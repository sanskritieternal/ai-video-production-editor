/**
 * A person, not the agent, decides whether agent-started paid tools may run.
 *
 * A paid tool already needs `confirm: true`, but the agent supplies that itself, so it protects nothing against an agent that
 * simply sets it. This asks the user in the editor (a dialog an agent cannot click) the first time a paid tool is about
 * to run in a session; the answer holds until the editor is closed. It also applies the spending limits (spendGuard).
 *
 * No call ever waits for the dialog (APP-422). While the question is open every paid call is answered at once with
 * "waiting for approval" and is thrown away: nothing is queued, so a caller that gave up and tried again cannot have
 * its earlier tries run, and paid for, when the user says yes. After the yes the agent has to call again.
 *
 * No approver is installed in tests and headless runs, where paid tools behave as before. The editor installs one at start-up.
 */
import { checkSpend, describeSpendStatus, recordSpend } from '../services/spendGuard.ts';

export type PaidApprover = (info: { tool: string; limitsOn: boolean }) => Promise<boolean>;

let approver: PaidApprover | null = null;
let approvedForSession = false;
let asking = false;
/** The user said no and no call has been told yet. */
let refused = false;
/** Rises when the approver is replaced, so an answer to an older question counts for nothing. */
let generation = 0;

export const setPaidToolApprover = (next: PaidApprover | null): void => {
  approver = next;
  approvedForSession = false;
  asking = false;
  refused = false;
  generation += 1;
};

export const resetPaidApprovalForTests = (): void => setPaidToolApprover(null);

export type PaidGateResult = { ok: boolean; message?: string; approval?: 'waiting' | 'refused' };

const ask = (question: PaidApprover, tool: string): void => {
  asking = true;
  const asked = generation;
  const answer = (allowed: boolean) => {
    if (asked !== generation) return;
    asking = false;
    approvedForSession = allowed;
    refused = !allowed;
  };
  // A dialog that fails counts as a no.
  void new Promise<boolean>((resolve) => resolve(question({ tool, limitsOn: describeSpendStatus().limitsOn })))
    .then((allowed) => answer(allowed === true), () => answer(false));
};

/**
 * Called by the tool executor for a paid tool whose `confirm` is true, just before it runs.
 * Returns ok:false with a message the agent can pass on to the user.
 */
export const gatePaidTool = async (tool: string): Promise<PaidGateResult> => {
  const spend = checkSpend({ provider: tool });
  if (!spend.ok) return { ok: false, message: spend.reason };
  if (approver && !approvedForSession) {
    if (refused) {
      // Told once without opening the question again; a later call asks anew.
      refused = false;
      return { ok: false, approval: 'refused', message: `The user did not allow paid tools to run, so ${tool} did not run and nothing was spent. Tell them what ${tool} would spend. Calling it again opens the question in the editor once more; do that only if they want it.` };
    }
    if (!asking) ask(approver, tool);
    return { ok: false, approval: 'waiting', message: `Waiting for approval in the editor: a dialog there asks the user to allow agent-started paid tools. ${tool} did NOT run, nothing was spent, and this call will not run later. Ask the user to answer the dialog, and call ${tool} again after they have allowed it.` };
  }
  recordSpend({ provider: tool });
  return { ok: true };
};
