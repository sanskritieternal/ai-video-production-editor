// The per-shot choices of slice 1 of plan 48 (APP-268): the ids the app accepts for camera feel, the second movement, the continuity context, the
// director persona, the per-shot Creative DNA and the voice source, and the plain reading of what a model or a person wrote. Plain functions only.

import { DNA } from './checker/core.ts';
import { listKnowledge, resolveKnowledge, type KnowledgeKind } from '../knowledge/registry.ts';
import { isAudioPolicy } from '../services/audioPolicy.ts';
import { AUDIO_POLICY_IDS, VIDEO_RESOLUTION_IDS, DIRECTOR_PERSONA_IDS, FOCUS_IDS, PACE_IDS, STABILITY_IDS, VOICE_SOURCES } from './shotIds.ts';

export { DIRECTOR_PERSONA_IDS, FOCUS_IDS, PACE_IDS, STABILITY_IDS, VOICE_SOURCES };

const slug = (value: string): string => value.trim().toLowerCase().replace(/[\s_]+/g, '-');

/** A camera-feel id from what was written (`Rack Focus`, `rack_focus`, `rack-subject`); empty for Auto or "none"; undefined when it is not one of the ids. */
export const readFeelId = (ids: string[], raw: unknown): string | undefined => {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const id = slug(raw);
  if (id === 'none' || id === 'auto') return '';
  return ids.includes(id) ? id : undefined;
};

/** A library id (composition, weather, eyeline, screenSide) from an id, a label or an alias; empty for none, undefined when it is not in the library. */
export const readKnowledgeId = (kind: KnowledgeKind, raw: unknown): string | undefined => {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  if (/^(none|auto)$/i.test(raw.trim())) return '';
  return resolveKnowledge(kind, raw)?.id;
};
export const knowledgeIds = (kind: KnowledgeKind): string[] => listKnowledge(kind).map((entry) => entry.id);

/** A number inside a range as text (`35`, `2.8`); empty when nothing was written, undefined when it is not a number or is outside the range. */
export const readRangedNumber = (raw: unknown, min: number, max: number): string | undefined => {
  if (raw === undefined || raw === null || raw === '') return '';
  const n = typeof raw === 'number' ? raw : Number.parseFloat(String(raw).replace(',', '.').replace(/^\s*f\s*\/?\s*/i, '').replace(/\s*(mm|m)\s*$/i, ''));
  if (!Number.isFinite(n) || n < min || n > max) return undefined;
  return String(Math.round(n * 100) / 100);
};

/** An audio policy id (`narration-only`); empty for auto, undefined when it is not one. */
export const readAudioPolicyId = (raw: unknown): string | undefined => {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const id = slug(raw);
  if (id === 'auto' || id === 'none') return '';
  return isAudioPolicy(id) ? id : undefined;
};
export { AUDIO_POLICY_IDS };

/** A video resolution (`1080p`); empty for the project's or the engine's own; undefined when it is not on the list. */
export const readVideoResolution = (raw: unknown): string | undefined => {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const id = raw.trim().toLowerCase().replace(/s+/g, '');
  if (id === 'auto' || id === 'default' || id === 'none') return '';
  return VIDEO_RESOLUTION_IDS.includes(id) ? id : undefined;
};

/** The continuity context of a shot: '' = Auto, `on` = Force On, `off` = Force Off; undefined when it is none of them. */
export const readContinuity = (raw: unknown): '' | 'on' | 'off' | undefined => {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const v = raw.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  if (v === 'auto') return '';
  if (v === 'on' || v === 'force on' || v === 'true') return 'on';
  if (v === 'off' || v === 'force off' || v === 'false') return 'off';
  return undefined;
};

/** How the continuity context is written in 5_Shots.md ("Continuity context: Force On"); empty for Auto, so nothing is written. */
export const continuityText = (value: '' | 'on' | 'off' | undefined): string => (value === 'on' ? 'Force On' : value === 'off' ? 'Force Off' : '');

export const readPersona = (raw: unknown): string | undefined => {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const id = slug(raw);
  if (id === 'none') return '';
  return DIRECTOR_PERSONA_IDS.includes(id) ? id : undefined;
};

