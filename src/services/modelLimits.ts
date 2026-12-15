// What a video model can take, read from the typed catalogs in one place (audit D-002 and D-005).
// Durations, aspect ratios, resolutions, end frame, sound and price used to live in each page's own tables, so a shot
// could not be checked against a model before it was sent. This reads fal's catalog, MachGen and BytePlus; it keeps no
// copy of its own. Pure functions, nothing is sent anywhere.

import { getFalVideoCatalogEntry, pickCatalogAspect, type FalVideoCatalogEntry } from './falVideoCatalog.ts';
import { MACHGEN_VIDEO_MODELS, type MachgenVideoModelId } from './machgenModels.ts';
import { BYTEPLUS_VIDEO_MODELS, isByteplusVideoModelId } from './byteplusModels.ts';
import { getVideoModelFact } from '../data/videoModelFacts.ts';

export type VideoModelLimits = {
  /** The id the limits were read for, as the catalog spells it. */
  id: string;
  label: string;
  source: 'fal-catalog' | 'machgen' | 'byteplus' | 'provider-docs';
  /** Clip lengths the model offers. Empty when the endpoint takes no length. */
  durations: readonly number[];
  aspectRatios: readonly string[];
  resolutions: readonly string[];
  textToVideo: boolean;
  imageToVideo: boolean;
  endFrame: boolean;
  audio: boolean;
  /** USD per second of output; null when the app does not know the price. */
  costPerSecondUsd: number | null;
};

const falLimits = (entry: FalVideoCatalogEntry): VideoModelLimits => ({
  id: entry.id,
  label: entry.label,
  source: 'fal-catalog',
  durations: entry.noDuration ? [] : entry.durations,
  aspectRatios: entry.aspectRatios,
  resolutions: entry.resolutions || [],
  textToVideo: Boolean(entry.paths.text),
  imageToVideo: Boolean(entry.paths.image),
  endFrame: Boolean(entry.endField),
  audio: Boolean(entry.audioField),
  costPerSecondUsd: entry.costPerSecond,
});

/** The Make Video page spells a MachGen model `machgen-minimax-h3-turbo`; the catalog spells it `MiniMax-H3-Turbo`. */
const machgenPageId = (id: string): string => `machgen-${id.toLowerCase().replace(/\./g, '')}`;

/** Limits of one video model by its catalog id (also `fal:` + id as the Bulk queue writes it, or the Make Video page id of a MachGen model). Null when no typed catalog knows it. */
export const getVideoModelLimits = (rawId: string | null | undefined): VideoModelLimits | null => {
  const id = String(rawId || '').trim();
  if (!id) return null;
  const fal = getFalVideoCatalogEntry(id.replace(/^fal:/, ''));
  if (fal) return falLimits(fal);
  const machgenId = (Object.keys(MACHGEN_VIDEO_MODELS) as MachgenVideoModelId[]).find((key) => key === id || machgenPageId(key) === id);
  if (machgenId) {
    const spec = MACHGEN_VIDEO_MODELS[machgenId];
    return {
      id: machgenId, label: machgenId, source: 'machgen', durations: spec.durations, aspectRatios: spec.aspectRatios,
      resolutions: spec.heights.map((height) => `${height}p`), textToVideo: true, imageToVideo: true,
      endFrame: spec.endFrame, audio: spec.audio, costPerSecondUsd: spec.usdPerSecond,
    };
  }
  if (isByteplusVideoModelId(id)) {
    const spec = BYTEPLUS_VIDEO_MODELS[id];
    const durations: number[] = [];
    for (let seconds = spec.minDuration; seconds <= spec.maxDuration; seconds += 1) durations.push(seconds);
    return {
      id, label: spec.label, source: 'byteplus', durations, aspectRatios: spec.aspectRatios, resolutions: spec.resolutions,
      textToVideo: true, imageToVideo: true, endFrame: spec.endFrame, audio: spec.audio, costPerSecondUsd: spec.usdPerSecond,
    };
  }
  // Models no typed catalog covers (Replicate, xAI): facts read from the provider's docs (APP-899). A fact that is not known is left
  // out there, and here it becomes "no limit" (an empty list, or true), so the note and the router say nothing about it.
  const fact = getVideoModelFact(id);
  if (fact) {
    return {
      id, label: fact.label, source: 'provider-docs', durations: fact.durations ?? [], aspectRatios: fact.aspectRatios ?? [],
      resolutions: fact.resolutions ?? [], textToVideo: fact.textToVideo ?? true, imageToVideo: fact.imageToVideo ?? true,
      endFrame: fact.endFrame ?? true, audio: fact.audio ?? true, costPerSecondUsd: null,
    };
  }
  return null;
};

export type ShotNeeds = {
  /** Whether the shot starts from a picture. */
  startFrame?: boolean;
  endFrame?: boolean;
  durationSec?: number;
  aspectRatio?: string;
  resolution?: string;
  /** The shot needs the model's own sound. */
  audio?: boolean;
};

export type LimitIssue = {
  code: 'no-text-to-video' | 'no-image-to-video' | 'no-end-frame' | 'no-audio' | 'too-long' | 'too-short' | 'duration-changed' | 'aspect-changed' | 'resolution-unavailable';
  /** blocks: the model cannot do it. adjusts: it can, but not as asked, and the app will pick the nearest value. */
  severity: 'blocks' | 'adjusts';
  message: string;
};

