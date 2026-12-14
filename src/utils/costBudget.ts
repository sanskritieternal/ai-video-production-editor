import type { BudgetCategory, BudgetTargets, CostRate, UsageEntry, UsageKind } from '../types';
import { summarizeUsage } from './usageCost.ts';

/**
 * Budget targets per category (APP-823). A target only WARNS; nothing here stops work.
 * The honest edge: the priced total is a lower bound while any line is not priced or an attempt is pending. So "over" is certain
 * (the part we can price already passes the target), but "within" is only claimed when nothing is unpriced.
 */
export const BUDGET_CATEGORIES: Array<{ id: BudgetCategory; label: string }> = [
  { id: 'images', label: 'Images' },
  { id: 'video', label: 'Video' },
  { id: 'audio', label: 'Voice and audio' },
];

/** Which budget category a kind of work counts toward; null when it is not budgeted (analysis, 3D, other). */
export const budgetCategoryOf = (kind: UsageKind): BudgetCategory | null => {
  if (kind === 'image' || kind === 'edit') return 'images';
  if (kind === 'video') return 'video';
  if (kind === 'audio') return 'audio';
  return null;
};

export type BudgetStatus =
  /** No target set for this category. */
  | 'none'
  /** The priced part already passes the target (certain, even when part is not priced). */
  | 'over'
  /** Everything is priced and the total is at or under the target. */
  | 'within'
  /** The priced part is under the target, but some lines are not priced or attempts are pending, so it may still be over. */
  | 'within-partial';

export type CategoryBudget = {
  category: BudgetCategory;
  label: string;
  /** The target in US dollars, or null when none is set. */
  target: number | null;
  /** The priced total of this category (a lower bound when partial). */
  pricedTotal: number;
  unpricedLines: number;
  pendingAttempts: number;
  partial: boolean;
  status: BudgetStatus;
  /** Priced total minus target, only when over. */
  overBy: number;
};

export const validTarget = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

export const summarizeBudget = (entries: UsageEntry[], rates: CostRate[], targets: BudgetTargets | undefined): CategoryBudget[] =>
  BUDGET_CATEGORIES.map(({ id, label }) => {
    const summary = summarizeUsage(entries.filter((entry) => budgetCategoryOf(entry.kind) === id), rates);
    const raw = targets?.[id];
    const target = validTarget(raw) ? raw : null;
    let status: BudgetStatus = 'none';
    if (target !== null) {
      if (summary.pricedTotal > target) status = 'over';
      else status = summary.partial ? 'within-partial' : 'within';
    }
    return {
      category: id,
      label,
      target,
      pricedTotal: summary.pricedTotal,
      unpricedLines: summary.unpricedLines,
      pendingAttempts: summary.pendingAttempts,
      partial: summary.partial,
      status,
      overBy: status === 'over' && target !== null ? summary.pricedTotal - target : 0,
    };
  });

/** True when any category with a target is over it. */
export const anyOverBudget = (budgets: CategoryBudget[]) => budgets.some((budget) => budget.status === 'over');

/** Returns the targets with one category set or cleared. A blank, negative or non-numeric value clears it, so "absent" always means no target. */
export const withBudgetTarget = (targets: BudgetTargets | undefined, category: BudgetCategory, usd: number | null): BudgetTargets | undefined => {
  const next: BudgetTargets = { ...(targets || {}) };
  if (usd === null || !validTarget(usd)) delete next[category];
  else next[category] = usd;
  return Object.keys(next).length ? next : undefined;
};

/** The sentence shown for a category; `money` formats US dollars in the display currency. Empty when there is no target. */
export const describeBudget = (budget: CategoryBudget, money: (usd: number) => string): string => {
  if (budget.target === null) return '';
  const so = `${money(budget.pricedTotal)} priced so far of a ${money(budget.target)} target`;
  const notCounted = budget.partial
    ? ` Not counted: ${[
      budget.unpricedLines > 0 ? `${budget.unpricedLines} line${budget.unpricedLines === 1 ? '' : 's'} not priced` : '',
      budget.pendingAttempts > 0 ? `${budget.pendingAttempts} failed or cancelled attempt${budget.pendingAttempts === 1 ? '' : 's'} with no known charge` : '',
    ].filter(Boolean).join('; ')}. The real cost may be higher.`
    : '';
  if (budget.status === 'over') return `Over the target by ${money(budget.overBy)}: ${so}.${notCounted}`;
  if (budget.status === 'within-partial') return `Not over the target yet, but this is not the whole cost: ${so}.${notCounted}`;
  return `Within the target: ${so}.`;
};
