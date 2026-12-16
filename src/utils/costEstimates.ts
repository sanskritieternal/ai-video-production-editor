import type { CostEstimateEntry } from '../types';

/**
 * Cost estimates saved with the project (plan 98 follow-up, APP-822). An estimate is a guess made before a batch from the app's own
 * price list; it is saved so the cost screen can show it beside what the shot really cost. It is never a charge.
 * Same pattern as the usage tracker: a route reports, one listener in App.tsx appends to the project's ledger.
 */

export type CostEstimateInput = {
  page: string;
  sceneNumber?: number;
  shot: number;
  amount: number;
  note?: string;
};

type Listener = (records: CostEstimateEntry[]) => void;
const listeners = new Set<Listener>();

export const estimateKey = (record: Pick<CostEstimateEntry, 'page' | 'shot'>) => `${record.page}:${record.shot}`;

/** Builds saved records from what a batch estimated. A record with no usable amount or shot is left out: no estimate is better than a wrong one. */
export const makeCostEstimates = (inputs: CostEstimateInput[], now: Date = new Date()): CostEstimateEntry[] => {
  const records: CostEstimateEntry[] = [];
  inputs.forEach((input) => {
    if (!Number.isFinite(input.amount) || input.amount < 0 || !Number.isFinite(input.shot)) return;
    const record: CostEstimateEntry = {
      id: `est-${estimateKey(input)}-${now.getTime()}`,
      createdAt: now.toISOString(),
      page: input.page,
      shot: input.shot,
      amount: input.amount,
      source: 'listed',
    };
    if (typeof input.sceneNumber === 'number' && Number.isFinite(input.sceneNumber)) record.sceneNumber = input.sceneNumber;
    if (input.note) record.note = input.note;
    records.push(record);
  });
  return records;
};

/** Adds new estimates; one for the same page and shot replaces the older one. Returns the same array when nothing was added. */
export const mergeCostEstimates = (existing: CostEstimateEntry[] | undefined, incoming: CostEstimateEntry[]): CostEstimateEntry[] => {
  const base = existing || [];
  if (incoming.length === 0) return base;
  const replaced = new Set(incoming.map(estimateKey));
  return [...base.filter((record) => !replaced.has(estimateKey(record))), ...incoming];
};

/**
 * What to save when a batch starts: one estimate per queued item that maps to a shot. Only an estimate from the app's price list
 * (`source` 'listed', in US dollars) is saved; a price the user typed has no known currency, and no price means no estimate.
 */
export const estimateInputsForQueue = (input: {
  page: string;
  kind: string;
  queue: string[];
  source: 'saved' | 'listed' | null;
  itemPrice: number | null;
  /** One listed price per queued item and the length it was priced at, when the clips differ in length (APP-933). */
  itemPrices?: number[];
  itemSeconds?: number[];
  target: (id: string) => { sceneNumber?: number; shot: number } | null;
}): CostEstimateInput[] => {
  if (input.source !== 'listed' || input.itemPrice === null || !Number.isFinite(input.itemPrice)) return [];
  const note = input.kind === 'video' ? 'App price list, 5 s clip assumed' : 'App price list';
  const inputs: CostEstimateInput[] = [];
  input.queue.forEach((id, index) => {
    const target = input.target(id);
    if (!target) return;
    const own = input.itemPrices && Number.isFinite(input.itemPrices[index]) ? input.itemPrices[index] : null;
    const ownSeconds = own !== null && input.itemSeconds && Number.isFinite(input.itemSeconds[index]) ? input.itemSeconds[index] : null;
    inputs.push({ page: input.page, sceneNumber: target.sceneNumber, shot: target.shot, amount: own ?? (input.itemPrice as number), note: own !== null && ownSeconds !== null && input.kind === 'video' ? `App price list, ${ownSeconds} s clip` : note });
  });
  return inputs;
};

export const recordCostEstimates = (inputs: CostEstimateInput[]) => {
  const records = makeCostEstimates(inputs);
  if (records.length === 0) return;
  listeners.forEach((listener) => {
    try { listener(records); } catch (error) { console.warn('A cost estimate listener failed.', error); }
  });
};

export const subscribeCostEstimates = (listener: Listener) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
