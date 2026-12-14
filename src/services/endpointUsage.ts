/**
 * The usage entry for one paid call of a custom endpoint model (the user's own gateway or the hosted VEO Studio plan).
 * These calls used to leave no row at all, so a project made only with them showed "No usage recorded yet" on the cost
 * screen. The provider is "custom": no price is known unless the user types a rate for the model, so the line reads
 * Not priced (a plan or gateway that bills in its own way is never counted as 0).
 */
import type { UsageEntry, UsageKind, UsageUnit } from '../types';
import { usageFields, type UsageTag } from '../utils/usageTracker.ts';

export type EndpointUsageInput = { endpointId: string; modelId: string; label?: string; media: 'image' | 'video' | 'audio'; durationSeconds?: number; tag?: UsageTag };

export const endpointUsageEntry = (input: EndpointUsageInput): Omit<UsageEntry, 'id' | 'createdAt'> => {
  const seconds = Number(input.durationSeconds);
  const kind: UsageKind = input.media;
  let units = 1;
  let unitLabel: UsageUnit = 'request';
  if (input.media === 'image') unitLabel = 'image';
  else if (input.media === 'video') {
    if (Number.isFinite(seconds) && seconds > 0) { units = seconds; unitLabel = 'second'; } else unitLabel = 'clip';
  }
  return {
    provider: 'custom',
    // The id of the endpoint and the model, the way the model pickers name it, so the same model is one line however it was started.
    model: `${input.endpointId}/${input.modelId}`,
    kind,
    units,
    unitLabel,
    ...(input.label ? { note: input.label } : {}),
    ...usageFields(input.tag),
  };
};