export const readVoiceSource = (raw: unknown): '' | (typeof VOICE_SOURCES)[number] | undefined => {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const id = raw.trim().toLowerCase();
  return (VOICE_SOURCES as readonly string[]).includes(id) ? (id as (typeof VOICE_SOURCES)[number]) : undefined;
};

/** Seconds of a transition from a number or text such as "1.5 s", kept between 0.2 and 5; empty when there is none, undefined when it is not a number. */
export const readTransitionSeconds = (raw: unknown): string | undefined => {
  if (raw === undefined || raw === null || raw === '') return '';
  const n = typeof raw === 'number' ? raw : Number.parseFloat(String(raw).replace(',', '.'));
  if (!Number.isFinite(n)) return undefined;
  const clamped = Math.min(5, Math.max(0.2, Math.round(n * 10) / 10));
  return String(clamped);
};

export type DnaRead = { text: string; dropped: string[] };

/** A per-shot Creative DNA override as `field: value` pairs (`directorMode: kinetic, pacingMode: urgent`): only fields and values the app knows are kept. */
export const readDna = (raw: unknown): DnaRead => {
  const dropped: string[] = [];
  const kept: string[] = [];
  const source = typeof raw === 'string' ? raw : '';
  for (const part of source.split(/[,;\n]/)) {
    const bits = part.split(':').map((s) => s.trim());
    if (bits.length !== 2 || !bits[0] || !bits[1]) { if (part.trim()) dropped.push(part.trim()); continue; }
    const [key, value] = bits;
    if (key === 'notes') { kept.push(`${key}: ${value}`); continue; }
    if (DNA[key]?.has(value)) kept.push(`${key}: ${value}`); else dropped.push(`${key}: ${value}`);
  }
  return { text: kept.join(', '), dropped };
};

/** The words of the model's prompt about these fields, with the ids it may use. */
export const SHOT_FIELDS_PROMPT = [
  'Optional choices; most shots leave every one of them empty. Only fill one when the shot clearly needs it.',
  `- focus, one of: ${FOCUS_IDS.join(', ')}. stability, one of: ${STABILITY_IDS.join(', ')}. pace (how fast the camera moves), one of: ${PACE_IDS.join(', ')}.`,
  '- movement2: a second movement that follows the first in the same shot ("then ..."), a movement id, only when the shot really has two moves.',
  '- continuity: "on" when this shot continues the action of the one before it in the same place and the same light; "off" for a hard cut to somewhere new; empty otherwise.',
  `- persona: a director persona id (${DIRECTOR_PERSONA_IDS.filter((id) => id !== 'none' && id !== 'custom').join(', ')}) only when this one shot needs another director's feel; usually empty.`,
  `- dna: Creative DNA for this shot only, as "field: value" pairs separated by commas, from: ${Object.entries(DNA).map(([k, v]) => `${k} (${[...v].join('|')})`).join('; ')}. Usually empty.`,
  '- triggers: two to five short phrases (comma separated) for what the picture must show; usually empty.',
  '- transitionSeconds: the length of the transition in seconds (0.2 to 5); empty means 1.',
  `- composition, one of: ${knowledgeIds('composition').join(', ')}. weather, one of: ${knowledgeIds('weather').join(', ')}. eyeline (where the subject looks), one of: ${knowledgeIds('eyeline').join(', ')}. screenSide (which side of the frame the subject is on), one of: ${knowledgeIds('screenSide').join(', ')}. Usually empty.`,
  '- focalLength in mm (8 to 800), aperture as an f-stop number (0.95 to 32), focusDistance in metres (0.1 to 1000): only when the shot needs a specific one; usually empty.',
  `- audioPolicy, one of: ${AUDIO_POLICY_IDS.join(', ')}: only when this shot must differ from the rest of the film in what sound it may have; usually empty.`,
  '- clipSeconds, a number of seconds from 1 to 60: leave it empty for most shots. Set it when a shot line above says its spoken line needs more seconds than planned (use about that many seconds), or when one shot should clearly be longer or shorter than the rest (a held dialogue beat, a quick insert). The editor moves it to a length the video model offers.',
  `- videoResolution, one of: ${VIDEO_RESOLUTION_IDS.join(', ')}: only when this shot must be filmed at a different size from the rest of the film; almost always empty.`,
].join('\n');
