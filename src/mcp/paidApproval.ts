/**
 * A person, not the agent, decides whether agent-started paid tools may run.
 *
 * A paid tool already needs `confirm: true`, but the agent supplies that itself, so it protects nothing against an agent that
 * simply sets it. This asks the user in the editor (a dialog an agent cannot click) the first time a paid tool is about
 * to run in a session; the answer holds until the editor is closed. It also applies the spending limits (spendGuard).
 *
 * No approver is installed in tests and headless runs, where paid tools behave as before. The editor installs one at start-up.
 */
import { checkSpend, describeSpendStatus, recordSpend } from '../services/spendGuard.ts';

export type PaidApprover = (info: { tool: string; limitsOn: boolean }) => Promise<boolean>;

let approver: PaidApprover | null = null;
let approvedForSession = false;
let pending: Promise<boolean> | null = null;

export const setPaidToolApprover = (next: PaidApprover | null): void => {
  approver = next;
  approvedForSession = false;
  pending = null;
};

export const resetPaidApprovalForTests = (): void => setPaidToolApprover(null);

export type PaidGateResult = { ok: boolean; message?: string };

/**
 * Called by the tool executor for a paid tool whose `confirm` is true, just before it runs.
 * Returns ok:false with a message the agent can pass on to the user.
 */
export const gatePaidTool = async (tool: string): Promise<PaidGateResult> => {
  const spend = checkSpend({ provider: tool });
  if (!spend.ok) return { ok: false, message: spend.reason };
  if (approver && !approvedForSession) {
    // Several paid calls arriving together share one question.
    pending ??= approver({ tool, limitsOn: describeSpendStatus().limitsOn }).finally(() => { pending = null; });
    const allowed = await pending;
    if (!allowed) return { ok: false, message: `The user did not allow paid tools to run. Tell them what ${tool} would spend, and ask them to allow it in the editor when it asks.` };
    approvedForSession = true;
    // Calls that waited on the same question may have used up the limit meanwhile.
    const after = checkSpend({ provider: tool });
    if (!after.ok) return { ok: false, message: after.reason };
  }
  recordSpend({ provider: tool });
  return { ok: true };
};
