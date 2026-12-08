// What the side panels of wizard steps 1 to 3 show: the niche's rules, the structure's beats, the look line and the shot-count
// warning with its repairs. Plain functions over the run's own copy of the Library items, so the node tests can run them.
import { parseNumber, plannedShots, structuresThatFit, type Brief } from './brief.ts';
import { wantedExtraIds } from './extraIds.ts';
import type { Niche, NicheSectionKey, RunSnapshots, Structure } from './types.ts';

const clean = (lines: string[] | undefined): string[] => (lines ?? []).map((line) => line.trim()).filter(Boolean);

/** The lines of one niche section (empty when there is no niche or the section is empty). */
export const nicheLines = (niche: Niche | null | undefined, key: NicheSectionKey): string[] => clean(niche?.sections?.[key]);

/**
 * The camera notes of a niche (C-035): the lines of its script and shots rules after a "### Camera notes" heading, which the niche files write either as
 * a line of its own or at the end of the line before. Empty when the niche has none.
 */
export const nicheCameraNotes = (niche: Niche | null | undefined): string[] => {
  const lines = nicheLines(niche, 'scriptAndShots');
  const at = lines.findIndex((line) => /###\s*camera notes/i.test(line));
  return at < 0 ? [] : lines.slice(at + 1);
};

/** "10 to 15%" for a beat's share of the running time ("12%" when both ends match). */
export const shareText = (min: number, max: number): string => (min === max ? `${min}%` : `${min} to ${max}%`);

export type ChoiceBeat = { name: string; share: string; card: string };

export type ShotAction =
  | { kind: 'dropExtra'; label: string }
  | { kind: 'useStructure'; label: string; structureId: string }
  | { kind: 'raiseLength'; label: string; lengthSeconds: number };

export type ShotWarning = { text: string; actions: ShotAction[] };

export type ChoicesPanel = {
  niche: { name: string; useWhen: string[]; must: string[]; never: string[]; defaultStructure: string } | null;
  structure: { name: string; beats: ChoiceBeat[]; needs: string } | null;
  look: { id: string; name: string; line: string } | null;
  plan: string;
  shotWarning: ShotWarning | null;
};

const hasYoutube = (brief: Brief): boolean => wantedExtraIds(brief.extras).includes('youtube');

/** The shot-count warning, when the YouTube extra needs more shots than the length gives, with the ways out. */
export const shotWarning = (brief: Brief, structure: Structure | null, structures: Structure[]): ShotWarning | null => {
  const per = parseNumber(brief.secondsPerShot ?? '');
  const shots = plannedShots(brief);
  if (!structure || !shots || !hasYoutube(brief) || per === null || per <= 0 || per >= 10) return null;
  const need = structure.beats.length * 2;
  if (shots >= need) return null;
  const seconds = Math.ceil(need * per);
  const actions: ShotAction[] = [{ kind: 'dropExtra', label: 'Drop the YouTube extra' }];
  // The longest other structure that still fits.
  const fits = structuresThatFit(structures, shots).filter((entry) => entry.id !== structure.id).sort((a, b) => b.beats.length - a.beats.length)[0];
  if (fits) actions.push({ kind: 'useStructure', label: `Use a ${fits.beats.length}-beat structure (${fits.name})`, structureId: fits.id });
  actions.push({ kind: 'raiseLength', label: `Raise the length to ${seconds} s`, lengthSeconds: seconds });
  return {
    text: `${structure.beats.length} beats with the YouTube extra need at least ${need} shots (about ${seconds} s). Your length: ${brief.lengthSeconds} s, which is ${shots} shot${shots === 1 ? '' : 's'}.`,
    actions,
  };
};

/** Everything the "What the choices mean" panel of step 1 shows. */
export const choicesPanel = (brief: Brief, snapshots: RunSnapshots, structures: Structure[]): ChoicesPanel => {
  const { niche, structure, style } = snapshots;
  const defaultStructure = niche?.defaultStructureId ? structures.find((entry) => entry.id === niche.defaultStructureId)?.name ?? niche.defaultStructureId : '';
  const shots = plannedShots(brief);
  return {
    niche: niche ? { name: niche.name, useWhen: nicheLines(niche, 'useWhen'), must: nicheLines(niche, 'must'), never: nicheLines(niche, 'never'), defaultStructure } : null,
    structure: structure ? {
      name: structure.name,
      beats: structure.beats.map((beat) => ({ name: beat.name, share: shareText(beat.shareMin, beat.shareMax), card: beat.card })),
      needs: hasYoutube(brief) ? `Needs at least ${structure.beats.length * 2} shots with the YouTube extra.` : '',
    } : null,
    look: style ? { id: style.id, name: style.name, line: (brief.visualStyle ?? '').trim() || style.line } : null,
    plan: shots ? `Planned: ${shots} shot${shots === 1 ? '' : 's'} of ${brief.secondsPerShot} s.` : '',
    shotWarning: shotWarning(brief, structure, structures),
  };
};

/** The niche rules a research or bible step shows beside the form. */
export type RulesPanel = { niche: string; rules: string[]; must: string[]; never: string[] } | null;
export const rulesPanel = (niche: Niche | null | undefined, key: 'research' | 'bible'): RulesPanel =>
  niche ? { niche: niche.name, rules: nicheLines(niche, key), must: nicheLines(niche, 'must'), never: nicheLines(niche, 'never') } : null;