const nearest = (value: number, options: readonly number[]): number =>
  options.reduce((best, option) => (Math.abs(option - value) < Math.abs(best - value) ? option : best), options[0]);

/** Everything in a shot that a model cannot take as asked, in plain words. An empty list means the model takes the shot as it is. */
export const checkShotAgainstLimits = (limits: VideoModelLimits, needs: ShotNeeds): LimitIssue[] => {
  const issues: LimitIssue[] = [];
  const name = limits.label;
  if (needs.startFrame && !limits.imageToVideo) issues.push({ code: 'no-image-to-video', severity: 'blocks', message: `${name} cannot start from a picture.` });
  if (!needs.startFrame && !limits.textToVideo) issues.push({ code: 'no-text-to-video', severity: 'blocks', message: `${name} needs a start picture; this shot has none.` });
  if (needs.endFrame && !limits.endFrame) issues.push({ code: 'no-end-frame', severity: 'blocks', message: `${name} cannot end on a given picture.` });
  if (needs.audio && !limits.audio) issues.push({ code: 'no-audio', severity: 'blocks', message: `${name} does not make its own sound.` });
  const seconds = needs.durationSec;
  if (seconds && Number.isFinite(seconds) && limits.durations.length) {
    const shortest = Math.min(...limits.durations);
    const longest = Math.max(...limits.durations);
    if (seconds > longest) issues.push({ code: 'too-long', severity: 'blocks', message: `${name} makes at most ${longest} seconds; this shot is ${seconds}.` });
    else if (seconds < shortest) issues.push({ code: 'too-short', severity: 'adjusts', message: `${name} makes at least ${shortest} seconds; this shot is ${seconds}, so the clip would be ${shortest} (trim it in Edit).` });
    else if (!limits.durations.includes(seconds)) issues.push({ code: 'duration-changed', severity: 'adjusts', message: `${name} does not offer ${seconds} seconds; it would make ${nearest(seconds, limits.durations)}.` });
  }
  const ratio = (needs.aspectRatio || '').replace(/\s/g, '');
  if (ratio && limits.aspectRatios.length && !limits.aspectRatios.includes(ratio)) {
    const used = limits.source === 'fal-catalog' ? pickCatalogAspect({ aspectRatios: [...limits.aspectRatios] } as FalVideoCatalogEntry, ratio) : limits.aspectRatios[0];
    issues.push({ code: 'aspect-changed', severity: 'adjusts', message: `${name} does not take ${ratio}; it would use ${used}.` });
  }
  if (needs.resolution && limits.resolutions.length && !limits.resolutions.some((r) => r.toLowerCase() === needs.resolution!.toLowerCase())) {
    issues.push({ code: 'resolution-unavailable', severity: 'adjusts', message: `${name} has no ${needs.resolution}; it offers ${limits.resolutions.join(', ')}.` });
  }
  return issues;
};

export type RoutedModel = { id: string; label: string; costUsd: number | null; adjustments: string[] };
export type RejectedModel = { id: string; reasons: string[] };
export type ModelRouting = {
  /** Models that take the shot, cheapest first (a model with no known price goes last). Models that only need an adjustment rank below those that take the shot as asked. */
  accepted: RoutedModel[];
  rejected: RejectedModel[];
  /** The first three of `accepted`. */
  top: RoutedModel[];
  /** Ids no typed catalog knows; they are neither accepted nor rejected. */
  unknown: string[];
};

/**
 * Constraint, then score (audit D-005). First the hard limits: a model that cannot do the task, the end frame, the sound or the
 * length is rejected with the reason. The rest are ranked: exact fit before "would be adjusted", then price per clip.
 * It never returns a model that cannot satisfy a hard limit.
 */
export const routeModelsForShot = (candidateIds: readonly string[], needs: ShotNeeds): ModelRouting => {
  const accepted: Array<RoutedModel & { exact: boolean }> = [];
  const rejected: RejectedModel[] = [];
  const unknown: string[] = [];
  const seconds = needs.durationSec && Number.isFinite(needs.durationSec) ? needs.durationSec : null;
  for (const id of candidateIds) {
    const limits = getVideoModelLimits(id);
    if (!limits) { unknown.push(id); continue; }
    const issues = checkShotAgainstLimits(limits, needs);
    const blocks = issues.filter((issue) => issue.severity === 'blocks');
    if (blocks.length) { rejected.push({ id, reasons: blocks.map((issue) => issue.message) }); continue; }
    const billed = seconds && limits.durations.length ? nearest(seconds, limits.durations) : seconds;
    accepted.push({
      id, label: limits.label, exact: issues.length === 0,
      costUsd: limits.costPerSecondUsd !== null && billed ? Math.round(limits.costPerSecondUsd * billed * 1000) / 1000 : null,
      adjustments: issues.map((issue) => issue.message),
    });
  }
  accepted.sort((a, b) => Number(b.exact) - Number(a.exact)
    || (a.costUsd === null ? 1 : 0) - (b.costUsd === null ? 1 : 0)
    || (a.costUsd ?? 0) - (b.costUsd ?? 0)
    || a.label.localeCompare(b.label));
  const clean = accepted.map(({ exact: _exact, ...model }) => model);
  return { accepted: clean, rejected, top: clean.slice(0, 3), unknown };
};
